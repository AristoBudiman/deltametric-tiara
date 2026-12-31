/** Batang ban satu mobil pada sumbu lap balapan. */
import type { Baris } from '../../../inti/klasemen.ts';
import { lapKini } from '../bersama/tulis.ts';
import { KOMPON, tulisanDi } from '../bersama/warna.ts';
import type { Siaran } from '../data/siaran.ts';

export function Stint({ s, b }: { s: Siaran; b: Baris }) {
  const [lap, total] = lapKini(s.sesi), nyata = s.sesi.catatan[b.nomor]?.lap.length ?? 0; let mulai = 0;
  const st = s.sesi.stint(b.nomor).map((x) => { const n = Math.max(0, Number(x.TotalLaps ?? 0) - Number(x.StartLaps ?? 0)), k = { dari: mulai, n, k: KOMPON[String(x.Compound ?? '')] }; mulai += n; return k; }), penuh = total || lap || Math.max(1, nyata, mulai);
  return <div className="stint" role="img" aria-label={`Stint: ${st.map((x) => `${x.k?.nama ?? 'ban tidak diketahui'} ${x.n} lap`).join(', ')}`}>
    {st.map((x, i) => <span key={i} style={{ left: `${(x.dari / penuh) * 100}%`, width: `${(x.n / penuh) * 100}%`, background: x.k?.warna ?? '#8b9194', color: tulisanDi(x.k?.warna ?? '#8b9194') }}>{x.n / penuh > 0.12 ? `${x.k?.huruf ?? '?'} ${x.n}` : ''}</span>)}
  </div>;
}
