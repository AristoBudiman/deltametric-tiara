/** Panel mana digambar oleh apa. Satu-satunya tempat yang menghubungkan nama panel di `inti/susunan.ts` dengan isinya. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Panel } from '../../../inti/susunan.ts';
import { Banding } from '../panel/Banding.tsx';
import { Cuaca } from '../panel/Cuaca.tsx';
import { Grafik } from '../panel/Grafik.tsx';
import { Jalan } from '../panel/Jalan.tsx';
import { Kabar } from '../panel/Kabar.tsx';
import { Kartu } from '../panel/Kartu.tsx';
import { Klasemen } from '../panel/Klasemen.tsx';
import { Lembar } from '../panel/Lembar.tsx';
import { PanelMobil } from '../panel/Mobil.tsx';
import { PanelPit, PanelRiwayat, PanelSektor, PanelStint, PanelTerbang } from '../panel/Rincian.tsx';
import { Musim } from '../panel/Musim.tsx';
import { Putaran } from '../panel/Putaran.tsx';
import { Radio } from '../panel/Radio.tsx';
import { Strategi } from '../panel/Strategi.tsx';
import { PanelMaket } from './PanelMaket.tsx';

/** Klasemen memilih kolomnya dari lebar panelnya sendiri, bukan lebar layar. */
function PanelKlasemen() {
  const w = useRef<HTMLDivElement>(null), [l, set] = useState(0); useEffect(() => { const o = new ResizeObserver(([e]) => set(e!.contentRect.width)); o.observe(w.current!); return () => o.disconnect(); }, []);
  return <div className="wadah" ref={w}>{l > 0 && <Klasemen ukuran={l >= 800 ? 'lengkap' : l >= 440 ? 'biasa' : 'sempit'} />}</div>;
}
const GULIR = (x: ReactNode) => <div className="wadah gulir" data-gulir>{x}</div>;
export const ISI: Record<Panel, () => ReactNode> = {
  klasemen: () => <PanelKlasemen />, lembar: () => <Lembar />, maket: () => <PanelMaket />, kartu: () => <Kartu />, kabar: () => <Kabar banyak={60} />, musim: () => <Musim banyak={22} />, grafik: () => <Grafik />,
  jejak: () => <Grafik hanya="jejak" />, posisi: () => <Grafik hanya="posisi" />, lap: () => <Grafik hanya="lap" />, elevasi: () => <Grafik hanya="elevasi" />, telemetri: () => <Grafik hanya="telemetri" />,
  strategi: () => GULIR(<Strategi />), putaran: () => <Putaran />, jalan: () => GULIR(<Jalan />), banding: () => <Banding />, cuaca: () => <Cuaca />, radio: () => <Radio />,
  sektor: () => <PanelSektor />, pit: () => <PanelPit />, stint: () => <PanelStint />, riwayat: () => <PanelRiwayat />, terbang: () => <PanelTerbang />, mobil: () => <PanelMobil />,
};
