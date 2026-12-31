/** Tema yang sedang dipakai. Hitungannya di inti/tema.ts, sehingga kanvas, 3D, dan CSS memakai angka yang sama. */
import { createContext, useContext } from 'react';
import { hitungTema, TEMA_BAWAAN, type Tema } from '../../../inti/tema.ts';

export type { Tema };
export const IsiTema = createContext<Tema>(hitungTema(TEMA_BAWAAN, false));
export const useTema = () => useContext(IsiTema);
