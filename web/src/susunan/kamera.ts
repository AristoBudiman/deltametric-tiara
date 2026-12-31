import { createContext } from 'react';
import type { Pandangan } from '../maket/Kamera.tsx';
export interface Kamera { pandangan: Pandangan; setP: (p: Pandangan) => void; penuh: boolean; setPenuh: (x: boolean) => void }
export const IsiKamera = createContext<Kamera>(null as unknown as Kamera);
