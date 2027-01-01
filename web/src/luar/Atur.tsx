/** Menonton di HP, logo tim, pilihan tampilan, rekaman, dan keterangan sumber. */
import { DUKUNG, NAMA, TandaNama, TombolDukung } from '../bersama/Merek.tsx';
import qrcode from 'qrcode-generator';
import { useEffect, useRef, useState } from 'react';
import { tim } from '../../../inti/tim.ts';
import { version } from '../../../package.json';
import { HP, useLayar } from '../bersama/pakai.ts';
import { ISTILAH } from '../bersama/istilah.ts';
import { ke } from '../bersama/rute.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { WARNA_TIM } from '../bersama/warna.ts';
import { muatLogo, useLogo } from '../data/logo.ts';
import { useSetelan } from '../data/setelan.ts';
import { AturBeri } from './AturBeri.tsx';
import { Lisensi } from './Lisensi.tsx';
import { PilihTema } from './PilihTema.tsx';
import { UNDUH, WEB } from '../data/web.ts';
import { bacaZip } from './zip.ts';

const API = `${import.meta.env.BASE_URL}api/`, KEPALA = { 'X-Sektor': '1' }, TIM = ['mclaren', 'ferrari', 'mercedes', 'red-bull', 'racing-bulls', 'aston-martin', 'alpine', 'williams', 'haas', 'audi', 'cadillac'];
export function Atur() {
  const [k, setK] = useState<{ hp: boolean } | null>(null); useEffect(() => { if (!WEB) void fetch(`${API}keadaan`).then((r) => r.json()).then(setK).catch(() => {}); }, []); const laptop = k?.hp === false;
  return <div className="cerita gulir atur" data-gulir><section className="cerita-buka"><h1>Lainnya</h1></section><Singkat />{laptop && <Hp />}<PilihTema /><AturBeri /><Tampilan />{laptop && <Logo />}{WEB ? <Windows /> : <Rekaman />}<Istilah /><Tentang /></div>;
}
function Windows() { return <section><h2>Aplikasi Windows</h2><p>Versi web menyimpan beberapa balapan terakhir. Semua sesi lama, rekaman live, dan logo tim milikmu sendiri ada di <a href={UNDUH} target="_blank" rel="noreferrer">aplikasi Windows</a>, gratis.</p></section>; }
interface Pintu { alamat: string[]; tersambung: number }
export function Hp() {
  const [p, set] = useState<Pintu | null>(null), [galat, setGalat] = useState(''), [ke, setKe] = useState(0), baca = () => fetch(`${API}hp`).then((r) => r.json() as Promise<Pintu | null>).then(set).catch(() => {});
  useEffect(() => { void baca(); const i = setInterval(baca, 4000); return () => clearInterval(i); }, []);
  const ubah = (method: 'POST' | 'DELETE') => fetch(`${API}hp`, { method, headers: KEPALA }).then(async (r) => { if (!r.ok) throw new Error(); set(await r.json()); setGalat(''); }).catch(() => setGalat('Pintu untuk HP tidak bisa dibuka. Coba tutup lalu buka lagi aplikasinya.')), a = p?.alamat[Math.min(ke, p.alamat.length - 1)];
  return <section><h2>Tonton di HP</h2>{!p ? <><p>HP dan tablet di Wi-Fi yang sama bisa membuka {NAMA} lewat laptop ini, beberapa sekaligus. Windows akan bertanya satu kali; pilih Izinkan untuk jaringan pribadi.</p><button className="tombol" onClick={() => void ubah('POST')}>Buka untuk HP</button></>
    : <div className="hp-qr">{a ? <><Qr isi={a} /><div><p>Arahkan kamera HP ke kode ini. Alamatnya memuat kode rahasia dan berganti tiap kali dibuka.</p><p className="hp-alamat">{a}</p><p role="status"><b>{p.tersambung}</b> HP tersambung</p>{p.alamat.length > 1 && <p><button className="jelas" onClick={() => setKe((ke + 1) % p.alamat.length)}>Tidak terbuka? Coba alamat lain ({Math.min(ke, p.alamat.length - 1) + 1} dari {p.alamat.length})</button></p>}<button className="tombol" onClick={() => void ubah('DELETE')}>Tutup untuk HP</button></div></> : <div><p>Laptop ini tidak tersambung ke Wi-Fi. Sambungkan dulu, dan kodenya muncul sendiri.</p><button className="tombol" onClick={() => void ubah('DELETE')}>Tutup untuk HP</button></div>}</div>}{galat && <p role="alert">{galat}</p>}</section>;
}
export function Qr({ isi }: { isi: string }) {
  const q = qrcode(0, 'M'); q.addData(isi); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return <svg className="qr" viewBox={`0 0 ${n + 8} ${n + 8}`} role="img" aria-label={`Kode QR berisi alamat ${NAMA} untuk HP`} shapeRendering="crispEdges"><path d={`M0 0h${n + 8}v${n + 8}H0z`} fill="#fff" /><path d={d} fill="#000" /></svg>;
}
function Tampilan() {
  const hp = useLayar(HP), [nyala, setNyala] = useSetelan('nyala', false), [rahasia, setR] = useSetelan('tanpaSpoiler', false);
  return <section><h2>Pilihan</h2><label className="pilihan"><input type="checkbox" checked={rahasia} onChange={(e) => setR(e.target.checked)} /><span><b>Tanpa spoiler</b>Hasil balapan dan kejadian di linimasa disembunyikan sampai kamu memintanya, begitu juga klasemen musim.</span></label>{hp && <label className="pilihan"><input type="checkbox" checked={nyala} onChange={(e) => setNyala(e.target.checked)} /><span><b>Coba jaga layar tetap menyala</b>Tidak semua HP mau. Kalau layarnya tetap mati, perpanjang batas waktu layar di pengaturan HP.</span></label>}<p className="luar-tombol"><a className="tombol" href={ke('kenalan')}>Ulangi perkenalan</a></p></section>;
}
function SatuTim({ k }: { k: string }) { const ada = useLogo(k); return <li><TandaTim nama={k} warna={WARNA_TIM[k] ?? null} tinggi={28} /><span>{tim(k).nama}</span><span className="redup">{ada ? 'Terpasang' : 'Tanda bawaan'}</span>{ada ? <button className="jelas" onClick={() => void fetch(`${API}logo-tim/${ada.split('/').at(-1)!.split('?')[0]}`, { method: 'DELETE', headers: KEPALA }).then(muatLogo)}>Lepas</button> : <span />}</li>; }
function Logo() {
  const [kabar, set] = useState(''), folder = useRef<HTMLInputElement>(null);
  const pasang = async (f: File[]) => {
    set('Memasang…'); const b: { nama: string; isi: Blob }[] = [], tolak: string[] = []; let jadi = 0;
    for (const x of f) { if (/\.zip$/i.test(x.name)) { try { b.push(...await bacaZip(await x.arrayBuffer())); } catch { tolak.push(`${x.name} tidak bisa dibuka`); } } else b.push({ nama: x.name, isi: x }); }
    for (const x of b) { const m = /([^/\\]+)\.(svg|png)$/i.exec(x.nama); if (!m) continue; const k = tim(m[1]!.replace(/[-_]/g, ' ')).kunci; if (!TIM.includes(k)) { tolak.push(`${m[0]} tidak dikenal sebagai tim`); continue; } const r = await fetch(`${API}logo-tim/${k}.${m[2]!.toLowerCase()}`, { method: 'PUT', headers: KEPALA, body: x.isi }); if (r.ok) jadi++; else tolak.push(`${m[0]}: ${await r.text()}`); }
    muatLogo(); set(`${jadi} logo terpasang.${tolak.length ? ` Dilewati: ${tolak.slice(0, 4).map((x) => x.replace(/\.$/, '')).join('; ')}.` : ''}`);
  };
  return <section><h2>Logo tim</h2><p>{NAMA} tidak membawa logo karena itu merek dagang. Kalau kamu punya berkasnya, pasang di sini: SVG atau PNG yang dinamai menurut timnya, misalnya ferrari.svg. Boleh satu per satu, satu folder, atau zip.</p>
    <p className="luar-tombol"><label className="tombol">Pilih berkas atau zip<input className="sr" type="file" multiple accept=".svg,.png,.zip" onChange={(e) => { void pasang([...e.target.files!]); e.target.value = ''; }} /></label><button className="tombol" onClick={() => folder.current!.click()}>Pilih folder</button><input ref={(x) => { folder.current = x; x?.setAttribute('webkitdirectory', ''); }} hidden type="file" onChange={(e) => { void pasang([...e.target.files!]); e.target.value = ''; }} /></p>
    {kabar && <p role="status">{kabar}</p>}<ul className="daftar-tim">{TIM.map((k) => <SatuTim key={k} k={k} />)}</ul></section>;
}
function Rekaman() {
  const [r, set] = useState<{ nama: string; ukuran: number; diubah: number }[]>([]); useEffect(() => { void fetch(`${API}rekaman`).then((x) => (x.ok ? x.json() : [])).then(set).catch(() => {}); }, []);
  return <section><h2>Rekaman live</h2>{r.length ? <ul className="rekaman">{r.map((x) => <li key={x.nama}><a href={ke('rekaman', x.nama)}>{x.nama.replace(/\.jsonl(\.gz)?$/, '').replace(/-/g, ' ')}</a><span className="redup">{(x.ukuran / 1e6).toFixed(1)} MB</span></li>)}</ul> : <p>Setiap sesi yang ditonton live terekam sendiri dan muncul di sini. Belum ada satu pun.</p>}</section>;
}
function Istilah() { return <section><h2>Istilah</h2><p>Istilah yang bergaris titik-titik di layar mana pun juga bisa disentuh untuk penjelasannya.</p><dl className="istilah">{Object.values(ISTILAH).filter(([n], i, a) => a.findIndex(([m]) => m === n) === i).sort((a, b) => a[0].localeCompare(b[0])).map(([n, x]) => <div key={n}><dt>{n}</dt><dd>{x}</dd></div>)}</dl></section>; }
/** Nama, versi, dan dukungan di paling atas; keterangan panjangnya di akhir halaman. */
function Singkat() { return <section className="tentang-singkat" aria-label="Tentang"><p className="tentang-nama"><TandaNama ukuran={48} /></p><p>Versi {version}, oleh Tiara</p>{DUKUNG && <><TombolDukung /><p className="redup">{NAMA} tetap gratis. Traktiran sepenuhnya sukarela dan tidak membuka fitur apa pun.</p></>}</section>; }
function Tentang() {
  return <section className="tentang"><h2>Sumber data dan lisensi</h2><p>{NAMA} adalah proyek pribadi yang tidak resmi. Tidak terkait dengan Formula 1, FIA, atau tim mana pun, nonkomersial, dan tidak untuk dijual. F1, nama tim, dan nama ajang adalah milik pemiliknya masing-masing.</p>
    <h3>Data</h3><p>Data live dari aliran live timing resmi F1. Sesi lama, GPS, dan telemetri dari <a href="https://openf1.org" target="_blank" rel="noreferrer">OpenF1</a> (CC BY-NC-SA 4.0). Hasil musim dari <a href="https://github.com/jolpica/jolpica-f1" target="_blank" rel="noreferrer">Jolpica-F1</a>. Prakiraan hujan dari <a href="https://open-meteo.com" target="_blank" rel="noreferrer">Open-Meteo</a> (CC BY 4.0). Peta dua dimensi dari bacinger/f1-circuits (MIT).</p>
    <h3>Mobil 3D</h3><p>Berdasarkan “F1 2026 concept (polygon model)” oleh <a href="https://sketchfab.com/Qvist_Designs" target="_blank" rel="noreferrer">Qvist_designs</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Disederhanakan, roda dibuat ulang, dan diwarnai menurut tim.</p>
    <h3>Ketinggian Portimão dan Istanbul</h3><p lang="en">Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.</p>
    <h3>Huruf</h3><p>Titillium Web, SIL Open Font License 1.1.</p><Lisensi /></section>;
}
