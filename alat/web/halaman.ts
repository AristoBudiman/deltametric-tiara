/**
 * Halaman jadi untuk versi web: tiap alamat menjadi satu HTML yang sudah berisi, beserta judul, deskripsi, data terstruktur, robots.txt, dan sitemap.xml.
 * Isinya digambar komponen yang sama dengan aplikasinya (web/src/web/), dari data yang sama.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { berkasHalaman, namaPekan, susunBalapan, tanggalSaja, type Balapan, type Halaman, type IsiBalapan, type IsiKlasemen } from '../../inti/halaman.ts';
import { pekan, raceUtama, type SesiKalender } from '../../inti/jadwal.ts';
import { klasemenAkhir, type Musim } from '../../inti/musim.ts';
import type { Ambil } from '../../inti/sumber/ambil.ts';

const JAM = 3_600_000, HARI = 24 * JAM;
/** Hasil lengkap semusim. Alamatnya sama dengan yang diminta klasemen, jadi jawabannya dari simpanan dan Jolpica tidak diminta dua kali. */
export async function ambilBalapan(ambil: Ambil, tahun: number): Promise<Balapan[]> {
  const semua = async (jalur: string) => { const isi: any[] = []; for (let mulai = 0, total = 1; mulai < total; mulai += 100) { const m = (await ambil<any>(`https://api.jolpi.ca/ergast/f1/${tahun}/${jalur}.json?limit=100&offset=${mulai}`, { segar: JAM })).isi?.MRData ?? {}; total = Number(m.total) || 0; isi.push(...(m.RaceTable?.Races ?? [])); } return isi; };
  return susunBalapan(tahun, await semua('results'), await semua('sprint'));
}

export interface Bahan { kini: number; jadwal: readonly SesiKalender[]; musim: readonly Musim[]; balapan: readonly Balapan[]; replay: readonly number[] }
interface Jadi { h: Halaman; deskripsi: string; /** Ikut sitemap dan boleh diindeks. */ terbuka: boolean; ubah?: string; data?: object[] }
const MEREK = 'DeltaMetric', judul = (x: string) => `${x} | ${MEREK}`, iso = (t: number) => new Date(t).toISOString();

/** Semua halaman dari satu kumpulan data. Tidak menyentuh berkas maupun jaringan. */
export function susunHalaman(b: Bahan, situs: string): Jadi[] {
  const depan = b.jadwal.filter((s) => !s.batal && s.akhir > b.kini).sort((a, c) => a.mulai - c.mulai), berikut = depan[0] ?? null, url = (j: string) => situs + (j === '/' ? '/' : j), jadi: Jadi[] = [];
  const race = b.jadwal.filter((s) => raceUtama(s) && !s.batal), sesiRace = (x: Balapan) => race.find((s) => Math.abs(s.mulai - Date.parse(`${x.tanggal}T12:00:00Z`)) < 1.5 * HARI) ?? null;
  const isiBalapan = (x: Balapan): IsiBalapan => { const t = b.balapan.filter((y) => y.tahun === x.tahun), i = t.indexOf(x), s = sesiRace(x), tetangga = (y: Balapan | undefined) => (y ? { gp: y.gp, siput: y.siput } : null); return { balapan: x, sirkuit: s?.sirkuit ?? null, replay: s && b.replay.includes(s.kunci) ? s.kunci : null, sebelum: tetangga(t[i - 1]), sesudah: tetangga(t[i + 1]) }; };
  const roti = (...x: [string, string][]) => ({ '@type': 'BreadcrumbList', itemListElement: x.map(([name, j], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url(j) })) });
  const acara = (s: SesiKalender, nama: string) => ({ '@type': 'SportsEvent', name: nama, sport: 'Formula 1', startDate: iso(s.mulai), endDate: iso(s.akhir), eventStatus: `https://schema.org/${s.batal ? 'EventCancelled' : 'EventScheduled'}`, location: { '@type': 'Place', name: s.namaSirkuit, address: { '@type': 'PostalAddress', addressLocality: s.tempat, addressCountry: s.negara } } });

  const m = [...b.musim].sort((x, y) => y.tahun - x.tahun).find((x) => x.putaran.length), akhir = b.balapan.at(-1); let klasemen: IsiKlasemen | null = null;
  if (m) {
    const k = klasemenAkhir(m), baris = (x: (typeof k.pembalap)[number]) => ({ posisi: x.posisi, kunci: x.kunci, nama: x.nama, tim: x.tim, poin: x.total }), T = b.balapan.filter((x) => x.tahun === m.tahun), lalu = m.putaran.at(-1)!, gp = T.find((x) => x.putaran === lalu.putaran)?.gp ?? lalu.nama;
    klasemen = { tahun: m.tahun, akhir: m.kalender.length > 0 && m.kalender.every((r) => m.putaran.some((p) => p.jenis === 'race' && p.putaran === r.putaran)), sesudah: lalu.jenis === 'sprint' ? `Sprint ${gp}` : gp, pembalap: k.pembalap.map(baris), tim: k.tim.map(baris), balapan: T.map((x) => ({ putaran: x.putaran, gp: x.gp, siput: x.siput, tanggal: x.tanggal, menang: x.hasil[0]!.nama, tim: x.hasil[0]!.tim })) };
  }
  jadi.push({ h: { jalur: '/', judul: judul('Live timing F1 gratis, klasemen dan peta 3D'), berikut, jenis: 'beranda', isi: { berikut: depan.slice(0, 3), terakhir: akhir ? isiBalapan(akhir) : null, klasemen: klasemen && { ...klasemen, balapan: [], pembalap: klasemen.pembalap.slice(0, 5), tim: [] } } }, terbuka: true,
    deskripsi: 'Ikuti live timing F1 gratis di browser: klasemen, jarak antar mobil, strategi ban, dan peta 3D sirkuit. Bahasa Indonesia, tanpa akun. Proyek penggemar, tidak resmi.',
    data: [{ '@type': 'WebApplication', name: MEREK, url: url('/'), applicationCategory: 'SportsApplication', operatingSystem: 'Web, Windows', inLanguage: 'id', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' }, description: 'Penampil live timing F1 buatan penggemar, tidak resmi.' }] });
  jadi.push({ h: { jalur: '/live', judul: judul('Live timing F1 saat sesi berlangsung'), berikut, jenis: 'live', isi: { berikut: depan.slice(0, 5) } }, terbuka: true, deskripsi: 'Layar live timing F1: klasemen, jarak, ban, dan Race Control begitu F1 mengirimkan datanya. Lihat juga kapan sesi berikutnya dimulai, dalam WIB.', data: [roti(['Halaman depan', '/'], ['Live', '/live'])] });
  const tahun = new Date(berikut?.mulai ?? b.kini).getUTCFullYear(), sesi = b.jadwal.filter((s) => new Date(s.mulai).getUTCFullYear() === tahun);
  if (sesi.length) {
    const P = pekan(sesi), hasil: Record<number, string> = {}; for (const x of b.balapan) { const s = sesiRace(x); if (s && x.tahun === tahun) hasil[s.pertemuan] = x.siput; }
    jadi.push({ h: { jalur: '/jadwal', judul: judul(`Jadwal F1 ${tahun} lengkap dalam WIB`), berikut, jenis: 'jadwal', isi: { tahun, sesi: P.flatMap((p) => p.sesi), hasil } }, terbuka: true, deskripsi: `Jadwal F1 ${tahun} dalam WIB dan waktu setempat: Practice, Qualifying, Sprint, dan balapan untuk ${P.filter((p) => !p.tes && !p.batal).length} seri.`,
      data: [roti(['Halaman depan', '/'], [`Jadwal F1 ${tahun}`, '/jadwal']), ...sesi.filter(raceUtama).map((s) => acara(s, `F1 ${namaPekan(s.tempat)} ${tahun}`))] });
  }
  if (klasemen) jadi.push({ h: { jalur: '/klasemen', judul: judul(`Klasemen F1 ${klasemen.tahun}: pembalap dan konstruktor`), berikut, jenis: 'klasemen', isi: klasemen }, terbuka: true, ...(akhir ? { ubah: akhir.tanggal } : {}), deskripsi: `Klasemen F1 ${klasemen.tahun} ${klasemen.akhir ? 'di akhir musim' : `sesudah ${klasemen.sesudah}`}: poin semua pembalap dan tim, beserta pemenang tiap balapan.`, data: [roti(['Halaman depan', '/'], [`Klasemen F1 ${klasemen.tahun}`, '/klasemen'])] });
  for (const x of b.balapan) {
    const j = `/balapan/${x.tahun}/${x.siput}`, s = sesiRace(x), nama = `Hasil F1 ${x.gp} ${x.tahun}`, [p1, p2, p3] = x.hasil;
    jadi.push({ h: { jalur: j, judul: judul(nama), berikut, jenis: 'balapan', isi: isiBalapan(x) }, terbuka: true, ubah: x.tanggal, deskripsi: `Hasil lengkap F1 ${x.gp} ${x.tahun}, ${tanggalSaja(x.tanggal)}. ${p1!.nama} menang${p2 && p3 ? `, disusul ${p2.nama} dan ${p3.nama}` : ''}. Waktu, posisi grid, dan poin semua pembalap${x.sprint.length ? ', termasuk Sprint' : ''}.`,
      data: [roti(['Halaman depan', '/'], [`Klasemen F1 ${x.tahun}`, '/klasemen'], [nama, j]), ...(s ? [acara(s, `F1 ${x.gp} ${x.tahun}`)] : [])] });
  }
  // Layar yang hanya ada di aplikasinya: alamatnya hidup, tetapi tidak ditawarkan ke mesin pencari.
  const layar = (jalur: string, tempat: string, nama: string) => jadi.push({ h: { jalur, judul: judul(nama[0]!.toUpperCase() + nama.slice(1)), berikut, jenis: 'layar', isi: { tempat, nama } }, terbuka: false, deskripsi: '' });
  layar('/terakhir', 'terakhir', 'balapan terakhir'); layar('/atur', 'atur', 'pilihan dan keterangan'); layar('/kenalan', '', 'perkenalan'); layar('/musim', 'musim', 'grafik musim');
  for (const k of b.replay) { const n = race.find((s) => s.kunci === k); layar(`/replay/${k}`, '', `putar ulang ${n ? namaPekan(n.tempat) : k}`); layar(`/cerita/${k}`, 'terakhir', `jalannya ${n ? namaPekan(n.tempat) : 'balapan'}`); }
  for (const s of new Map(b.jadwal.map((x) => [x.sirkuit, x])).values()) layar(`/sirkuit/${s.sirkuit}`, 'jadwal', `sirkuit ${s.tempat}`);
  for (const y of b.musim) { const k = klasemenAkhir(y); for (const [jenis, daftar] of [['pembalap', k.pembalap], ['tim', k.tim]] as const) for (const x of daftar) layar(`/${jenis}/${x.kunci}/${y.tahun}`, 'musim', `${x.nama} di musim ${y.tahun}`); }
  return jadi;
}

const aman = (x: string) => x.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;'), json = (x: unknown) => JSON.stringify(x).replaceAll('<', '\\u003c');
export interface Pengaturan { situs: string; kodeGoogle: string; dukung: string; /** Dari `penghitung()`. */ hitung: Record<string, string> }
/** Alamat skrip Vercel Web Analytics dan tujuan kirimannya. Vercel memberi alamat khusus proyeknya saat membangun; tanpa itu dipakai alamat umumnya. Yang bukan dari situs sendiri ditolak, karena CSP juga menolaknya. */
export function penghitung(env: Record<string, string | undefined>): Record<string, string> {
  const teks = Object.entries(env).find(([k, v]) => k.endsWith('VERCEL_OBSERVABILITY_CLIENT_CONFIG') && v)?.[1]; let a: Record<string, unknown> = {};
  try { a = JSON.parse(teks ?? '{}')?.analytics ?? {}; } catch { /* bentuknya tidak dikenal */ }
  const lokal = (x: unknown) => { const u = typeof x === 'string' && x ? (/^(https?:|\/)/.test(x) ? x : `/${x}`) : ''; return /^\/(?!\/)/.test(u) ? u : ''; }, skrip = lokal(a.scriptSrc), hasil: Record<string, string> = { skrip: skrip || '/_vercel/insights/script.js' };
  if (skrip) for (const k of ['viewEndpoint', 'eventEndpoint', 'sessionEndpoint']) { const u = lokal(a[k]); if (u) hasil[k.replace('E', '-e')] = u; }
  return hasil;
}
/** Kepala bersama untuk satu alamat. */
function kepala(x: { judul: string; deskripsi: string; jalur: string; terbuka: boolean; data?: object[]; bahasa?: 'id' | 'en' }, p: Pengaturan): string {
  const u = p.situs + (x.jalur === '/' ? '/' : x.jalur), meta = (n: string, v: string, k = 'name') => `<meta ${k}="${n}" content="${aman(v)}">`, dua = ['/', '/en'].includes(x.jalur);
  return [`<title>${aman(x.judul)}</title>`, ...(x.terbuka ? [meta('description', x.deskripsi), `<link rel="canonical" href="${u}">`] : [meta('robots', 'noindex')]), ...(x.jalur === '/' && p.kodeGoogle ? [meta('google-site-verification', p.kodeGoogle)] : []),
    ...(dua ? [`<link rel="alternate" hreflang="id" href="${p.situs}/">`, `<link rel="alternate" hreflang="en" href="${p.situs}/en">`, `<link rel="alternate" hreflang="x-default" href="${p.situs}/">`] : []),
    ...(x.terbuka ? [meta('og:type', 'website', 'property'), meta('og:site_name', MEREK, 'property'), meta('og:locale', x.bahasa === 'en' ? 'en_US' : 'id_ID', 'property'), meta('og:title', x.judul, 'property'), meta('og:description', x.deskripsi, 'property'), meta('og:url', u, 'property'), meta('og:image', `${p.situs}/merek/pratinjau.jpg`, 'property'), meta('og:image:width', '1200', 'property'), meta('og:image:height', '630', 'property'), meta('og:image:alt', x.bahasa === 'en' ? 'DeltaMetric during a race: gaps on the left, 3D circuit on the right' : 'Layar DeltaMetric saat balapan: jarak di kiri, sirkuit 3D di kanan', 'property'), meta('twitter:card', 'summary_large_image')] : []),
    ...(x.data?.length ? [`<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': x.data })}</script>`] : [])].join('\n  ');
}

/** Tulis semuanya ke `ke`, yang sudah berisi hasil vite. Mengembalikan halaman yang boleh diindeks. */
export function tulisHalaman(ke: string, akar: string, jadi: readonly Jadi[], alat: { cetak(h: Halaman, kini: number): string; warna(): string }, dekat: readonly SesiKalender[], kini: number, p: Pengaturan): string[] {
  const pola = readFileSync(join(ke, 'index.html'), 'utf8'), awal = readFileSync(join(akar, 'alat/web/awal.js')), nama = `assets/awal-${createHash('sha256').update(awal).digest('hex').slice(0, 8)}.js`, tulis = (j: string, isi: string) => { const f = join(ke, j); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, isi); };
  writeFileSync(join(ke, nama), awal); copyFileSync(join(akar, 'alat/web/pratinjau.jpg'), join(ke, 'merek/pratinjau.jpg'));
  const gaya = `<style>${alat.warna()}</style>`, css = /<link rel="stylesheet"[^>]*>/.exec(pola)?.[0]; if (!css) throw new Error('Gaya halaman tidak ditemukan di hasil vite');
  // Penghitung kunjungan, di halaman aplikasi dan /en. Halaman 404 tidak dihitung.
  const hitung = readFileSync(join(akar, 'alat/web/hitung.js')), namaHitung = `assets/hitung-${createHash('sha256').update(hitung).digest('hex').slice(0, 8)}.js`; writeFileSync(join(ke, namaHitung), hitung);
  const tagHitung = `<script defer src="/${namaHitung}"${Object.entries(p.hitung).map(([k, v]) => ` data-${k}="${aman(v)}"`).join('')}></script>`;
  const berkas = (j: string) => `${j === '/' ? 'index' : j.slice(1)}.html`, tanpaJudul = pola.replace(/<title>[\s\S]*?<\/title>/, '%KEPALA%').replace('<head>', `<head>\n  ${gaya}<script src="/${nama}"></script>`);
  if (!tanpaJudul.includes('%KEPALA%') || !tanpaJudul.includes('<div id="akar"></div>')) throw new Error('Bentuk halaman dari vite berubah');
  for (const x of jadi) {
    const isi = json(x.h), tubuh = alat.cetak(x.h, kini);
    tulis(berkas(x.h.jalur), tanpaJudul.replace('%KEPALA%', () => `${kepala({ ...x, judul: x.h.judul, jalur: x.h.jalur }, p)}\n  <link rel="manifest" href="/aplikasi.webmanifest">\n  ${tagHitung}`).replace(/(<script type="application\/json" id="sesi">)[\s\S]*?(<\/script>)/, (_, a: string, b: string) => `${a}${json(dekat)}${b}<script type="application/json" id="halaman">${isi}${b}`).replace('<div id="akar"></div>', () => `<div id="akar">${tubuh}</div>`));
    if (x.terbuka) writeFileSync(join(ke, 'data', `${berkasHalaman(x.h.jalur)}.json`), JSON.stringify(x.h));
  }
  // Dua halaman tanpa aplikasi: penjelasan berbahasa Inggris, dan alamat yang tidak ada.
  const diam = (bahasa: 'id' | 'en', k: string, isi: string) => `<!doctype html>\n<html lang="${bahasa}">\n<head>\n  ${gaya}<script src="/${nama}"></script>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n  <link rel="icon" type="image/svg+xml" href="/merek/ikon-kecil.svg">\n  ${k}\n  ${css}${bahasa === 'en' ? `\n  ${tagHitung}` : ''}\n</head>\n<body><div id="akar"><main class="layar luar pc"><header class="kepala luar-kepala"><a class="ke-depan" href="/"><span class="tanda-nama"><span><b>Delta</b>Metric</span></span></a></header><div class="luar-isi"><div class="cerita gulir web-isi web-diam">${isi}</div></div></main></div></body>\n</html>\n`;
  const inggris = readFileSync(join(akar, 'alat/web/en.html'), 'utf8').replaceAll('%DUKUNG%', p.dukung ? `<p>DeltaMetric is free. If it helps you, you can <a href="${aman(p.dukung)}" target="_blank" rel="noreferrer">buy the maker a coffee</a>.</p>` : '');
  tulis('en.html', diam('en', kepala({ judul: 'DeltaMetric: free F1 live timing in your browser', deskripsi: 'DeltaMetric is a free, unofficial F1 live timing viewer with real gaps, tyre strategy and a 3D track map. The interface is in Indonesian.', jalur: '/en', terbuka: true, bahasa: 'en' }, p), inggris));
  tulis('404.html', diam('id', kepala({ judul: judul('Halaman tidak ditemukan'), deskripsi: '', jalur: '/404', terbuka: false }, p), '<section class="cerita-buka"><h1>Halaman ini tidak ada</h1><p class="cerita-menang">Mungkin alamatnya salah ketik, atau putar ulangnya sudah diganti balapan yang lebih baru.</p><ul class="web-daftar"><li><a href="/">Halaman depan</a></li><li><a href="/jadwal">Jadwal F1</a></li><li><a href="/klasemen">Klasemen dan hasil semua balapan</a></li></ul></section>'));
  const terbuka = [...jadi.filter((x) => x.terbuka).map((x) => ({ j: x.h.jalur, ubah: x.ubah })), { j: '/en', ubah: undefined }];
  // lastmod hanya ditulis bila tanggalnya memang diketahui: hari balapan yang isinya dimuat halaman itu.
  tulis('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${terbuka.map(({ j, ubah }) => `  <url><loc>${p.situs}${j}</loc>${ubah ? `<lastmod>${ubah}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
  tulis('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${p.situs}/sitemap.xml\n`);
  return terbuka.map((x) => x.j);
}
