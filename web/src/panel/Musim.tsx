/** Klasemen musim yang berjalan bersama balapan, dan balapan terakhir sebelum sesi ini. */
import { useState } from 'react';
import { tim } from '../../../inti/tim.ts';
import { Kode } from '../bersama/Kode.tsx';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { useProyeksi } from '../data/musim.ts';

const PILIHAN = [['pembalap', 'Pembalap'], ['tim', 'Konstruktor'], ['terakhir', 'Race terakhir']] as const;
export function Musim({ banyak = 8 }: { banyak?: number }) {
  const s = useSiaran(), p = useProyeksi(s), { pilih, ubah } = usePilihan(), [isi, setIsi] = useState<(typeof PILIHAN)[number][0]>('pembalap');
  const warna = (t: string) => s.baris.find((b) => tim(b.tim).kunci === t)?.warna ?? null, kode = s.baris.find((b) => b.nomor === pilih)?.kode, milik = isi === 'tim' ? tim(s.baris.find((b) => b.nomor === pilih)?.tim ?? '').kunci : kode;
  const semua = p ? (isi === 'tim' ? p.klasemen.tim : p.klasemen.pembalap) : [], maks = Math.max(1, ...semua.map((x) => x.total)), g = p?.gelar;
  // Pembalap terpilih selalu ikut terlihat walau berada di luar papan atas.
  const j = semua.findIndex((x) => x.kunci === milik), tampil = j >= banyak ? [...semua.slice(0, banyak - 1), semua[j]!] : semua.slice(0, banyak);
  return (
    <section className="musim" aria-label="Klasemen musim">
      <div className="pilah" role="group" aria-label="Isi panel musim">{PILIHAN.map(([k, n]) => <button key={k} aria-pressed={isi === k} onClick={() => setIsi(k)}>{n}</button>)}</div>
      {!p ? <p className="redup">Poin sebelum sesi ini belum tersimpan, jadi klasemen tidak bisa dihitung.</p> : isi === 'terakhir' ? (p.terakhir ? <>
        <h2>{p.terakhir.nama}</h2>
        <ol className="terakhir">{p.terakhir.hasil.slice(0, banyak).map((h) => <li key={h.kode}><span className="n">{h.posisi}</span><TandaTim nama={h.tim} warna={warna(tim(h.tim).kunci)} /><span>{h.nama}</span><span className="n">{h.poin ? `+${h.poin}` : ''}</span></li>)}</ol>
      </> : <p className="redup">Belum ada balapan musim ini.</p>) : <>
        <ol className="musim-daftar">{tampil.map((x) => (
          <li key={x.kunci} style={{ order: x.posisi }}><button aria-pressed={x.kunci === milik} disabled={isi === 'tim'} onClick={() => { const b = s.baris.find((y) => y.kode === x.kunci); if (b) ubah(b.nomor); }}>
            <span className="n">{x.posisi}</span><TandaTim nama={x.tim} warna={warna(x.tim)} />{isi === 'pembalap' && <Kode k={x.kunci} />}
            <span className="musim-batang"><i style={{ width: `${(x.sebelum / maks) * 100}%` }} /><i data-tambah style={{ width: `${(x.tambah / maks) * 100}%` }} /></span>
            <span className="n redup">{x.tambah ? `+${x.tambah}` : ''}</span><b className="n">{x.total}</b>
            <span className="musim-pindah">{x.posisi === x.posisiSebelum ? '' : <><svg width="8" height="7" viewBox="0 0 8 7" aria-hidden><path d={x.posisi < x.posisiSebelum ? 'M4 0 8 7H0Z' : 'M4 7 0 0H8Z'} fill="currentColor" /></svg><span className="sr">{x.posisi < x.posisiSebelum ? 'naik' : 'turun'}</span>{Math.abs(x.posisi - x.posisiSebelum)}</>}</span>
          </button></li>))}</ol>
        <p className="redup musim-catatan">{p.resmi ? 'Hasil resmi.' : p.berjalan ? 'Proyeksi bila finis seperti sekarang.' : 'Sebelum sesi ini.'} {isi === 'pembalap' && g?.terkunci ? `${g.terkunci} mengunci gelar.` : isi === 'pembalap' && g?.kunciDi ? `${g.kunciDi.kode} mengunci gelar bila finis P${g.kunciDi.posisi} atau lebih baik.` : ''}</p>
      </>}
    </section>
  );
}
