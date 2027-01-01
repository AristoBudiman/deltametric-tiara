/** Kepala layar: di mana, sampai mana, dan satu kalimat tentang yang paling penting sekarang. */
import { Tanda } from '../bersama/Merek.tsx';
import type { ReactNode } from 'react';
import { pertarungan, sisaWaktu } from '../../../inti/cerita.ts';
import { eliminasi } from '../../../inti/hitungan.ts';
import { jenisSesi } from '../../../inti/klasemen.ts';
import { pesanRC } from '../../../inti/pelanggaran.ts';
import type { StatusSambungan } from '../../../inti/sumber/f1.ts';
import { useSiaran } from '../bersama/pakai.ts';
import { belumMulai, cuaca, lapKini, lapTeks, namaBagian, suasana } from '../bersama/tulis.ts';
import { KOMPON } from '../bersama/warna.ts';
import { ke } from '../bersama/rute.ts';
import { WEB } from '../data/web.ts';
import { TEMPAT } from '../luar/Kerangka.tsx';
import { Tunda } from './Tunda.tsx';
import type { Siaran } from '../data/siaran.ts';

const jam = (d: number) => { const n = Math.floor(d), j = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60); return `${j ? `${j}:${String(m).padStart(2, '0')}` : m}:${String(n % 60).padStart(2, '0')}`; };
const daftarNama = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} dan ${x.at(-1)}` : x[0] ?? '');

/** Yang akan ditanyakan orang yang baru menengok ke layar. */
export function kalimatUtama(s: Siaran): string {
  const j = jenisSesi(s.sesi), su = suasana(s.sesi).kunci, B = s.baris, kode = (n: string) => B.find((b) => b.nomor === n)?.kode ?? n;
  if (!B.length) return '';
  if (belumMulai(s.sesi)) return j === 'race' ? `Menunggu start, ${B[0]!.kode} dari posisi terdepan` : 'Menunggu sesi dimulai';
  if (j === 'race') {
    if (su === 'selesai') return `${B[0]!.kode} menang, di depan ${daftarNama(B.slice(1, 3).map((b) => b.kode))}`;
    const p = pertarungan(s.sesi, B); return p ? `${p.belakang.kode} ${p.jarak < 1 ? 'menekan' : 'mengejar'} ${p.depan.kode} untuk P${p.depan.posisi}, ${p.jarak < 0.05 ? 'hampir bersisian' : `${p.jarak.toFixed(1)} detik`}` : `${B[0]!.kode} memimpin, tidak ada yang berdekatan`;
  }
  if (j === 'qualifying') {
    const e = eliminasi(s.sesi), w = e?.mobil.find((m) => m.waktu !== null); if (!e || !w) return 'Belum ada waktu di bagian ini';
    const t = e.mobil.filter((m) => m.terancam).map((m) => kode(m.nomor));
    return e.batas === null || su === 'selesai' ? `${kode(e.mobil[0]!.nomor)} ${su === 'selesai' ? 'meraih pole' : 'memegang pole sementara'}, ${lapTeks(e.mobil[0]!.waktu)}` : `${daftarNama(t)} ${su === 'jeda' ? 'tersingkir bila waktunya tidak berubah' : 'terancam gugur'}`;
  }
  const a = B[0]!; return a.lapTerbaik === null ? 'Belum ada lap bertimer' : `${a.kode} tercepat, ${lapTeks(a.lapTerbaik)}${a.ban ? ` dengan ${KOMPON[a.ban]?.nama.toLowerCase()}` : ''}`;
}

export interface Sambungan { server: boolean; f1: StatusSambungan | null }
/** Angka lama tidak boleh terlihat seperti baru. F1 mengirim tanda hidup tiap 15 detik, jadi diam lebih dari itu berarti ada yang putus. */
function basi(s: Siaran, x: Sambungan): string {
  if (!s.live) return '';
  if (!x.server) return WEB ? 'Terputus, menyambung lagi' : 'Terputus dari laptop, menyambung lagi';
  const d = Math.floor(s.diam), lama = d < 90 ? `${d} detik` : `${Math.floor(d / 60)} menit`;
  if (x.f1 && x.f1.keadaan !== 'tersambung') return `Terputus dari F1, menyambung lagi. Data ${lama} lalu`;
  return d > 20 && suasana(s.sesi).kunci !== 'selesai' ? `Data berhenti ${lama} lalu` : '';
}
export function Kepala({ malam, tukar, hp, server, f1, susunan }: { malam: boolean; tukar: () => void; hp: boolean; susunan: ReactNode } & Sambungan) {
  const s = useSiaran(), su = suasana(s.sesi), [lap, total] = lapKini(s.sesi), c = cuaca(s.sesi), i = s.sesi.topik.SessionInfo, j = jenisSesi(s.sesi), sisa = sisaWaktu(s.sesi, s.jam), bagian = j === 'qualifying' ? s.sesi.bagian : null;
  // Letak kuning menurut pesan terakhir; sektor marshal, bukan sektor waktu.
  const kuning = su.kunci === 'kuning' ? pesanRC(s.sesi).findLast((x) => /YELLOW IN TRACK SECTOR/.test(x.teks))?.sektorRC : null;
  const status = `${su.teks}${kuning ? `, sektor marshal ${kuning}` : ''}`, kalimat = kalimatUtama(s), putus = basi(s, { server, f1 });
  return (
    <header className="kepala" data-suasana={su.kunci}>
      {!hp && <Tanda ukuran={32} />}<h1>{String(i?.Meeting?.Location ?? i?.Meeting?.Name ?? 'Sesi').replace(' Grand Prix', '')}<span>{String(i?.Name ?? '')}</span></h1>
      {j === 'race' ? <p className="kepala-lap">{!hp && <span>Lap</span>}<strong className="besar">{lap}</strong><span>{hp ? `/${total}` : `dari ${total}`}</span></p>
        : <p className="kepala-lap">{bagian && <span>{namaBagian(s.sesi)}</span>}<strong className="besar">{sisa === null ? '' : jam(sisa)}</strong>{!hp && <span>tersisa</span>}</p>}
      <p className="kepala-kini"><span role="status" hidden={su.kunci === 'hijau' && hp}>{status}</span><b>{kalimat}</b></p>
      {WEB && s.live && !putus && s.jedaSumber !== null && !hp && <p className="kepala-cuaca" title="Dari kejadian di lintasan sampai F1 mengirimkan datanya">Jeda sumber F1 {s.jedaSumber.toFixed(1)} detik</p>}
      {putus && <p className="kepala-putus" role="alert">{putus}</p>}
      {c && (hp ? c.hujan && <p className="kepala-cuaca">Hujan</p> : <p className="kepala-cuaca">{c.hujan ? 'Hujan' : 'Tidak hujan'}, udara {c.udara}, aspal {c.aspal}</p>)}
      <div className="kepala-aksi"><Tunda hp={hp} />{susunan}{hp ? <><button className="tombol" popoverTarget="menu-hp">Menu</button><nav id="menu-hp" popover="auto" className="lembar menu-hp" aria-label="Tempat lain">{TEMPAT.map(([k, n]) => <a key={k} href={ke(k)}>{n}</a>)}<button onClick={tukar} aria-pressed={malam}>{malam ? 'Pakai tampilan siang' : 'Pakai tampilan malam'}</button></nav></> : <><a className="tombol" href={ke('terakhir')}>Race terakhir</a><a className="tombol" href={ke('jadwal')}>Jadwal</a><a className="tombol" href={ke('atur')}>Lainnya</a><button className="tombol" onClick={tukar} aria-pressed={malam}>Malam</button></>}</div>
    </header>
  );
}
