/** Pintu ke semua yang memakai three.js. Dimuat sesudah angka pertama tampil, jadi klasemen tidak pernah menunggu 3D. */
import { lazy, Suspense, type ComponentProps } from 'react';
import { sesudahTampil } from '../data/web.ts';
import type { MaketDiam as MD } from '../luar/MaketDiam.tsx';
import type { MaketCerita as MC } from '../luar/MaketCerita.tsx';
import type { Mobil3DDiam as M3 } from '../panel/Mobil.tsx';
import { Peta2D } from './Peta2D.tsx';

const IsiPanel = lazy(() => sesudahTampil().then(() => import('../susunan/PanelMaket.tsx')).then((m) => ({ default: m.PanelMaket }))), IsiDiam = lazy(() => sesudahTampil().then(() => import('../luar/MaketDiam.tsx')).then((m) => ({ default: m.MaketDiam })));
const IsiCerita = lazy(() => sesudahTampil().then(() => import('../luar/MaketCerita.tsx')).then((m) => ({ default: m.MaketCerita }))), IsiMobil = lazy(() => sesudahTampil().then(() => import('../panel/Mobil.tsx')).then((m) => ({ default: m.Mobil3DDiam }))), IsiPanelMobil = lazy(() => sesudahTampil().then(() => import('../panel/Mobil.tsx')).then((m) => ({ default: m.PanelMobil })));
const TEPI = { atas: 26, kanan: 26, bawah: 40, kiri: 26 };
/** Selama 3D belum tiba, peta dua dimensi sudah memperlihatkan letak mobil. */
export const PanelMaket = () => <Suspense fallback={<section className="maket" aria-label="Lintasan"><Peta2D tepi={TEPI} nama tikungan={false} /></section>}><IsiPanel /></Suspense>;
export const MaketDiam = (p: ComponentProps<typeof MD>) => <Suspense fallback={null}><IsiDiam {...p} /></Suspense>;
export const MaketCerita = (p: ComponentProps<typeof MC>) => <Suspense fallback={null}><IsiCerita {...p} /></Suspense>;
export const Mobil3DDiam = (p: ComponentProps<typeof M3>) => <Suspense fallback={null}><IsiMobil {...p} /></Suspense>;
export const PanelMobil = () => <Suspense fallback={null}><IsiPanelMobil /></Suspense>;
