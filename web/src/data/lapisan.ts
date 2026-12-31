/** Lapisan lensa untuk sesi yang sedang tampil, dengan warnanya di tema ini. */
import { useCallback, useMemo } from 'react';
import { banding, kecepatan, kemiringan, miniTercepat, type Lapisan, type NamaLapisan, type Rona } from '../../../inti/lapisan.ts';
import { papan } from '../../../inti/papan.ts';
import type { Lap } from '../../../inti/sesi.ts';
import { telemetriLap } from '../../../inti/telemetri.ts';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { useTema } from '../bersama/tema.ts';
import { warnaTim } from '../bersama/warna.ts';
import type { Siaran } from './siaran.ts';

const terbaik = (s: Siaran, m: string): Lap | null => (s.sesi.catatan[m]?.lap ?? []).reduce<Lap | null>((a, x) => (x.waktu !== null && !x.dihapus && (!a || x.waktu < a.waktu!) ? x : a), null);
export function useLapisan(nama: NamaLapisan | null, lawan: string): { lapisan: Lapisan; warna: (r: Rona) => string; lawan: string } | null {
  const s = useSiaran(), t = useTema(), { pilih } = usePilihan(), a = s.baris.find((b) => b.nomor === pilih), i = s.baris.indexOf(a!), b = s.baris.find((x) => x.nomor === lawan && x !== a) ?? s.baris[i - 1] ?? s.baris[i + 1];
  const perlu = nama === 'banding' || nama === 'kecepatan', la = perlu && a ? terbaik(s, a.nomor) : null, lb = nama === 'banding' && b ? terbaik(s, b.nomor) : null, tel = s.gps && s.telemetri;
  const A = useMemo(() => (tel && a && la ? telemetriLap(s.gps!, s.telemetri!, s.lintasan, a.nomor, la) : null), [s, tel, a?.nomor, la?.no]), B = useMemo(() => (tel && b && lb ? telemetriLap(s.gps!, s.telemetri!, s.lintasan, b.nomor, lb) : null), [s, tel, b?.nomor, lb?.no]);
  // Lapisan dihitung ulang hanya bila isinya berubah, bukan empat kali sedetik.
  const P = nama === 'banding' && !(A && B) ? papan(s.sesi, s.baris).baris : null, sa = (a && P?.get(a.nomor)?.sektor) ?? [], sb = (b && P?.get(b.nomor)?.sektor) ?? [], kunci = nama === 'mini' ? JSON.stringify(s.sesi.miniTercepat) + s.penaksir.mini.jumlah.join() : nama === 'banding' ? `${sa.join()}|${sb.join()}` : '';
  const lapisan = useMemo((): Lapisan | null => { const l = s.lintasan, kode = (m: string) => s.baris.find((x) => x.nomor === m)?.kode ?? m; return nama === 'kecepatan' ? kecepatan(l, A, a?.kode ?? '') : nama === 'miring' ? kemiringan(l) : nama === 'mini' ? miniTercepat(l, s.sesi, s.penaksir.mini, kode) : nama === 'banding' && a && b ? banding(l, a, b, A, B, sa, sb) : null; }, [s, nama, A, B, a?.nomor, b?.nomor, kunci]);
  const warna = useCallback((r: Rona): string => { if (r.jenis === 'mobil') { const m = s.baris.find((x) => x.nomor === r.nomor); return r.nomor !== a?.nomor && nama === 'banding' && m?.warna === a?.warna ? t.tinta : warnaTim(m?.warna ?? null, t.kertas, 2.4); } return r.jenis === 'naik' ? t.naik : r.jenis === 'turun' ? t.turun : r.jenis === 'besar' ? t.tinta : t.redup; }, [s, t, a?.nomor, a?.warna, nama]);
  return useMemo(() => (lapisan ? { lapisan, warna, lawan: b?.nomor ?? '' } : null), [lapisan, warna, b?.nomor]);
}
