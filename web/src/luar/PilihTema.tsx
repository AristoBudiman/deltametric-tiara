/** Pilihan tema dengan contoh kecil yang memakai hitungan warna yang sama dengan layar sungguhan. Contohnya mengikuti yang sedang ditunjuk; menekannya mengganti seluruh aplikasi. */
import { useMemo, useState, type CSSProperties } from 'react';
import { hitungTema, TEMA, TEMA_BAWAAN, variabel } from '../../../inti/tema.ts';
import { TandaNama } from '../bersama/Merek.tsx';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { IsiTema, useTema } from '../bersama/tema.ts';
import { sambungkanTema } from '../bersama/pindah.ts';
import { WARNA_TIM } from '../bersama/warna.ts';
import { useSetelan } from '../data/setelan.ts';

const BARIS = [['1', 'mercedes', 'ANT', 'Pemimpin'], ['2', 'mclaren', 'NOR', '5.765'], ['3', 'ferrari', 'LEC', '1.394']] as const, MINI = [2048, 2049, 2048, 2051, 2049, 0, 0, 0];
export function PilihTema() {
  const [kunci, setKunci] = useSetelan('tema', TEMA_BAWAAN), kini = useTema(), [tunjuk, setTunjuk] = useState<string | null>(null), t = useMemo(() => hitungTema(tunjuk ?? kunci, kini.malam), [tunjuk, kunci, kini.malam]);
  return <section><h2>Tema</h2><p>Hanya untuk layar ini; HP dan laptop punya pilihannya sendiri. Terang dan malam diganti lewat tombol Malam.</p>
    <div className="tema-pilih"><ul>{TEMA.map((x) => <li key={x.kunci}><button aria-pressed={x.kunci === kini.kunci} onClick={() => sambungkanTema(() => setKunci(x.kunci))} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setTunjuk(x.kunci); }} onPointerLeave={() => setTunjuk(null)} onFocus={() => setTunjuk(x.kunci)} onBlur={() => setTunjuk(null)}><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden><path d="M0 0H26V26H0Z" fill={x.dasar} /><path d="M0 0H26L0 26Z" fill={x.aksen} /></svg><span>{x.nama}</span></button></li>)}</ul>
      <IsiTema value={t}><div className="tema-contoh" aria-hidden style={variabel(t) as CSSProperties}><div className="kepala"><TandaNama /><span className="tombol" data-tekan>Susunan</span></div>
        <ol>{BARIS.map(([p, tim, kode, gap], i) => <li key={kode} data-pilih={i === 1 || undefined}><b>{p}</b><TandaTim nama={tim} warna={WARNA_TIM[tim] ?? null} /><b>{kode}</b><span className={i ? '' : 'redup'}>{gap}</span></li>)}</ol>
        <div className="mini-langkah">{MINI.map((m, i) => <i key={i} data-s={m} />)}</div>
        <svg viewBox="0 0 300 92" className="tema-maket"><path d="M10 78 48 18H252L290 78Z" fill={t.muka} /><path d="M10 78H290V87H10Z" fill={t.alas} /><path d="M50 72 78 28H224L250 72Z" fill={t.muka2} stroke={t.tepi} /><path d="M84 40C120 14 190 20 214 34S196 50 206 60 110 70 90 60 70 50 84 40Z" transform="translate(0 7)" fill="none" stroke={t.dinding} strokeWidth="13" /><path d="M84 40C120 14 190 20 214 34S196 50 206 60 110 70 90 60 70 50 84 40Z" fill="none" stroke={t.jalan} strokeWidth="6" /></svg></div></IsiTema></div></section>;
}
