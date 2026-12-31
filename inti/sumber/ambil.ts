/** Cara mengambil JSON. Server memakai simpanan di disk; Android kelak memakai miliknya sendiri. */
export interface Hasil<T> { isi: T; /** Dari simpanan lama karena sumber tidak terjangkau. */ basi: boolean; diambil: number }
export interface Opsi { /** Berapa lama simpanan dianggap segar, milidetik. `Infinity` untuk data yang tidak berubah lagi. */ segar: number }
export type Ambil = <T>(url: string, opsi: Opsi) => Promise<Hasil<T>>;

export const MENIT = 60_000, JAM = 60 * MENIT, HARI = 24 * JAM;
