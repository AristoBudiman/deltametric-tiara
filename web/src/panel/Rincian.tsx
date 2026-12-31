/** Panel-panel rincian. Semuanya tabel rapat dengan cara baca yang sama: baris bisa disentuh untuk memilih pembalapnya. */
import { useMemo, useState, type ReactNode } from 'react';
import { peringkatLaju, peringkatSektor, sedangTerbang, semuaStop, stintMobil, tertahan } from '../../../inti/rincian.ts';
import { lapBersih } from '../../../inti/hitungan.ts';
import { jenisSesi } from '../../../inti/klasemen.ts';
import { TITIK_UKUR, type TitikUkur } from '../../../inti/papan.ts';
import { Ban } from '../bersama/Ban.tsx';
import { Jelas } from '../bersama/Jelas.tsx';
import { Kode } from '../bersama/Kode.tsx';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { lapTeks, STATUS } from '../bersama/tulis.ts';
import type { Siaran } from '../data/siaran.ts';
import { MiniSektor } from './Kartu.tsx';

const banyakLap = (s: Siaran) => Object.values(s.sesi.catatan).reduce((a, c) => a + c.lap.length + c.pit.length, 0), tanda = (d: number, n = 3) => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(n)}`;
function Siapa({ m }: { m: string }) { const s = useSiaran(), { pilih, ubah } = usePilihan(), b = s.baris.find((x) => x.nomor === m); return <button className="rinci-siapa" aria-pressed={m === pilih} onClick={() => ubah(m)}>{b && <TandaTim nama={b.tim} warna={b.warna} />}<Kode k={b?.kode ?? m} /></button>; }
const Kosong = ({ children }: { children: ReactNode }) => <p className="redup rinci-kosong">{children}</p>;

export function PanelSektor() {
  const s = useSiaran(), { pilih } = usePilihan(), n = banyakLap(s), S = useMemo(() => ([0, 1, 2] as const).map((i) => peringkatSektor(s.sesi, i)), [s, n]), [titik, setTitik] = useState<TitikUkur>('ST'), V = useMemo(() => peringkatLaju(s.sesi, titik), [s, n, titik]);
  if (!S[0]!.length) return <Kosong>Belum ada sektor yang tercatat.</Kosong>;
  const kolom = (h: { mobil: string; nilai: number; lap: number | null }[], f: (x: number, i: number) => string) => <ol>{h.map((x, i) => <li key={x.mobil} data-pilih={x.mobil === pilih || undefined}><span className="n">{i + 1}</span><Siapa m={x.mobil} /><span className="n" data-cepat={i ? undefined : 'semua'}>{f(x.nilai, i)}</span><span className="n redup">{x.lap === null ? '' : `lap ${x.lap}`}</span></li>)}</ol>;
  return <section className="rinci rinci-sektor" data-gulir>{S.map((h, i) => <div key={i}><h3>Sektor {i + 1}</h3>{kolom(h, (v, j) => (j ? tanda(v - h[0]!.nilai) : v.toFixed(3)))}</div>)}
    <div><h3><label>Kecepatan <select value={titik} onChange={(e) => setTitik(e.target.value as TitikUkur)}>{(Object.keys(TITIK_UKUR) as TitikUkur[]).map((k) => <option key={k} value={k}>{TITIK_UKUR[k].toLowerCase()}</option>)}</select></label></h3>{V.length ? kolom(V, (v) => String(v)) : <Kosong>Titik ini belum mengirim angka.</Kosong>}</div></section>;
}

export function PanelPit() {
  const s = useSiaran(), { pilih } = usePilihan(), n = banyakLap(s), [urut, setUrut] = useState<'baru' | 'cepat'>('baru'), H = useMemo(() => semuaStop(s.sesi), [s, n]), ban = s.baris.map((b) => b.ban).join(), isi = useMemo(() => { const h = semuaStop(s.sesi); return urut === 'baru' ? h : h.filter((x) => x.lama !== null && !x.tunggu).sort((a, b) => a.lama! - b.lama!); }, [H, urut, ban]), dalam = s.baris.filter((b) => b.status === 'pit');
  return <section className="rinci" data-gulir><div className="pilah" role="group" aria-label="Urutan"><button aria-pressed={urut === 'baru'} onClick={() => setUrut('baru')}>Terbaru</button><button aria-pressed={urut === 'cepat'} onClick={() => setUrut('cepat')}>Tersingkat</button></div>
    {dalam.length > 0 && <p className="rinci-ket">Sedang di pit lane: <b>{dalam.map((b) => b.kode).join(', ')}</b></p>}
    {isi.length ? <table><thead><tr><th>Lap</th><th>Pembalap</th><th>Ban</th><th className="n">Di pit lane</th></tr></thead><tbody>{isi.slice(0, 60).map((x) => <tr key={`${x.mobil}${x.masuk}`} data-pilih={x.mobil === pilih || undefined}><td>{x.lap}</td><td><Siapa m={x.mobil} /></td><td><span className="rinci-ban"><Ban kompon={x.dari} ukuran={18} /><span className="redup">{x.umur ?? ''}</span>{x.ke ? <><span aria-label="menjadi">→</span><Ban kompon={x.ke} ukuran={18} />{x.baru !== null && <span className="redup">{x.baru ? 'baru' : 'bekas'}</span>}</> : null}</span></td><td className="n">{x.lama === null ? 'masih di dalam' : x.tunggu ? <span className="redup">menunggu</span> : x.lama.toFixed(1)}</td></tr>)}</tbody></table> : <Kosong>Belum ada yang masuk pit.</Kosong>}
    <p className="redup rinci-ket">Detik dari garis masuk sampai keluar pit lane, bukan lama mobil diam.</p></section>;
}

export function PanelStint() {
  const s = useSiaran(), { pilih } = usePilihan(), n = banyakLap(s), S = useMemo(() => new Map(s.sesi.mobil.map((m) => [m, stintMobil(s.sesi, m)])), [s, n]), balap = jenisSesi(s.sesi) === 'race', milik = S.get(pilih) ?? [], kode = s.baris.find((b) => b.nomor === pilih)?.kode;
  return <section className="rinci" data-gulir>
    {milik.length > 1 && <><h3>Semua stint {kode}</h3><ol className="rinci-stint">{milik.map((x) => <li key={x.no}><Ban kompon={x.kompon} ukuran={18} /><span>Lap {x.dariLap} sampai {x.sampaiLap}</span><b>{x.pace === null ? 'terlalu singkat' : lapTeks(x.pace)}</b><span className="redup">{x.degradasi === null ? '' : `${tanda(x.degradasi, 2)} per lap`}</span></li>)}</ol></>}
    <table><thead><tr><th>Pos</th><th>Pembalap</th><th>Ban</th><th className="n"><Jelas i="pace">Pace</Jelas></th><th className="n"><Jelas i="degradasi">Per lap</Jelas></th>{balap && <th><Jelas i="tertahan">Tertahan</Jelas></th>}</tr></thead>
      <tbody>{s.baris.map((b, i) => { const akhir = S.get(b.nomor)?.at(-1), x = akhir && akhir.no === s.sesi.stint(b.nomor).length ? akhir : undefined, t = balap ? tertahan(s.sesi, s.baris[i - 1], b) : null; return <tr key={b.nomor} data-pilih={b.nomor === pilih || undefined}><td>{b.posisi}</td><td><Siapa m={b.nomor} /></td><td><span className="rinci-ban"><Ban kompon={b.ban} ukuran={18} />{b.umurBan ?? ''}</span></td><td className="n">{b.status === 'tersingkir' ? <span className="redup">{STATUS.tersingkir}</span> : x?.pace != null ? lapTeks(x.pace).slice(0, -1) : <span className="redup">belum</span>}</td><td className="n">{x?.degradasi != null ? tanda(x.degradasi, 2) : ''}</td>{balap && <td>{t ? <><b>{t.lap}</b> lap di belakang {t.di.kode}</> : ''}</td>}</tr>; })}</tbody></table></section>;
}

export function PanelRiwayat() {
  const s = useSiaran(), { pilih } = usePilihan(), n = banyakLap(s), b = s.baris.find((x) => x.nomor === pilih), L = useMemo(() => [...(s.sesi.catatan[pilih]?.lap ?? [])].reverse(), [s, pilih, n]), st = s.sesi.stint(pilih), sah = L.filter((l) => l.waktu !== null && !l.dihapus), cepat = Math.min(...sah.map((l) => l.waktu!)), sek = ([0, 1, 2] as const).map((i) => Math.min(...sah.map((l) => l.sektor[i] ?? Infinity)));
  if (!b) return <Kosong>Pilih pembalap di klasemen untuk melihat semua lapnya.</Kosong>; if (!L.length) return <Kosong>{b.kode} belum menyelesaikan satu lap pun.</Kosong>;
  return <section className="rinci" data-gulir><h3>{b.nama}, {L.length} lap</h3><table><thead><tr><th>Lap</th><th>Ban</th><th className="n">Waktu</th><th className="n">S1</th><th className="n">S2</th><th className="n">S3</th><th>Keterangan</th></tr></thead><tbody>{L.map((l) => { const k = l.stint === null ? null : st[l.stint]?.Compound, ket = [l.dihapus && 'dihapus', l.keluarPit && 'keluar pit', l.masukPit && 'masuk pit', l.terganggu && 'bendera'].filter(Boolean).join(', '); return <tr key={l.no} data-redup={!lapBersih(l) || undefined}><td>{l.no}{l.bagian ? <span className="redup"> Q{l.bagian}</span> : ''}</td><td>{k ? <Ban kompon={String(k)} ukuran={18} /> : ''}</td><td className="n">{l.waktu === null ? 'tanpa waktu' : <span data-cepat={l.waktu === cepat && !l.dihapus ? 'pribadi' : undefined}>{lapTeks(l.waktu)}</span>}</td>{l.sektor.map((v, i) => <td key={i} className="n">{v === null ? '' : <span data-cepat={v === sek[i] && !l.dihapus ? 'pribadi' : undefined}>{v.toFixed(3)}</span>}</td>)}<td>{ket}</td></tr>; })}</tbody></table></section>;
}

/** Qualifying dan practice: semua yang sedang lap cepat, dengan mini-sektornya ditumpuk supaya bisa dibandingkan. */
export function PanelTerbang() {
  const s = useSiaran(), { pilih, ubah } = usePilihan(); if (jenisSesi(s.sesi) === 'race') return <Kosong>Panel ini untuk practice dan qualifying. Saat balapan, lihat Klasemen atau Stint.</Kosong>;
  const T = sedangTerbang(s.sesi, s.baris); if (!T.length) return <Kosong>Belum ada yang sedang lap cepat. Mobil muncul di sini sesudah melewati sektor pertamanya.</Kosong>;
  return <section className="rinci" data-gulir><ol className="terbang">{T.map(({ b, f }) => <li key={b.nomor}><button aria-pressed={b.nomor === pilih} onClick={() => ubah(b.nomor)}><span><TandaTim nama={b.tim} warna={b.warna} /><Kode k={b.kode} /><Ban kompon={b.ban} ukuran={18} /></span><span><b>{f.selisih === null ? `Sektor ${f.selesai} selesai` : `${tanda(f.selisih)}`}</b>{f.posisi ? <span> perkiraan P{f.posisi[0]}{f.posisi[1] > f.posisi[0] ? ` sampai P${f.posisi[1]}` : ''}</span> : null}</span></button><MiniSektor b={b} /></li>)}</ol><p className="redup rinci-ket">Selisih terhadap lap terbaiknya sendiri. Posisinya perkiraan.</p></section>;
}
