/** Pilihan pemberitahuan dan pembalap favorit. */
import { NAMA } from '../bersama/Merek.tsx';
import { useState } from 'react';
import { PILIHAN, type Pilihan } from '../../../inti/pemberitahuan.ts';
import { bunyikan, siapkanBunyi } from '../data/bunyi.ts';
import { useFavorit } from '../data/favorit.ts';
import { useSetelan } from '../data/setelan.ts';
import { BISA_SISTEM } from '../layar/Pemberitahuan.tsx';
import { PilihFavorit } from './PilihFavorit.tsx';

export function AturBeri() {
  const [p, setP] = useSetelan<Pilihan[]>('beri', []), [suara, setSuara] = useSetelan('beri-suara', false), [sistem, setSistem] = useSetelan('beri-sistem', false), [tolak, setTolak] = useState(false), { ada } = useFavorit();
  const minta = async (x: boolean) => { if (x && Notification.permission !== 'granted') { const h = await Notification.requestPermission(); setTolak(h !== 'granted'); if (h !== 'granted') return; } setSistem(x); };
  return <><section><h2>Pembalap favorit</h2><p>Kodenya digarisbawahi di semua daftar, dan ia langsung terpilih saat sesi dibuka.</p><PilihFavorit /></section>
    <section><h2>Pemberitahuan</h2><p>Semuanya mati sampai kamu menyalakannya. Kabarnya ikut tertunda bersama siaran TV.</p>
      {(Object.keys(PILIHAN) as Pilihan[]).map((k) => <label key={k} className="pilihan"><input type="checkbox" checked={p.includes(k)} onChange={(e) => setP(e.target.checked ? [...p, k] : p.filter((y) => y !== k))} /><span><b>{PILIHAN[k][0]}</b>{PILIHAN[k][1]}{k === 'favorit' && !ada.size ? '. Pilih dulu pembalapnya di atas' : ''}</span></label>)}
      <h3>Cara memberi tahu</h3><p>Selalu tampil di layar.{!BISA_SISTEM && ' Notifikasi sistem tidak tersedia di sini karena peramban hanya mengizinkannya di alamat aman; suara tetap bisa.'}</p>
      <label className="pilihan"><input type="checkbox" checked={suara} onChange={(e) => { setSuara(e.target.checked); if (e.target.checked) { siapkanBunyi(); setTimeout(() => bunyikan('favorit'), 80); } }} /><span><b>Dengan suara</b>Nada pendek, berbeda untuk bahaya, waspada, hijau, mulai, dan favorit</span></label>
      {BISA_SISTEM && <label className="pilihan"><input type="checkbox" checked={sistem} onChange={(e) => void minta(e.target.checked)} /><span><b>Notifikasi sistem</b>Muncul saat {NAMA} sedang tertutup jendela lain</span></label>}{tolak && <p role="alert">Notifikasi ditolak. Izinkan dulu di pengaturan peramban atau Windows.</p>}
      {suara && <p className="luar-tombol">{([['bahaya', 'Safety Car'], ['waspada', 'Kuning'], ['hijau', 'Hijau'], ['mulai', 'Mulai'], ['favorit', 'Favorit']] as const).map(([n, t]) => <button key={n} className="tombol" onClick={() => { siapkanBunyi(); setTimeout(() => bunyikan(n), 40); }}>Dengar: {t}</button>)}</p>}</section></>;
}
