/** Halaman web di dalam aplikasinya: yang pertama memakai data yang sudah tertulis di HTML, yang berikutnya mengambil berkas kecilnya. */
import { useEffect, useState } from 'react';
import { berkasHalaman, type Halaman } from '../../../inti/halaman.ts';
import { useSetelan } from '../data/setelan.ts';
import { alamat } from '../data/web.ts';
import { halamanAwal } from './awal.ts';
import { IsiHalaman } from './Isi.tsx';

const simpan = new Map<string, Halaman>();
const siap = (j: string) => simpan.get(j) ?? (halamanAwal()?.jalur === j ? halamanAwal() : null);

/** `hasil`: isinya membocorkan hasil balapan. */
export function HalamanWeb({ jalur, hasil = false }: { jalur: string; hasil?: boolean }) {
  const [h, set] = useState<Halaman | null>(() => siap(jalur)), [galat, setGalat] = useState(false), [rahasia] = useSetelan('tanpaSpoiler', false), [buka, setBuka] = useState(false);
  useEffect(() => {
    let hidup = true; const ada = siap(jalur); setGalat(false); if (ada) { set(ada); document.title = ada.judul; return; }
    fetch(alamat(berkasHalaman(jalur))).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Halaman>; }).then((x) => { simpan.set(jalur, x); if (hidup) { set(x); document.title = x.judul; } }, () => { if (hidup) setGalat(true); });
    return () => { hidup = false; };
  }, [jalur]);
  if (hasil && rahasia && !buka) return <div className="luar-pesan"><h1>Hasil disembunyikan</h1><p>Mode tanpa spoiler sedang menyala.</p><p className="luar-tombol"><button className="tombol" onClick={() => setBuka(true)}>Tampilkan hasil</button></p></div>;
  if (galat) return <div className="luar-pesan"><h1>Halaman ini belum bisa dibuka</h1><p>Periksa sambungan internetmu, atau kembali ke <a href="/">halaman depan</a>.</p></div>;
  return h?.jalur === jalur ? <IsiHalaman h={h} /> : <p className="luar-pesan" role="status">Membuka halaman…</p>;
}
