/** Lembar waktu: semua kolom, bisa dipilih, ditukar urutannya, dan diurutkan. Baris berpindah dengan gerakan yang bisa diikuti mata. */
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { trenGap } from '../../../inti/hitungan.ts';
import { jenisSesi, type Baris } from '../../../inti/klasemen.ts';
import { jarakKe, papan, TITIK_UKUR, type Acuan, type Papan, type TitikUkur } from '../../../inti/papan.ts';
import { penalti, trackLimits } from '../../../inti/pelanggaran.ts';
import { Ban } from '../bersama/Ban.tsx';
import type { Istilah } from '../bersama/istilah.ts';
import { Jelas } from '../bersama/Jelas.tsx';
import { Kode } from '../bersama/Kode.tsx';
import { useFavorit } from '../data/favorit.ts';
import { HP, useLayar, usePilihan, useSiaran } from '../bersama/pakai.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { prediksi, type Prediksi } from '../../../inti/prediksi.ts';
import { lapKini, lapTeks, STATUS, suasana, tulisGap } from '../bersama/tulis.ts';
import { useSetelan } from '../data/setelan.ts';
import type { Siaran } from '../data/siaran.ts';
import { Tren } from './Klasemen.tsx';

interface Isi { s: Siaran; P: Papan; acuan: Acuan; balap: boolean; penalti: Map<string, number>; limits: Map<string, { n: number; terancam: boolean }>; akhir: Map<string, Prediksi> }
interface Kolom { judul: string; nama: string; i?: Istilah; kiri?: boolean; race?: boolean; isi: (b: Baris, x: Isi, i: number) => ReactNode; nilai: (b: Baris, x: Isi, i: number) => number | null; /** Nilai besar lebih dulu saat diurutkan. */ turun?: boolean }
const cepat = (x: { tercepat: boolean; terbaikPribadi: boolean }) => (x.tercepat ? 'semua' : x.terbaikPribadi ? 'pribadi' : undefined), tanda = (d: number) => `${d < 0 ? '−' : '+'}${Math.abs(d) >= 100 ? Math.abs(d).toFixed(0) : Math.abs(d).toFixed(3)}`;
const sektor = (i: number): Kolom => ({ judul: `S${i + 1}`, nama: `Sektor ${i + 1} terakhir`, nilai: (b) => b.sektor[i]?.waktu ?? null, isi: (b) => b.sektor[i]?.waktu != null && <span data-cepat={cepat(b.sektor[i]!)}>{b.sektor[i]!.waktu!.toFixed(3)}</span> });
const sektorBaik = (i: number): Kolom => ({ judul: `S${i + 1} terbaik`, nama: `Sektor ${i + 1} terbaik`, nilai: (b, x) => x.P.baris.get(b.nomor)?.sektor[i] ?? null, isi: (b, x) => { const v = x.P.baris.get(b.nomor)?.sektor[i]; return v != null && <span data-cepat={x.P.sektor[i]?.mobil === b.nomor ? 'semua' : undefined}>{v.toFixed(3)}</span>; } });
const laju = (k: TitikUkur): Kolom => ({ judul: k === 'ST' ? 'Trap' : k, nama: `Kecepatan ${TITIK_UKUR[k].toLowerCase()}, km/jam`, turun: true, nilai: (b, x) => x.P.baris.get(b.nomor)?.laju[k] ?? null, isi: (b, x) => { const v = x.P.baris.get(b.nomor)?.laju[k]; return v ? <span data-cepat={x.P.lajuTercepat[k]?.mobil === b.nomor ? 'semua' : undefined}>{v}</span> : ''; } });
const KOLOM: Record<string, Kolom> = {
  gap: { judul: 'Gap', nama: 'Gap ke acuan', i: 'gap', nilai: (b, x) => jarakKe(x.s.baris, b, x.acuan, x.balap), isi: (b, x) => { if (b.status === 'tersingkir' || b.status === 'gugur') return <span className="redup">{STATUS[b.status]}</span>; const d = jarakKe(x.s.baris, b, x.acuan, x.balap); return d === null ? (x.balap && b.gap.jenis === 'putaran' ? tulisGap(b.gap) : '') : d === 0 ? '' : tanda(d); } },
  interval: { judul: 'Interval', nama: 'Interval ke mobil di depan', i: 'interval', race: true, nilai: (b) => (b.interval.jenis === 'detik' ? b.interval.nilai : null), isi: (b) => (b.status === 'tersingkir' ? '' : tulisGap(b.interval)) },
  tren: { judul: 'Tren', nama: 'Tren gap per lap', i: 'tren', race: true, nilai: (b, x) => { const i = x.s.baris.indexOf(b), a = x.s.baris[i - 1]; return a && b.status === 'lintasan' ? trenGap(x.s.sesi, a.nomor, b.nomor) : null; }, isi: (b, x) => { const i = x.s.baris.indexOf(b), a = x.s.baris[i - 1]; return a && b.status === 'lintasan' ? <Tren t={trenGap(x.s.sesi, a.nomor, b.nomor)} /> : ''; } },
  ban: { judul: 'Ban', nama: 'Ban dan umurnya', i: 'ban', kiri: true, nilai: (b) => b.umurBan, isi: (b) => <span className="kl-ban"><Ban kompon={b.ban} ukuran={18} />{b.umurBan ?? ''}</span> },
  baru: { judul: 'Set', nama: 'Ban baru atau bekas', kiri: true, nilai: (b) => (b.banBaru === null ? null : Number(b.banBaru)), isi: (b) => (b.banBaru === null ? '' : b.banBaru ? 'Baru' : 'Bekas') },
  stop: { judul: 'Stop', nama: 'Jumlah pit stop', race: true, nilai: (b) => b.jumlahStop, isi: (b) => b.jumlahStop },
  status: { judul: 'Di mana', nama: 'Status mobil', kiri: true, nilai: () => null, isi: (b) => STATUS[b.status] || <span className="redup">Lintasan</span> },
  terakhir: { judul: 'Terakhir', nama: 'Lap terakhir', nilai: (b) => b.lapTerakhir.waktu, isi: (b) => <span data-cepat={cepat(b.lapTerakhir)}>{lapTeks(b.lapTerakhir.waktu)}</span> },
  terbaik: { judul: 'Terbaik', nama: 'Lap terbaik', nilai: (b) => b.lapTerbaik, isi: (b, x) => { const c = Math.min(...x.s.baris.map((y) => y.lapTerbaik ?? Infinity)); return b.lapTerbaik !== null && <span data-cepat={b.lapTerbaik === c ? 'semua' : undefined}>{lapTeks(b.lapTerbaik)}</span>; } },
  mini: { judul: 'Mini-sektor', nama: 'Mini-sektor', i: 'mini', kiri: true, nilai: () => null, isi: (b) => <span className="lb-mini" aria-hidden>{b.mini.map((x, i) => <span key={i}>{x.map((v, j) => <i key={j} data-s={v} />)}</span>)}</span> },
  s1: sektor(0), s2: sektor(1), s3: sektor(2), b1: sektorBaik(0), b2: sektorBaik(1), b3: sektorBaik(2),
  ideal: { judul: 'Ideal', nama: 'Lap ideal', i: 'ideal', nilai: (b, x) => x.P.baris.get(b.nomor)?.ideal ?? null, isi: (b, x) => lapTeks(x.P.baris.get(b.nomor)?.ideal ?? null) },
  pace: { judul: 'Pace stint', nama: 'Pace stint ini', i: 'pace', nilai: (b, x) => x.P.baris.get(b.nomor)?.paceStint ?? null, isi: (b, x) => lapTeks(x.P.baris.get(b.nomor)?.paceStint ?? null) },
  i1: laju('I1'), i2: laju('I2'), fl: laju('FL'), st: laju('ST'),
  grid: { judul: 'Dari grid', nama: 'Naik turun dari grid', race: true, turun: true, nilai: (b, x) => x.P.baris.get(b.nomor)?.dariGrid ?? null, isi: (b, x) => { const d = x.P.baris.get(b.nomor)?.dariGrid; return d == null ? '' : d === 0 ? 'tetap' : <span className="lb-pindah"><svg width="8" height="7" viewBox="0 0 8 7" aria-hidden><path d={d > 0 ? 'M4 0 8 7H0Z' : 'M4 7 0 0H8Z'} fill="currentColor" /></svg><span className="sr">{d > 0 ? 'naik' : 'turun'}</span>{Math.abs(d)}</span>; } },
  akhir: { judul: 'Finis?', nama: 'Perkiraan posisi finis', i: 'akhir', race: true, nilai: (b, x) => x.akhir.get(b.nomor)?.posisi ?? null, isi: (b, x) => { const p = x.akhir.get(b.nomor); return p ? `P${p.antara[0]}-${p.antara[1]}` : ''; } },
  lap: { judul: 'Lap', nama: 'Jumlah lap', turun: true, nilai: (b, x) => x.s.sesi.catatan[b.nomor]?.lap.length ?? 0, isi: (b, x) => x.s.sesi.catatan[b.nomor]?.lap.length || b.lap || '' },
  limits: { judul: 'Limits', nama: 'Track limits: waktu dihapus', i: 'limits', turun: true, nilai: (b, x) => x.limits.get(b.nomor)?.n ?? null, isi: (b, x) => { const l = x.limits.get(b.nomor); return l ? <span data-bahaya={l.terancam || undefined} title={l.terancam ? 'Pelanggaran berikutnya berujung penalti' : undefined}>{l.n}{l.terancam ? '!' : ''}</span> : ''; } },
  penalti: { judul: 'Penalti', nama: 'Jumlah penalti', race: true, turun: true, nilai: (b, x) => x.penalti.get(b.nomor) ?? null, isi: (b, x) => x.penalti.get(b.nomor) ?? '' },
};
const BAWAAN = { race: ['gap', 'interval', 'tren', 'ban', 'stop', 'terakhir', 'terbaik', 's1', 's2', 's3', 'mini', 'pace', 'grid', 'akhir', 'st', 'limits'], lain: ['terbaik', 'gap', 'terakhir', 's1', 's2', 's3', 'mini', 'b1', 'b2', 'b3', 'ideal', 'ban', 'lap', 'st', 'status'] };

export function Lembar() {
  const s = useSiaran(), hp = useLayar(HP), { pilih, ubah } = usePilihan(), balap = jenisSesi(s.sesi) === 'race', jenis = balap ? 'race' : 'lain', [simpan, setKolom] = useSetelan<string[] | null>(`kolom:${hp ? 'hp' : 'pc'}:${jenis}`, null), [acu, setAcu] = useSetelan<'pemimpin' | 'depan' | 'pilih' | 'favorit'>('acuan', 'pemimpin'), { ada: fav } = useFavorit(), favorit = s.baris.find((b) => fav.has(b.kode)), [urut, setUrut] = useState<{ k: string; balik: boolean } | null>(null), tubuh = useRef<HTMLTableSectionElement>(null), letak = useRef(new Map<string, number>());
  const ada = Object.keys(KOLOM).filter((k) => balap || !KOLOM[k]!.race), kolom = (simpan ?? BAWAAN[jenis]).filter((k) => ada.includes(k)), P = useMemo(() => papan(s.sesi, s.baris), [s, s.versi]), kode = s.baris.find((b) => b.nomor === pilih)?.kode;
  const x: Isi = { s, P, balap, acuan: acu === 'pilih' ? { mobil: pilih } : acu === 'favorit' ? (favorit ? { mobil: favorit.nomor } : 'pemimpin') : acu, penalti: new Map(), limits: new Map(), akhir: new Map(kolom.includes('akhir') && suasana(s.sesi).kunci !== 'selesai' ? prediksi(s.sesi, s.baris, ...lapKini(s.sesi))?.map((p) => [p.mobil, p]) : []) };
  for (const p of penalti(s.sesi)) x.penalti.set(p.mobil, (x.penalti.get(p.mobil) ?? 0) + 1); for (const t of trackLimits(s.sesi)) x.limits.set(t.mobil, { n: t.dihapus.length, terancam: t.terancam && !t.dihukum });
  const U = urut && KOLOM[urut.k], B = U ? s.baris.map((b, i) => ({ b, v: U.nilai(b, x, i) })).sort((a, b) => (a.v === null ? 1 : b.v === null ? -1 : (a.v - b.v) * (U.turun ? -1 : 1) * (urut.balik ? -1 : 1))).map((y) => y.b) : s.baris;
  // Baris yang pindah meluncur dari tempat lamanya.
  useLayoutEffect(() => { const diam = matchMedia('(prefers-reduced-motion: reduce)').matches; tubuh.current?.querySelectorAll<HTMLElement>('tr[data-m]').forEach((e) => { const m = e.dataset.m!, y = e.offsetTop, lalu = letak.current.get(m); if (!diam && lalu !== undefined && lalu !== y) e.animate([{ transform: `translateY(${lalu - y}px)` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }); letak.current.set(m, y); }); }, [B.map((b) => b.nomor).join(), kolom.length]);
  const klik = (k: string) => setUrut(urut?.k !== k ? { k, balik: false } : urut.balik ? null : { k, balik: true }), bisa = (k: string) => k !== 'mini' && k !== 'status';
  return <section className="lembar-waktu" aria-label="Lembar waktu">
    <div className="lb-alat"><label>Gap terhadap <select value={acu === 'favorit' && !favorit ? 'pemimpin' : acu} onChange={(e) => setAcu(e.target.value as typeof acu)}><option value="pemimpin">{balap ? 'pemimpin' : 'yang tercepat'}</option><option value="depan">mobil di depan</option><option value="pilih">{kode ? `${kode}, yang dipilih` : 'pembalap pilihan'}</option>{favorit && <option value="favorit">{favorit.kode}, favorit</option>}</select></label>
      <p className="lb-sektor">{P.sektor.map((q, i) => q && <span key={i}>S{i + 1} <b data-cepat="semua">{q.waktu.toFixed(3)}</b> {s.baris.find((b) => b.nomor === q.mobil)?.kode}</span>)}</p>{urut && <button className="jelas" onClick={() => setUrut(null)}>Kembali ke urutan posisi</button>}<PilihKolom ada={ada} kolom={kolom} setel={setKolom} diubah={simpan !== null} /></div>
    <div className="lb-gulir" data-gulir><table><thead><tr><th className="lb-tetap">Pos</th>{kolom.map((k) => { const q = KOLOM[k]!; return <th key={k} className={q.kiri ? 'kiri' : undefined} aria-sort={urut?.k === k ? ((urut.balik ? 1 : 0) !== (q.turun ? 1 : 0) ? 'descending' : 'ascending') : undefined}>{bisa(k) ? <button onClick={() => klik(k)} title={`Urutkan menurut ${q.nama.toLowerCase()}`}>{q.judul}{urut?.k === k && <svg width="8" height="7" viewBox="0 0 8 7" aria-hidden><path d={urut.balik ? 'M4 0 8 7H0Z' : 'M4 7 0 0H8Z'} fill="currentColor" /></svg>}</button> : q.i ? <Jelas i={q.i}>{q.judul}</Jelas> : q.judul}</th>; })}</tr></thead>
      <tbody ref={tubuh}>{B.map((b, i) => <tr key={b.nomor} data-m={b.nomor} data-pilih={b.nomor === pilih || undefined} data-keluar={b.status === 'tersingkir' || b.status === 'gugur' || undefined} onClick={() => ubah(b.nomor)}><th className="lb-tetap" scope="row"><button aria-pressed={b.nomor === pilih} aria-label={`${b.posisi} ${b.nama}`}><span className="n">{b.posisi}</span><TandaTim nama={b.tim} warna={b.warna} /><Kode k={b.kode} /></button></th>{kolom.map((k) => <td key={k} className={KOLOM[k]!.kiri ? 'kiri' : undefined}>{KOLOM[k]!.isi(b, x, i)}</td>)}</tr>)}</tbody></table></div>
  </section>;
}
function PilihKolom({ ada, kolom, setel, diubah }: { ada: string[]; kolom: string[]; setel: (x: string[] | null) => void; diubah: boolean }) {
  const tukar = (i: number, d: number) => { const a = [...kolom]; [a[i], a[i + d]] = [a[i + d]!, a[i]!]; setel(a); };
  return <><button className="tombol lb-kolom" popoverTarget="pilih-kolom">Kolom</button><div id="pilih-kolom" popover="auto" className="lembar kolom-pilih"><h2>Kolom lembar waktu</h2><ol>{kolom.map((k, i) => <li key={k}><label><input type="checkbox" checked disabled={kolom.length === 1} onChange={() => setel(kolom.filter((y) => y !== k))} />{KOLOM[k]!.nama}</label><button disabled={!i} aria-label={`Majukan ${KOLOM[k]!.nama}`} onClick={() => tukar(i, -1)}>↑</button><button disabled={i === kolom.length - 1} aria-label={`Mundurkan ${KOLOM[k]!.nama}`} onClick={() => tukar(i, 1)}>↓</button></li>)}</ol>
    {ada.length > kolom.length && <><h3>Belum tampil</h3><ul>{ada.filter((k) => !kolom.includes(k)).map((k) => <li key={k}><label><input type="checkbox" checked={false} onChange={() => setel([...kolom, k])} />{KOLOM[k]!.nama}</label></li>)}</ul></>}{diubah && <button className="tombol" onClick={() => setel(null)}>Kembalikan bawaan</button>}</div></>;
}
