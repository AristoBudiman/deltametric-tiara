/** Isi docs/LISENSI.md di dalam aplikasi, dimuat saat diminta. Hanya mengenal bentuk yang dipakai berkas itu: judul, tabel, kutipan, dan paragraf. */
import { useEffect, useState, type ReactNode } from 'react';

/** Tautan luar dan `kode`. Tautan ke berkas lain di repo tinggal namanya, karena berkasnya tidak ikut di aplikasi. */
const sebaris = (t: string): ReactNode[] => t.split(/(\[[^\]]+\]\([^)]+\)|`[^`]+`)/).map((x, i) => {
  const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(x); if (m) return /^https?:/.test(m[2]!) ? <a key={i} href={m[2]} target="_blank" rel="noreferrer">{m[1]}</a> : m[1];
  return x.replace(/^`(.+)`$/, '$1');
});
function Blok({ isi }: { isi: string }) {
  const b = isi.split('\n');
  if (isi.startsWith('#')) return <h4>{b[0]!.replace(/^#+ /, '')}</h4>;
  if (isi.startsWith('|')) return <ul>{b.slice(2).map((x) => { const [nama, ...lain] = x.split('|').slice(1, -1).map((y) => y.trim()); return <li key={x}><b>{sebaris(nama!)}</b>{lain.filter((y) => y !== '-').map((y, i) => <span key={i}>{sebaris(y)}</span>)}</li>; })}</ul>;
  if (isi.startsWith('>')) return <blockquote lang="en">{b.map((x) => x.replace(/^> ?/, '')).join('\n').split(/\n\s*\n/).map((x, i) => <p key={i}>{x}</p>)}</blockquote>;
  return <p>{sebaris(b.join(' '))}</p>;
}
export function Lisensi() {
  const [buka, setBuka] = useState(false), [t, set] = useState<string | null>(null), [galat, setGalat] = useState(false);
  useEffect(() => { if (buka && t === null) import('../../../docs/LISENSI.md?raw').then((x) => set(x.default), () => setGalat(true)); }, [buka, t]);
  return <><h3>Lisensi</h3><p>Aplikasi ini memakai pustaka dan bahan buatan orang lain.</p><p className="luar-tombol"><button className="tombol" aria-expanded={buka} onClick={() => { setGalat(false); setBuka(!buka); }}>{buka ? 'Tutup lisensi' : 'Baca semua lisensi'}</button></p>
    {buka && galat && <p role="alert">Lisensi tidak bisa dimuat. Tutup lalu buka lagi.</p>}
    {buka && t && <div className="lisensi">{t.replace(/\r/g, '').split(/\n\n+/).slice(1).filter((x) => x.trim()).map((x, i) => <Blok key={i} isi={x.trim()} />)}</div>}</>;
}
