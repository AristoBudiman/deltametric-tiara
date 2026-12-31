/** Strategi ban semua mobil: panjang tiap stint di sumbu lap yang sama. Dipakai saat sesi berjalan dan di laporan. */
import type { Baris } from '../../../inti/klasemen.ts';
import { Kode } from '../bersama/Kode.tsx';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { lapKini } from '../bersama/tulis.ts';
import { Stint } from './Stint.tsx';

export function Strategi({ baris }: { baris?: Baris[] }) {
  const s = useSiaran(), { pilih, ubah } = usePilihan(), [lap, total] = lapKini(s.sesi), n = total || lap;
  return (
    <section className="strategi" aria-label="Strategi ban semua mobil">
      <ol>{(baris ?? s.baris).map((b, i) => <li key={b.nomor}><button aria-pressed={b.nomor === pilih} onClick={() => ubah(b.nomor)}><span className="n">{b.posisi ?? i + 1}</span><Kode k={b.kode} /><Stint s={s} b={b} /><span className="n redup">{b.jumlahStop}x</span></button></li>)}</ol>
      <p className="strategi-sumbu redup"><span>Lap 1</span>{n > 0 && <span>Lap {n}</span>}</p>
    </section>
  );
}
