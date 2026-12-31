/** Pemberitahuan di layar, dengan suara dan notifikasi sistem bila diminta. Mengikuti jam layar, jadi ikut tertunda bersama siaran TV. */
import { NAMA } from '../bersama/Merek.tsx';
import { useEffect, useRef, useState } from 'react';
import { Pemberi, type Pemberitahuan as Isi, type Pilihan } from '../../../inti/pemberitahuan.ts';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { bunyikan, bunyiTertahan, siapkanBunyi } from '../data/bunyi.ts';
import { useFavorit } from '../data/favorit.ts';
import { useSetelan } from '../data/setelan.ts';

/** Notifikasi sistem butuh alamat yang aman. HP membuka alamat Wi-Fi biasa, jadi di sana hanya layar dan suara. */
export const BISA_SISTEM = 'Notification' in window && isSecureContext;
const LAMA = 7000;
export function Pemberitahuan() {
  const s = useSiaran(), { ubah } = usePilihan(), { ada } = useFavorit(), [pilihan] = useSetelan<Pilihan[]>('beri', []), [suara] = useSetelan('beri-suara', false), [sistem] = useSetelan('beri-sistem', false), [isi, set] = useState<(Isi & { id: number })[]>([]), id = useRef(0), kini = useRef({ pilihan, ada, suara, sistem }); kini.current = { pilihan, ada, suara, sistem };
  useEffect(() => {
    const b = new Pemberi(), jam = new Set<number>();
    const lepas = s.dengarKejadian((k) => {
      const q = kini.current; if (!q.pilihan.length || (!s.live && s.pemutar.kecepatan > 5)) return; // replay yang dipercepat akan terlalu ramai
      const h = b.olah(k, s.sesi, new Set(q.pilihan), q.ada); if (!h.length) return;
      const baru = h.map((x) => ({ ...x, id: ++id.current })); set((x) => [...x, ...baru].slice(-3)); const w = window.setTimeout(() => { jam.delete(w); set((x) => x.filter((y) => !baru.some((z) => z.id === y.id))); }, LAMA); jam.add(w);
      if (q.suara) bunyikan(h[0]!.nada); if (q.sistem && BISA_SISTEM && Notification.permission === 'granted' && document.hidden) for (const x of h) new Notification(NAMA, { body: x.teks, tag: x.nada, silent: q.suara });
    });
    return () => { lepas(); for (const w of jam) clearTimeout(w); };
  }, [s]);
  const [tahan, setTahan] = useState(false);
  useEffect(() => { if (!suara || !pilihan.length || !bunyiTertahan()) { setTahan(false); return; } setTahan(true); const f = () => { siapkanBunyi(); setTahan(false); }; addEventListener('pointerdown', f, { once: true }); addEventListener('keydown', f, { once: true }); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); }; }, [suara, pilihan.length]);
  return <div className="beri" role="status" aria-live="polite">{tahan && <p className="beri-satu">Sentuh layar sekali supaya suaranya menyala.</p>}{isi.map((x) => x.mobil ? <button key={x.id} className="beri-satu" data-nada={x.nada} onClick={() => ubah(x.mobil!)}>{x.teks}</button> : <p key={x.id} className="beri-satu" data-nada={x.nada}>{x.teks}</p>)}</div>;
}
