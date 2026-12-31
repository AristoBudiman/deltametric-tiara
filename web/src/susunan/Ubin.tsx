/**
 * Panel-panel di PC sebagai ubin. Dalam mode atur, panel dipindah dengan menyeret kepalanya dan ukurannya diubah dengan menyeret
 * pembatas; semuanya juga bisa lewat papan ketik. Data tetap berjalan selama diatur.
 */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { belah, daftarPanel, ganti, geser, PANEL, pindah, tata, tutup, type Panel, type Simpul, type Sisi } from '../../../inti/susunan.ts';
import { Tahan } from '../bersama/Tahan.tsx';
import { ISI } from './isi.tsx';

const persen = (x: number) => `${(x * 100).toFixed(4)}%`;
type Sasaran = { j: number[]; sisi: Sisi | 'tengah' } | null;
const sama = (a: readonly number[], b: readonly number[]) => a.join() === b.join();
export function Ubin({ pohon, atur, ubah, tersedia, penuh }: { pohon: Simpul; atur: boolean; ubah: (n: Simpul) => void; tersedia: Panel[]; /** Hanya lintasan yang tampil. */ penuh: boolean }) {
  const wadah = useRef<HTMLDivElement>(null), [seret, setSeret] = useState<{ j: number[]; p: Panel; ke: Sasaran } | null>(null), [tarik, setTarik] = useState<Simpul | null>(null), n = tarik ?? pohon, { daun, batas } = tata(n), dipakai = daftarPanel(n), kosong = tersedia.filter((p) => !dipakai.includes(p));
  const maket = daun.find((d) => d.p.includes('maket')), hanya = penuh && maket && !atur ? maket : null;
  const sasaran = (e: { clientX: number; clientY: number }, j: number[], p: Panel): Sasaran => {
    const k = wadah.current!.getBoundingClientRect(), x = (e.clientX - k.left) / k.width, y = (e.clientY - k.top) / k.height, d = daun.find((q) => x >= q.x && x < q.x + q.l && y >= q.y && y < q.y + q.t); if (!d) return null; const milik = sama(d.j, j); if (milik && (d.p.length === 1 || d.p.length < 2 || !d.p.includes(p))) return null;
    const u = (x - d.x) / d.l, v = (y - d.y) / d.t, s = [['kiri', u], ['kanan', 1 - u], ['atas', v], ['bawah', 1 - v]] as const, dekat = [...s].sort((a, b) => a[1] - b[1])[0]!; return dekat[1] < 0.28 ? { j: d.j, sisi: dekat[0] } : milik ? null : { j: d.j, sisi: 'tengah' };
  };
  const mulaiSeret = (e: PointerEvent<HTMLElement>, j: number[], p: Panel) => { if (e.button) return; e.preventDefault(); const el = e.currentTarget; el.setPointerCapture(e.pointerId); setSeret({ j, p, ke: null });
    const gerak = (x: globalThis.PointerEvent) => setSeret({ j, p, ke: sasaran(x, j, p) }), lepas = (x: globalThis.PointerEvent) => { el.removeEventListener('pointermove', gerak); el.removeEventListener('pointerup', lepas); el.removeEventListener('pointercancel', batal); const ke = sasaran(x, j, p); setSeret(null); if (ke) ubah(pindah(pohon, j, p, ke.j, ke.sisi)); }, batal = () => { el.removeEventListener('pointermove', gerak); el.removeEventListener('pointerup', lepas); el.removeEventListener('pointercancel', batal); setSeret(null); };
    el.addEventListener('pointermove', gerak); el.addEventListener('pointerup', lepas); el.addEventListener('pointercancel', batal); };
  const mulaiTarik = (e: PointerEvent<HTMLElement>, b: (typeof batas)[number]) => { e.preventDefault(); const el = e.currentTarget, k = wadah.current!.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY; el.setPointerCapture(e.pointerId); let baru = pohon;
    const gerak = (x: globalThis.PointerEvent) => { baru = geser(pohon, b.j, b.i, b.arah === 'mendatar' ? (x.clientX - x0) / (k.width * b.skala) : (x.clientY - y0) / (k.height * b.skala)); setTarik(baru); }, lepas = () => { el.removeEventListener('pointermove', gerak); el.removeEventListener('pointerup', lepas); el.removeEventListener('pointercancel', lepas); setTarik(null); if (baru !== pohon) ubah(baru); };
    el.addEventListener('pointermove', gerak); el.addEventListener('pointerup', lepas); el.addEventListener('pointercancel', lepas); };
  return <div className="ubin" ref={wadah} data-atur={atur || undefined}>
    {daun.map((d) => { const k = hanya ? (d === hanya ? { x: 0, y: 0, l: 1, t: 1 } : null) : d; return <div key={d.p[0]} className="ubin-satu" hidden={!k} data-asal={(seret && sama(seret.j, d.j)) || undefined} style={k ? { left: persen(k.x), top: persen(k.y), width: persen(k.l), height: persen(k.t) } : undefined}>
      <Daun p={d.p} atur={atur} kosong={kosong} seret={(e, p) => mulaiSeret(e, d.j, p)} ganti={(a, b) => ubah(ganti(pohon, d.j, a, b))} tutup={daun.length > 1 || d.p.length > 1 ? (p) => ubah(tutup(pohon, d.j, p)) : null} belah={(s, p) => ubah(belah(pohon, d.j, s, p))} />
      {seret?.ke && sama(seret.ke.j, d.j) && <div className="ubin-tuju" data-sisi={seret.ke.sisi}><b>{seret.ke.sisi === 'tengah' ? `Jadi tab bersama ${PANEL[d.p[0]!]}` : PANEL[seret.p]}</b></div>}</div>; })}
    {atur && batas.map((b) => <div key={`${b.j}-${b.i}`} className="ubin-batas" data-arah={b.arah} role="separator" tabIndex={0} aria-orientation={b.arah === 'mendatar' ? 'vertical' : 'horizontal'} aria-label="Pembatas panel, geser dengan panah" aria-valuenow={Math.round((b.arah === 'mendatar' ? b.x : b.y) * 100)} style={{ left: persen(b.x), top: persen(b.y), width: b.l ? persen(b.l) : undefined, height: b.t ? persen(b.t) : undefined }} onPointerDown={(e) => mulaiTarik(e, b)}
      onKeyDown={(e: KeyboardEvent) => { const m = b.arah === 'mendatar', f = e.key === (m ? 'ArrowRight' : 'ArrowDown') ? 0.02 : e.key === (m ? 'ArrowLeft' : 'ArrowUp') ? -0.02 : 0; if (f) { e.preventDefault(); ubah(geser(pohon, b.j, b.i, f)); } }} />)}
  </div>;
}
function Daun({ p, atur, kosong, seret, ganti, tutup, belah }: { p: Panel[]; atur: boolean; kosong: Panel[]; seret: (e: PointerEvent<HTMLElement>, p: Panel) => void; ganti: (a: Panel, b: Panel) => void; tutup: ((p: Panel) => void) | null; belah: (s: Sisi, p: Panel) => void }) {
  const [mau, buka] = useState<Panel>(p[0]!), kini = p.includes(mau) ? mau : p[0]!;
  return <>
    {(atur || p.length > 1) && <div className="ubin-kepala">{p.length > 1 ? <div className="sisi-pilih" role="group" aria-label="Tab panel">{p.map((x) => <button key={x} aria-pressed={x === kini} onClick={() => buka(x)}>{PANEL[x]}</button>)}</div> : null}
      {atur && <div className="ubin-alat"><span className="ubin-seret" onPointerDown={(e) => seret(e, kini)}><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M3 2h2v2H3zM9 2h2v2H9zM3 6h2v2H3zM9 6h2v2H9zM3 10h2v2H3zM9 10h2v2H9z" fill="currentColor" /></svg>{p.length > 1 ? 'Seret tab ini' : PANEL[kini]}</span>
        <select aria-label={`Ubah panel ${PANEL[kini]}`} value="" onChange={(e) => { const [k, x] = e.target.value.split(':') as [string, Panel]; if (k === 'ganti') ganti(kini, x); else belah(k as Sisi, x); }}><option value="" disabled>Ubah</option>{kosong.length > 0 && <><optgroup label="Ganti dengan">{kosong.map((x) => <option key={x} value={`ganti:${x}`}>{PANEL[x]}</option>)}</optgroup><optgroup label="Tambah di kanannya">{kosong.map((x) => <option key={x} value={`kanan:${x}`}>{PANEL[x]}</option>)}</optgroup><optgroup label="Tambah di bawahnya">{kosong.map((x) => <option key={x} value={`bawah:${x}`}>{PANEL[x]}</option>)}</optgroup></>}</select>
        {tutup && <button onClick={() => tutup(kini)} aria-label={`Tutup ${PANEL[kini]}`}>Tutup</button>}</div>}</div>}
    <div className="ubin-isi" inert={atur || undefined}><Tahan key={kini} nama={PANEL[kini]}>{ISI[kini]()}</Tahan></div>
  </>;
}
