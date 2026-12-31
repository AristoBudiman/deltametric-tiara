/** Pembalap terpilih dari dekat. Pertanyaannya berbeda tiap sesi, jadi isinya juga. */
import type { ReactNode } from 'react';
import { lapBerjalan } from '../../../inti/flying.ts';
import { eliminasi, keluarPit, lapIdeal, longRun, pitLoss, terbaikPerKompon, trenGap } from '../../../inti/hitungan.ts';
import { jenisSesi, type Baris } from '../../../inti/klasemen.ts';
import { Ban } from '../bersama/Ban.tsx';
import { Jelas } from '../bersama/Jelas.tsx';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { prediksi } from '../../../inti/prediksi.ts';
import { lapKini, lapTeks, STATUS, suasana, tulisGap } from '../bersama/tulis.ts';
import { useFavorit } from '../data/favorit.ts';
import type { Siaran } from '../data/siaran.ts';
import { Stint } from './Stint.tsx';

const NAMA_MINI: Record<number, string> = { 2048: 'tidak lebih cepat', 2049: 'terbaik pribadi', 2051: 'tercepat', 2064: 'pit lane' };
/** Deretan langkah: tinggi isi membedakan status, jadi terbaca tanpa warna. */
export function MiniSektor({ b }: { b: Baris }) {
  return (
    <div className="mini" role="img" aria-label={`Mini-sektor: ${b.mini.flat().map((v) => NAMA_MINI[v] ?? 'belum').join(', ')}`}>
      {b.mini.map((x, i) => (
        <div key={i} className="mini-sektor" style={{ flexGrow: x.length || 1 }}>
          <div className="mini-langkah">{x.map((v, j) => <i key={j} data-s={v} />)}</div>
          <span data-cepat={b.sektor[i]?.tercepat ? 'semua' : b.sektor[i]?.terbaikPribadi ? 'pribadi' : undefined}>{b.sektor[i]?.waktu != null ? b.sektor[i]!.waktu!.toFixed(3) : `S${i + 1}`}</span>
        </div>
      ))}
    </div>
  );
}
function kalimatJarak(s: Siaran, a: Baris | undefined, b: Baris | undefined, milik: 'depan' | 'belakang'): ReactNode {
  if (!a || !b || b.interval.jenis === 'tidak-ada' || a.status !== 'lintasan' || b.status !== 'lintasan') return null;
  const t = trenGap(s.sesi, a.nomor, b.nomor), lain = milik === 'depan' ? a : b;
  return <><b>{tulisGap(b.interval)}</b> {milik === 'depan' ? 'ke' : 'dari'} {lain.kode}{t !== null && Math.abs(t) >= 0.05 ? <>, {t < 0 ? 'mendekat' : 'menjauh'} {Math.abs(t).toFixed(2)} per lap</> : null}</>;
}

export function Kartu({ ringkas }: { ringkas?: boolean }) {
  const s = useSiaran(), { pilih } = usePilihan(), i = s.baris.findIndex((b) => b.nomor === pilih), b = s.baris[i], jenis = jenisSesi(s.sesi);
  if (!b) return <section className="kartu"><p className="redup">Pilih pembalap di klasemen untuk melihat lap, stint, dan jendela pitnya.</p></section>;
  return (
    <section className="kartu" aria-label={`Pembalap terpilih, ${b.nama}`}>
      {!ringkas && <header><strong className="besar">{b.posisi}</strong><div><h2>{b.nama}</h2><p><TandaTim nama={b.tim} warna={b.warna} />{STATUS[b.status] || b.tim}<TandaiFavorit kode={b.kode} /></p></div><dl><div><dt>Terakhir</dt><dd>{lapTeks(b.lapTerakhir.waktu) || 'belum'}</dd></div><div><dt>Terbaik</dt><dd>{lapTeks(b.lapTerbaik) || 'belum'}</dd></div></dl></header>}
      {jenis === 'qualifying' ? <Kuali s={s} b={b} /> : jenis === 'practice' ? <Latihan s={s} b={b} /> : <Balap s={s} b={b} i={i} />}
      <div className="kartu-lajur"><Jelas i="mini" /><MiniSektor b={b} /></div>
      {jenis !== 'practice' && <div className="kartu-lajur"><Jelas i="stint" /><Stint s={s} b={b} /></div>}
      {ringkas && <TandaiFavorit kode={b.kode} />}
      {ringkas && <dl><div><dt>Terakhir</dt><dd>{lapTeks(b.lapTerakhir.waktu) || 'belum'}</dd></div><div><dt>Terbaik</dt><dd>{lapTeks(b.lapTerbaik) || 'belum'}</dd></div></dl>}
    </section>
  );
}
function TandaiFavorit({ kode }: { kode: string }) { const { ada, tukar } = useFavorit(), f = ada.has(kode); return <button className="kartu-favorit jelas" aria-pressed={f} onClick={() => tukar(kode)}>{f ? 'Favorit, lepas' : 'Jadikan favorit'}</button>; }
function Balap({ s, b, i }: { s: Siaran; b: Baris; i: number }) {
  const rugi = pitLoss(s.sesi), k = rugi && b.status === 'lintasan' ? keluarPit(s.sesi, b.nomor, rugi.detik) : null, di = (m: string) => s.baris.find((x) => x.nomor === m)?.kode ?? m, f = prediksi(s.sesi, s.baris, ...lapKini(s.sesi))?.find((x) => x.mobil === b.nomor);
  if (suasana(s.sesi).kunci === 'selesai') return <p>{b.status === 'tersingkir' ? 'Tidak finis.' : <>Finis di <b>P{b.posisi}</b>{b.gap.jenis === 'pemimpin' ? ', menang' : <>, <b>{tulisGap(b.gap)}</b> di belakang pemenang</>}.</>}</p>;
  return <>
    <p className="kartu-jarak"><span>{kalimatJarak(s, s.baris[i - 1], b, 'depan') ?? (i === 0 ? 'Memimpin' : STATUS[b.status])}</span><span>{kalimatJarak(s, b, s.baris[i + 1], 'belakang')}</span></p>
    <p className="kartu-pit">{k ? <><Jelas i="box"><b>Box sekarang: P{k.posisi}</b></Jelas>{k.depan ? `, ${k.depan.jarak.toFixed(1)} di belakang ${di(k.depan.mobil)}` : ''}{k.belakang ? `, ${k.belakang.jarak.toFixed(1)} di depan ${di(k.belakang.mobil)}` : ''}. <span className="redup">Satu stop {rugi!.detik.toFixed(1)} detik, dari {rugi!.contoh} contoh.</span></> : <span className="redup">Posisi keluar pit belum bisa dihitung.</span>}</p>
    {f && b.status !== 'tersingkir' && <p><Jelas i="akhir">Perkiraan finis</Jelas>: antara <b>P{f.antara[0]}</b> dan <b>P{f.antara[1]}</b>.</p>}
  </>;
}
function Kuali({ s, b }: { s: Siaran; b: Baris }) {
  const e = eliminasi(s.sesi), m = e?.mobil.find((x) => x.nomor === b.nomor), f = lapBerjalan(s.sesi, b.nomor);
  return <>
    <p>{b.status === 'gugur' ? 'Gugur, tidak ikut bagian ini.' : !m || m.waktu === null ? 'Belum punya waktu di bagian ini.' : e!.batas === null ? <><b>{lapTeks(m.waktu)}</b> di bagian penentuan pole.</> : m.selisih === null ? <><b>{lapTeks(m.waktu)}</b>, belum ada pembanding di garis batas.</> : m.terancam ? <><b>Terancam.</b> Butuh {Math.abs(m.selisih).toFixed(3)} lebih cepat untuk lolos.</> : <><b>Aman untuk sekarang</b>, {Math.abs(m.selisih).toFixed(3)} di atas garis batas.</>}</p>
    <p>{f ? <><b>Sedang flying lap.</b> {f.selisih === null ? `Sektor ${f.selesai} selesai.` : `Sesudah sektor ${f.selesai}: ${Math.abs(f.selisih).toFixed(3)} ${f.selisih < 0 ? 'lebih cepat' : 'lebih lambat'} daripada lap terbaiknya.`}{f.posisi && f.perkiraan !== null ? <> Perkiraan {lapTeks(f.perkiraan).slice(0, -2)}, antara P{f.posisi[0]} dan P{f.posisi[1]}.</> : null}</> : <span className="redup">{STATUS[b.status] ? `${STATUS[b.status]}.` : 'Tidak sedang flying lap.'}</span>}</p>
  </>;
}
function Latihan({ s, b }: { s: Siaran; b: Baris }) {
  const k = Object.entries(terbaikPerKompon(s.sesi, b.nomor)).sort((a, z) => a[1].waktu - z[1].waktu), id = lapIdeal(s.sesi, b.nomor), run = longRun(s.sesi, b.nomor);
  return <>
    <ul className="kartu-kompon">{k.length ? k.map(([n, x]) => <li key={n}><Ban kompon={n} /><b>{lapTeks(x.waktu)}</b><span className="redup">lap {x.lap}</span></li>) : <li className="redup">Belum ada lap bertimer.</li>}</ul>
    {id && b.lapTerbaik !== null && <p><Jelas i="ideal" /> <b>{lapTeks(id.waktu)}</b>, {b.lapTerbaik - id.waktu < 0.0005 ? 'sama dengan lap terbaiknya: ketiga sektor terbaiknya terjadi di lap itu.' : `${(b.lapTerbaik - id.waktu).toFixed(3)} lebih cepat daripada lap terbaiknya.`}</p>}
    <p><Jelas i="longrun" /> {run.length ? run.map((r) => <span key={r.dariLap} className="kartu-run"><Ban kompon={r.kompon} /> <b>{lapTeks(r.pace)}</b> selama {r.jumlah} lap, {Math.abs(r.penurunan).toFixed(2)} {r.penurunan < 0 ? 'lebih cepat' : 'lebih lambat'} tiap lap</span>) : <span className="redup">belum ada yang cukup panjang.</span>}</p>
  </>;
}
