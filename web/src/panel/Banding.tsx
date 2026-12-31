/** Dua pembalap berdampingan: yang lebih baik ditebalkan, lalu selisih waktu lap mereka sepanjang sesi. */
import { useMemo, useState } from 'react';
import { riwayatGap } from '../../../inti/hitungan.ts';
import { jenisSesi, type Baris } from '../../../inti/klasemen.ts';
import { papan, TITIK_UKUR, type TitikUkur } from '../../../inti/papan.ts';
import { Ban } from '../bersama/Ban.tsx';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { lapTeks } from '../bersama/tulis.ts';
import { Garis } from './Garis.tsx';

const NAMA = { posisi: 'Posisi', terbaik: 'Lap terbaik', terakhir: 'Lap terakhir', ideal: 'Lap ideal', pace: 'Pace stint ini' };
export function Banding() {
  const s = useSiaran(), { pilih } = usePilihan(), [lawan, setLawan] = useState(''), a = s.baris.find((b) => b.nomor === pilih), i = s.baris.indexOf(a!), lain = s.baris.filter((b) => b !== a), b = lain.find((x) => x.nomor === lawan) ?? s.baris[i - 1] ?? s.baris[i + 1], balap = jenisSesi(s.sesi) === 'race', P = papan(s.sesi, s.baris), n = Object.values(s.sesi.catatan).reduce((x, c) => x + c.lap.length, 0);
  const seri = useMemo(() => { if (!a || !b) return []; const lapB = new Map(s.sesi.catatan[b.nomor]?.lap.map((l) => [l.no, l.waktu])); const t = balap ? riwayatGap(s.sesi, a.nomor, b.nomor).map((x) => ({ x: x.lap, y: x.gap })) : (s.sesi.catatan[a.nomor]?.lap ?? []).flatMap((l) => { const w = lapB.get(l.no); return w && l.waktu && Math.abs(w - l.waktu) < 4 ? [{ x: l.no, y: w - l.waktu }] : []; }); return [{ kunci: b.kode, warna: b.warna, tebal: true, titik: t }]; }, [s, a?.nomor, b?.nomor, n, balap]);
  if (!a || !b) return <section className="banding"><p className="redup">Pilih pembalap di klasemen untuk dibandingkan.</p></section>;
  const x = P.baris.get(a.nomor)!, y = P.baris.get(b.nomor)!, baris: { n: string; a: number | null; b: number | null; teks: (v: number) => string; besar?: boolean }[] = [
    { n: NAMA.posisi, a: a.posisi, b: b.posisi, teks: (v) => `P${v}` }, { n: NAMA.terakhir, a: a.lapTerakhir.waktu, b: b.lapTerakhir.waktu, teks: lapTeks }, { n: NAMA.terbaik, a: a.lapTerbaik, b: b.lapTerbaik, teks: lapTeks }, { n: NAMA.ideal, a: x.ideal, b: y.ideal, teks: lapTeks }, ...(balap ? [{ n: NAMA.pace, a: x.paceStint, b: y.paceStint, teks: lapTeks }] : []),
    ...[0, 1, 2].map((k) => ({ n: `Sektor ${k + 1} terbaik`, a: x.sektor[k]!, b: y.sektor[k]!, teks: (v: number) => v.toFixed(3) })), ...(['I1', 'I2', 'ST'] as TitikUkur[]).map((k) => ({ n: `${TITIK_UKUR[k]}, km/jam`, a: x.laju[k] ?? null, b: y.laju[k] ?? null, teks: String, besar: true })),
  ], kepala = (q: Baris) => <><TandaTim nama={q.tim} warna={q.warna} /><b>{q.kode}</b><Ban kompon={q.ban} /></>;
  const maks = Math.max(1, ...seri.flatMap((q) => q.titik.map((p) => Math.abs(p.y)))), batas = Math.min(maks, balap ? 40 : 4);
  return <section className="banding" aria-label={`${a.kode} dibanding ${b.kode}`} data-gulir><table><thead><tr><th><span className="banding-siapa">{kepala(a)}</span></th><th /><th><span className="banding-siapa"><label><span className="sr">Pembanding</span><select value={b.nomor} onChange={(e) => setLawan(e.target.value)}>{lain.map((q) => <option key={q.nomor} value={q.nomor}>{q.kode}</option>)}</select></label><TandaTim nama={b.tim} warna={b.warna} /><Ban kompon={b.ban} /></span></th></tr></thead>
    <tbody>{baris.filter((q) => q.a !== null || q.b !== null).map((q) => { const m = q.a === null || q.b === null || q.a === q.b ? 0 : (q.a < q.b) !== !!q.besar ? 1 : 2; return <tr key={q.n}><td data-unggul={m === 1 || undefined}>{q.a === null ? '' : q.teks(q.a)}</td><th>{q.n}</th><td data-unggul={m === 2 || undefined}>{q.b === null ? '' : q.teks(q.b)}</td></tr>; })}</tbody></table>
    <p className="panel-ket"><span>{balap ? `Detik ${b.kode} di belakang ${a.kode}` : `Detik ${b.kode} lebih lambat tiap lap`}</span></p><div className="banding-grafik"><Garis nama={`Selisih ${a.kode} dan ${b.kode}`} seri={[{ ...seri[0]!, titik: seri[0]!.titik.filter((p) => Math.abs(p.y) <= batas) }]} y={[-batas, batas]} namaX="Lap" acuan={{ y: 0, teks: a.kode }} tegak={[-batas, batas].map((v) => Number(v.toFixed(1)))} teksY={(v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}`} /></div></section>;
}
