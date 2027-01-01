/** Dipakai alat/web/halaman.ts saat membangun: satu halaman menjadi HTML, dengan kerangka yang sama seperti di aplikasinya. */
import { renderToStaticMarkup } from 'react-dom/server';
import type { Halaman } from '../../../inti/halaman.ts';
import { hitungTema, TEMA_BAWAAN, variabel } from '../../../inti/tema.ts';
import { IsiTema } from '../bersama/tema.ts';
import { Bingkai } from '../luar/Kerangka.tsx';
import { IsiHalaman, TEMPAT_HALAMAN } from './Isi.tsx';

export const cetak = (h: Halaman, kini: number): string => renderToStaticMarkup(<IsiTema value={hitungTema(TEMA_BAWAAN, false)}><Bingkai hp={null} tempat={h.jenis === 'layar' ? h.isi.tempat : TEMPAT_HALAMAN[h.jenis]} live={false} berikut={h.berikut}><IsiHalaman h={h} kini={kini} /></Bingkai></IsiTema>);
const kumpul = (malam: boolean) => Object.entries(variabel(hitungTema(TEMA_BAWAAN, malam))).map(([k, v]) => `${k}:${v}`).join(';');
/** Warna tema bawaan, supaya halamannya sudah berwarna sebelum aplikasinya jalan. */
export const warna = (): string => `:root{color-scheme:light;${kumpul(false)}}:root[data-malam=true]{color-scheme:dark;${kumpul(true)}}@media(prefers-color-scheme:dark){:root:not([data-malam]){color-scheme:dark;${kumpul(true)}}}`;
