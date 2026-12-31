/** Maket tanpa mobil, untuk kalender. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Lintasan } from '../../../inti/lintasan.ts';
import { HP, IsiSiaran, useLayar } from '../bersama/pakai.ts';
import type { Siaran } from '../data/siaran.ts';
import { ruang, type Ruang } from '../maket/bentuk3d.ts';
import type { Pandangan, Tepi } from '../maket/Kamera.tsx';
import { Maket } from '../maket/Maket.tsx';
import { Sesi } from '../../../inti/sesi.ts';

export function MaketDiam({ l }: { l: Lintasan }) {
  const hp = useLayar(HP), r = useMemo(() => ruang(l, false, 3000), [l]), lalu = useRef(r), [dari, setDari] = useState<Ruang | null>(null), [p, setP] = useState<Pandangan>({ jenis: 'seluruh' }), tepi: Tepi = useMemo(() => (hp ? { atas: 14, kanan: 10, bawah: 14, kiri: 10 } : { atas: 40, kanan: 30, bawah: 50, kiri: 30 }), [hp]);
  const kosong = useMemo(() => ({ baris: [], letak: new Map(), lintasan: l, sesi: new Sesi(), versi: 0, langganan: () => () => {} }) as unknown as Siaran, [l]);
  // Sirkuit lama ditahan sampai yang baru selesai tumbuh darinya. Bila gerak dikurangi, langsung berganti.
  const asal = lalu.current !== r && !matchMedia('(prefers-reduced-motion: reduce)').matches ? lalu.current : dari;
  useEffect(() => { if (lalu.current === r) return; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setDari(lalu.current); lalu.current = r; setP({ jenis: 'seluruh' }); }, [r]);
  return <IsiSiaran value={kosong}><Maket r={r} dari={asal} sesudahMorf={() => setDari(null)} tepi={tepi} pandangan={p} ubahPandangan={setP} su="hijau" />{r.besarTegak !== 1 && <p className="maket-catatan" data-larang>Tinggi dibesarkan {r.besarTegak} kali.</p>}</IsiSiaran>;
}
