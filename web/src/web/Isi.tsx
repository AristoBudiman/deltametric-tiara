/** Halaman web yang isinya juga ada di HTML-nya. Semuanya hanya bergantung pada datanya, jadi hasil cetak dan layarnya sama. */
import type { ReactNode } from 'react';
import { pekan, raceUtama, type SesiKalender } from '../../../inti/jadwal.ts';
import { kalimatMenang, namaAcara, namaPekan, setempat, tanggalSaja, tanggalWib, wib, type BarisHasil, type BarisKlasemen, type Halaman, type IsiBalapan, type IsiKlasemen } from '../../../inti/halaman.ts';
import { tim } from '../../../inti/tim.ts';
import { ke } from '../bersama/rute.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { WARNA_TIM } from '../bersama/warna.ts';
import { RELAY, UNDUH } from '../data/web.ts';
import { MaketSirkuit } from '../luar/Jadwal.tsx';
import { namaSesi } from '../luar/Kerangka.tsx';

const hasil = (t: number, s: string) => `/balapan/${t}/${s}`;
const Kaki = () => <section className="web-kaki"><p className="redup">DeltaMetric proyek penggemar yang tidak resmi dan nonkomersial, dan tidak terkait dengan Formula 1, FIA, atau tim mana pun. Jadwal dari <a href="https://openf1.org" target="_blank" rel="noreferrer">OpenF1</a> (CC BY-NC-SA 4.0), hasil dan klasemen dari <a href="https://github.com/jolpica/jolpica-f1" target="_blank" rel="noreferrer">Jolpica-F1</a>.</p></section>;
const Tim = ({ nama }: { nama: string }) => { const t = tim(nama); return <span className="hasil-nama"><TandaTim nama={t.kunci} warna={WARNA_TIM[t.kunci] ?? null} />{t.nama}</span>; };
function Halam({ maket, children, pesan }: { maket?: number | null; children: ReactNode; pesan?: boolean }) { return <>{maket ? <MaketSirkuit kunci={maket} /> : null}<div className={`cerita gulir web-isi${pesan ? ' web-pesan' : ''}`} data-gulir>{children}<Kaki /></div></>; }

function TabelSesi({ sesi, tempat = false }: { sesi: readonly SesiKalender[]; tempat?: boolean }) {
  return <div className="hasil-gulir" data-gulir><table className="hasil"><thead><tr>{tempat && <th>Balapan</th>}<th>Sesi</th><th>WIB</th><th>Setempat</th></tr></thead><tbody>{sesi.map((s) => <tr key={s.kunci}>{tempat && <td>{namaAcara(s)}</td>}<td>{raceUtama(s) ? <b>{namaSesi(s)}</b> : namaSesi(s)}</td><td>{s.batal ? 'Dibatalkan' : wib(s.mulai)}</td><td>{s.batal ? '' : setempat(s)}</td></tr>)}</tbody></table></div>;
}
function TabelHasil({ h, sprint = false }: { h: readonly BarisHasil[]; sprint?: boolean }) {
  return <div className="hasil-gulir" data-gulir><table className="hasil"><thead><tr><th>Pos</th><th>Pembalap</th><th>Tim</th><th className="n">Grid</th><th className="n">Waktu</th><th className="n">Poin</th></tr></thead><tbody>{h.map((b) => <tr key={b.kode + b.posisi}><td className="n">{b.posisi}</td><td>{sprint ? b.nama : <b>{b.nama}</b>}</td><td><Tim nama={b.tim} /></td><td className="n">{b.grid ?? 'Pit'}</td><td className="n">{b.waktu}</td><td className="n">{b.poin || ''}</td></tr>)}</tbody></table></div>;
}
function TabelPoin({ b, jenis, tahun }: { b: readonly BarisKlasemen[]; jenis: 'pembalap' | 'tim'; tahun: number }) {
  return <div className="hasil-gulir" data-gulir><table className="hasil"><thead><tr><th>Pos</th><th>{jenis === 'tim' ? 'Tim' : 'Pembalap'}</th>{jenis === 'pembalap' && <th>Tim</th>}<th className="n">Poin</th></tr></thead><tbody>{b.map((x) => <tr key={x.kunci}><td className="n">{x.posisi}</td><td>{jenis === 'tim' ? <span className="hasil-nama"><TandaTim nama={x.tim} warna={WARNA_TIM[x.tim] ?? null} /><a href={ke('tim', x.kunci, tahun)}><b>{x.nama}</b></a></span> : <a href={ke('pembalap', x.kunci, tahun)}><b>{x.nama}</b></a>}</td>{jenis === 'pembalap' && <td><Tim nama={x.tim} /></td>}<td className="n"><b>{x.poin}</b></td></tr>)}</tbody></table></div>;
}
const kalimatKlasemen = (k: IsiKlasemen) => { const [a, b] = k.pembalap, t = k.tim[0]; return a ? `${k.akhir ? 'Klasemen akhir musim.' : `Sesudah ${k.sesudah}.`} ${a.nama} ${k.akhir ? 'finis' : 'berada'} di puncak dengan ${a.poin} poin${b ? `, ${Number((a.poin - b.poin).toFixed(1))} di depan ${b.nama}` : ''}.${t ? ` ${t.nama} memimpin klasemen konstruktor.` : ''}` : ''; };

function Beranda({ isi: { berikut, terakhir, klasemen: k } }: { isi: Extract<Halaman, { jenis: 'beranda' }>['isi'] }) {
  const b = terakhir?.balapan;
  return <Halam maket={berikut[0]?.sirkuit ?? terakhir?.sirkuit ?? null}><section className="cerita-buka"><h1>Live timing F1, gratis di browser</h1><p className="cerita-menang">Klasemen, jarak antar mobil, strategi ban, dan peta 3D sirkuit saat sesi berlangsung. Tanpa akun.</p>
      <p className="luar-tombol web-tombol"><a className="tombol" href={ke('live')}>Buka live</a>{terakhir?.replay && <a className="tombol" href={ke('replay', terakhir.replay)}>Putar ulang {b!.gp}</a>}</p></section>
    {berikut.length > 0 && <section><h2>Sesi berikutnya</h2><TabelSesi sesi={berikut} tempat /><p><a href={ke('jadwal')}>Jadwal lengkap dalam WIB</a></p></section>}
    {b && <section className="rahasia"><h2>Hasil terakhir: {b.gp} {b.tahun}</h2><p>{kalimatMenang(b.hasil)}</p><TabelHasil h={b.hasil.slice(0, 5)} /><p><a href={hasil(b.tahun, b.siput)}>Hasil lengkap {b.gp}</a></p></section>}
    {k && <section className="rahasia"><h2>Klasemen pembalap {k.tahun}</h2><TabelPoin b={k.pembalap.slice(0, 5)} jenis="pembalap" tahun={k.tahun} /><p><a href={ke('musim')}>Klasemen lengkap pembalap dan konstruktor</a></p></section>}
    <section><h2>Juga untuk Windows</h2><p>Aplikasi Windows-nya memutar ulang semua sesi sejak 2023 dan merekam live. <a href={UNDUH} target="_blank" rel="noreferrer">Unduh gratis</a>, atau baca <a href="/en" hrefLang="en" lang="en" data-luar>about DeltaMetric in English</a>.</p></section></Halam>;
}
function Live({ isi: { berikut } }: { isi: { berikut: SesiKalender[] } }) {
  return <Halam maket={berikut[0]?.sirkuit ?? null}><section className="cerita-buka"><h1>Live timing F1</h1><p className="cerita-menang">{berikut[0] ? `Belum ada sesi yang berlangsung. Berikutnya ${namaSesi(berikut[0])}, ${namaAcara(berikut[0])}, ${wib(berikut[0].mulai)} WIB.` : 'Belum ada sesi yang berlangsung.'}</p><p>{RELAY ? 'Saat sesi dimulai, halaman ini berganti sendiri menjadi layar live. Datanya tampil begitu F1 mengirimkannya, biasanya beberapa detik sesudah kejadian di lintasan.' : 'Live di versi web sedang dimatikan. Live lengkap ada di aplikasi Windows.'}</p></section>
    {berikut.length > 0 && <section><h2>Sesi berikutnya</h2><TabelSesi sesi={berikut} tempat /><p><a href={ke('jadwal')}>Jadwal lengkap dalam WIB</a></p></section>}
    <section><h2>Yang terlihat saat live</h2><ul className="web-daftar"><li><b>Klasemen dan jarak</b> Jarak antar mobil digambar sesuai skala, jadi terlihat siapa yang mendekat.</li><li><b>Strategi ban</b> Umur ban, stint, dan posisi pembalap pilihanmu bila ia masuk pit sekarang.</li><li><b>Peta 3D</b> Semua mobil di sirkuitnya. Letaknya taksiran selama live.</li><li><b>Race Control</b> Bendera, penalti, dan penyelidikan, diterjemahkan ke bahasa Indonesia.</li></ul><p>Di luar sesi, buka <a href={ke('terakhir')}>balapan terakhir</a> yang diceritakan sambil digulir.</p></section></Halam>;
}
function Jadwal({ isi: { tahun, sesi, hasil: H }, kini }: { isi: Extract<Halaman, { jenis: 'jadwal' }>['isi']; kini: number }) {
  const P = pekan(sesi), depan = P.find((p) => !p.batal && p.sesi.at(-1)!.akhir > kini), balapan = P.filter((p) => !p.tes && !p.batal).length, [a] = depan?.sesi.filter((s) => s.akhir > kini && !s.batal) ?? [], judul = (p: (typeof P)[number]) => (p.tes ? `Tes pramusim ${p.tempat}` : namaPekan(p.tempat));
  return <Halam maket={depan?.sirkuit ?? P.at(-1)?.sirkuit ?? null}><section className="cerita-buka"><h1>Jadwal F1 {tahun}</h1><p className="cerita-menang">{balapan} balapan, semua jam dalam WIB, dan jam di sirkuitnya di kolom Setempat.{a && depan ? ` Berikutnya ${judul(depan)}: ${namaSesi(a)}, ${wib(a.mulai)} WIB.` : ''}</p></section>
    {P.map((p) => <section key={p.pertemuan} className="web-pekan"><h2><a href={ke('sirkuit', p.sirkuit)}>{judul(p)}</a></h2><p className="redup">{p.batal ? 'Dibatalkan' : `${tanggalWib(p.sesi.at(-1)!.mulai)}, ${p.namaSirkuit}${p.sprint ? '. Dengan Sprint' : ''}`}{H[p.pertemuan] && <>. <a href={hasil(tahun, H[p.pertemuan]!)}>Lihat hasilnya</a></>}</p><TabelSesi sesi={p.sesi} /></section>)}</Halam>;
}
function Klasemen({ isi: k }: { isi: IsiKlasemen }) {
  return <Halam><section className="cerita-buka"><h1>Klasemen F1 {k.tahun}</h1><p className="cerita-menang">{kalimatKlasemen(k)}</p><p><a href="/musim">Grafik poin sepanjang musim</a></p></section>
    <div className="web-dua"><section><h2>Pembalap</h2><TabelPoin b={k.pembalap} jenis="pembalap" tahun={k.tahun} /></section><section><h2>Konstruktor</h2><TabelPoin b={k.tim} jenis="tim" tahun={k.tahun} /></section></div>
    <section><h2>Hasil semua balapan {k.tahun}</h2><div className="hasil-gulir" data-gulir><table className="hasil"><thead><tr><th>Ronde</th><th>Balapan</th><th>Tanggal</th><th>Pemenang</th><th>Tim</th></tr></thead><tbody>{k.balapan.map((b) => <tr key={b.putaran}><td className="n">{b.putaran}</td><td><a href={hasil(k.tahun, b.siput)}><b>{b.gp}</b></a></td><td>{tanggalSaja(b.tanggal)}</td><td>{b.menang}</td><td><Tim nama={b.tim} /></td></tr>)}</tbody></table></div></section></Halam>;
}
function Balapan({ isi: { balapan: b, sirkuit, replay, sebelum, sesudah } }: { isi: IsiBalapan }) {
  return <Halam maket={sirkuit}><section className="cerita-buka"><h1>Hasil F1 {b.gp} {b.tahun}</h1><p className="cerita-kapan">{tanggalSaja(b.tanggal)}, {b.sirkuit}</p><p className="cerita-menang">{kalimatMenang(b.hasil)}</p>{replay && <p className="luar-tombol web-tombol"><a className="tombol" href={ke('balapan', replay)}>Baca jalannya balapan</a><a className="tombol" href={ke('replay', replay)}>Putar ulang</a></p>}</section>
    <section><h2>Hasil balapan</h2><TabelHasil h={b.hasil} /></section>
    {b.sprint.length > 0 && <section><h2>Hasil Sprint</h2><TabelHasil h={b.sprint} sprint /></section>}
    <nav className="cerita-lanjut" aria-label="Balapan lain">{sebelum && <a href={hasil(b.tahun, sebelum.siput)}>Sebelumnya: <b>{sebelum.gp}</b></a>}{sesudah && <a href={hasil(b.tahun, sesudah.siput)}>Berikutnya: <b>{sesudah.gp}</b></a>}<a href={ke('musim')}>Klasemen {b.tahun}</a></nav></Halam>;
}
/** Nama tempat di navigasi untuk tiap jenis halaman. */
export const TEMPAT_HALAMAN: Record<Halaman['jenis'], string> = { beranda: '', live: 'live', jadwal: 'jadwal', klasemen: 'musim', balapan: 'terakhir', layar: '' };
export function IsiHalaman({ h, kini = Date.now() }: { h: Halaman; kini?: number }) {
  switch (h.jenis) {
    case 'beranda': return <Beranda isi={h.isi} />;
    case 'live': return <Live isi={h.isi} />;
    case 'jadwal': return <Jadwal isi={h.isi} kini={kini} />;
    case 'klasemen': return <Klasemen isi={h.isi} />;
    case 'balapan': return <Balapan isi={h.isi} />;
    case 'layar': return <p className="luar-pesan">Membuka {h.isi.nama}…</p>;
  }
}
