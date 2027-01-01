/** Halaman yang datanya tertulis di HTML yang pertama dibuka. */
import type { Halaman } from '../../../inti/halaman.ts';
let awal: Halaman | null | undefined;
export const halamanAwal = (): Halaman | null => { if (awal === undefined) try { awal = JSON.parse(document.getElementById('halaman')?.textContent || 'null') as Halaman | null; } catch { awal = null; } return awal!; };
