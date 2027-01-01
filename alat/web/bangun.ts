/**
 * Membangun versi web ke dist/vercel: halaman statis beserta data jadi dari OpenF1 dan Jolpica. Dijalankan Vercel, sekali saat terbit dan sekali sehari.
 * Pakai: node alat/web/bangun.ts [--replay=3] [--tanpa-web]
 *   SEKTOR_RELAY=https://...workers.dev   alamat relay live; kosong berarti web tanpa live
 * Bila jadwal atau klasemen tidak bisa diambil, pembangunan gagal dan versi yang sedang terbit tetap dipakai.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { raceUtama, type SesiKalender } from '../../inti/jadwal.ts';
import { Jolpica } from '../../inti/sumber/jolpica.ts';
import { OpenF1 } from '../../inti/sumber/openf1.ts';
import type { Halaman } from '../../inti/halaman.ts';
import type { Musim } from '../../inti/musim.ts';
import { Arsip } from '../../server/arsip.ts';
import { pengunduh } from '../../server/unduh.ts';
import { ambilBalapan, penghitung, susunHalaman, tulisHalaman } from './halaman.ts';

const akar = resolve(import.meta.dirname, '../..'), KE = join(akar, 'dist/vercel'), DATA = join(KE, 'data'), merek = JSON.parse(readFileSync(join(akar, 'aplikasi.json'), 'utf8')) as { nama: string; pendek: string; situs: string; kodeGoogle?: string; dukung?: string };
const banyak = Number(process.argv.find((x) => x.startsWith('--replay='))?.slice(9) ?? 3), HARI = 86_400_000, kini = Date.now();
process.env.SEKTOR_WEB = '1'; const vite = await import('vite');
if (!process.argv.includes('--tanpa-web')) { const { build } = vite; await build({ configFile: join(akar, 'web/vite.config.ts'), logLevel: 'warn' }); }
// Logo milik pemakai tidak pernah ikut terbit.
rmSync(join(KE, 'logo-tim'), { recursive: true, force: true }); rmSync(join(KE, 'mentah'), { recursive: true, force: true }); rmSync(DATA, { recursive: true, force: true }); mkdirSync(DATA, { recursive: true });

// Simpanan unduhan ikut simpanan node_modules Vercel, jadi sesi yang sudah tersimpan tidak diminta lagi.
const SIMPAN = process.env.SEKTOR_SIMPANAN ?? join(akar, 'node_modules/.cache/deltametric'), ambil = pengunduh(join(SIMPAN, 'unduhan')), api = new OpenF1(ambil), jolpica = new Jolpica(ambil), arsip = new Arsip(api, join(akar, 'aset/sirkuit'), join(SIMPAN, 'jejak'));
const tulis = (n: string, isi: string | Uint8Array) => { writeFileSync(join(DATA, n), isi); console.log(`${n}  ${(isi.length / 1024).toFixed(0)} KB`); };

const th = new Date(kini).getUTCFullYear(), semua: SesiKalender[] = [];
for (const t of [th - 1, th, th + 1]) { const j = await arsip.jadwal(t).catch((e) => { if (t === th + 1) return []; throw e; }); semua.push(...j); tulis(`jadwal-${t}.json`, JSON.stringify(j)); }
const musim: Musim[] = [], balapan = []; for (const t of [th - 1, th]) { const m = await jolpica.musim(t); musim.push(m); tulis(`musim-${t}.json`, JSON.stringify(m)); balapan.push(...await ambilBalapan(ambil, t)); }

// Balapan utama terakhir. Yang datanya belum lengkap dilewati, bukan menggagalkan semuanya.
const calon = semua.filter((s) => !s.batal && raceUtama(s) && s.akhir < kini - 3 * 3_600_000).sort((a, b) => b.mulai - a.mulai), jadi: number[] = [];
for (const s of calon) {
  if (jadi.length >= banyak) break;
  try {
    const p = await arsip.pesan(s.kunci); if (!p) { console.log(`${s.tempat}: belum ada di OpenF1`); continue; }
    tulis(`replay-${s.kunci}.gz`, gzipSync(p.join('\n'), { level: 9 }));
    for (const j of ['gps', 'telemetri'] as const) { const b = await arsip.jejak(s.kunci, j).catch(() => null); if (b) tulis(`jejak-${s.kunci}-${j}.gz`, gzipSync(b, { level: 9 })); }
    jadi.push(s.kunci);
  } catch (e) { console.warn(`${s.tempat} dilewati:`, String(e)); }
}
if (!jadi.length) throw new Error('Tidak ada satu pun balapan yang bisa disimpan');
tulis('daftar.json', JSON.stringify({ replay: jadi, dibuat: kini }));

// Sesi dari tiga hari lalu sampai dua minggu ke depan ikut tertulis di tiap halaman, supaya live tidak menunggu kalender.
const dekat = semua.filter((s) => s.akhir > kini - 3 * HARI && s.mulai < kini + 14 * HARI), situs = merek.situs.replace(/\/$/, '');
const pencetak = await vite.createServer({ configFile: join(akar, 'web/vite.config.ts'), logLevel: 'warn', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
try {
  const alat = await pencetak.ssrLoadModule('/src/web/cetak.tsx') as { cetak(h: Halaman, kini: number): string; warna(): string };
  const jadiHalaman = susunHalaman({ kini, jadwal: semua, musim, balapan, replay: jadi }, situs), terbuka = tulisHalaman(KE, akar, jadiHalaman, alat, dekat, kini, { situs, kodeGoogle: merek.kodeGoogle ?? '', dukung: process.env.SEKTOR_TANPA_DUKUNGAN === '1' ? '' : merek.dukung ?? '', hitung: penghitung(process.env) });
  console.log(`${jadiHalaman.length + 2} halaman, ${terbuka.length} di sitemap`);
} finally { await pencetak.close(); }
writeFileSync(join(KE, 'aplikasi.webmanifest'), JSON.stringify({ name: merek.nama, short_name: merek.pendek, lang: 'id', start_url: '/', scope: '/', display: 'standalone', background_color: '#15171c', theme_color: '#15171c', icons: [{ src: '/merek/ikon.png', sizes: '512x512', type: 'image/png' }, { src: '/merek/ikon-kecil.svg', sizes: 'any', type: 'image/svg+xml' }] }));
const versi = createHash('sha256').update(readdirSync(join(KE, 'assets')).join()).digest('hex').slice(0, 10); writeFileSync(join(KE, 'sw.js'), readFileSync(join(akar, 'alat/web/sw.js'), 'utf8').replace('%VERSI%', versi));
const ukur = (d: string): number => readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? ukur(join(d, e.name)) : statSync(join(d, e.name)).size), 0); console.log(`dist/vercel: ${(ukur(KE) / 1e6).toFixed(1)} MB, ${jadi.length} balapan`);
