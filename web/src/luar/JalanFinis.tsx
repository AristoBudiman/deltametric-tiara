/** Podium sebagai jarak: mobil-mobil terdepan di jalan yang sama pada saat pemenang menyentuh garis. */
import { useEffect, useRef, useState } from 'react';
import type { Laporan } from '../../../inti/laporan.ts';
import { pembuatSprite } from '../bersama/sprite.ts';
import { usePilihan } from '../bersama/pakai.ts';
import { useTema } from '../bersama/tema.ts';
import { warnaTim } from '../bersama/warna.ts';

export function JalanFinis({ h }: { h: Laporan }) {
  const [sprite, set] = useState<Awaited<ReturnType<typeof pembuatSprite>> | null>(null), t = useTema(), { pilih, ubah } = usePilihan(), wadah = useRef<HTMLDivElement>(null), [L, ukur] = useState(0);
  useEffect(() => { void pembuatSprite().then((f) => set(() => f)); const o = new ResizeObserver(([e]) => ukur(e!.contentRect.width)); o.observe(wadah.current!); return () => o.disconnect(); }, []);
  const gap = (b: Laporan['baris'][number]) => (b.gap.jenis === 'pemimpin' ? 0 : b.gap.jenis === 'detik' ? b.gap.nilai : null), urut = h.baris.filter((b) => b.finis && gap(b) !== null).sort((a, b) => gap(a)! - gap(b)!), depan = urut.filter((b, i) => i < 3 || (i < (L < 480 ? 6 : 10) && gap(b)! <= 40)), jauh = Math.max(10, ...depan.map((b) => gap(b)!)), langkah = [2, 5, 10, 20, 30].find((x) => jauh / x <= (L < 480 ? 4 : 7)) ?? 60;
  const PJ = L < 480 ? 46 : 58, kanan = 26, kiri = PJ + 42, x = (d: number) => L - kanan - (d / jauh) * (L - kanan - kiri);
  // Tiap mobil mengambil jalur pertama yang masih kosong, jadi yang berdekatan bersisian dan tidak bertumpuk.
  const ujung: number[] = [], jalur = depan.map((b) => { const kn = x(gap(b)!), j = ujung.findIndex((u) => kn < u - 4), k = j < 0 ? ujung.length : j; ujung[k] = kn - PJ - 38; return k; });
  return (
    <figure className="finis" ref={wadah}>
      <div className="finis-jalan" style={{ height: 50 + Math.max(3, ujung.length) * 31 }}>
        <i className="finis-garis" style={{ right: kanan - 8 }} />
        {Array.from({ length: Math.floor(jauh / langkah) }, (_, i) => (i + 1) * langkah).map((d) => <span key={d} className="finis-tik" style={{ left: x(d) }}><small>{d}</small></span>)}
        {L > 0 && depan.map((b, i) => <button key={b.nomor} aria-pressed={b.nomor === pilih} onClick={() => ubah(b.nomor)} className="finis-mobil" style={{ left: x(gap(b)!) - PJ, top: 12 + jalur[i]! * 31 }} aria-label={`${b.nama}, ${gap(b) ? `${gap(b)!.toFixed(3)} detik di belakang` : 'pemenang'}`}><b>{b.kode}</b>{sprite && <img alt="" width={PJ} height={(PJ * 104) / 280} src={gambar(sprite, warnaTim(b.warna, t.aspal, 1.8))} />}</button>)}
      </div>
      <figcaption className="redup">Jarak saat pemenang menyentuh garis, dalam detik.</figcaption>
    </figure>
  );
}
const simpan = new Map<string, string>();
function gambar(f: Awaited<ReturnType<typeof pembuatSprite>>, w: string): string { let u = simpan.get(w); if (!u) simpan.set(w, (u = f(w, '#8b9194').toDataURL())); return u; }
