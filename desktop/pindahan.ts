/**
 * Memindahkan data penonton dari folder nama lama (misalnya %APPDATA%\Sektor) ke folder nama baru, sekali saja.
 * Tiap berkas dipindah dengan satu penggantian nama, atau disalin penuh ke berkas sementara lebih dulu. Karena itu gagal di tengah
 * tidak pernah merusak apa pun: yang belum pindah masih utuh di tempat lama dan dicoba lagi saat aplikasi dibuka berikutnya.
 */
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Yang bermakna bagi penonton. Selebihnya di folder itu simpanan peramban, yang dibuat ulang sendiri. */
export const ISI = ['setelan.json', 'jendela.json', 'logo-tim', 'rekaman', 'jejak', 'unduhan'];
const SELESAI = 'pindahan.json';
export interface Alat { ganti: (a: string, b: string) => void; salin: (a: string, b: string) => void }
const ASLI: Alat = { ganti: renameSync, salin: copyFileSync };
const ukuran = (f: string) => lstatSync(f).size;

function pindahBerkas(a: string, b: string, alat: Alat): void {
  try { alat.ganti(a, b); return; } catch { /* beda drive atau sedang dibaca program lain */ }
  const s = `${b}.pindah`; alat.salin(a, s); if (ukuran(s) !== ukuran(a)) throw new Error(`Salinan ${a} tidak utuh`); renameSync(s, b); rmSync(a);
}
function pindah(a: string, b: string, alat: Alat, gagal: string[]): void {
  try {
    if (lstatSync(a).isDirectory()) {
      if (!existsSync(b)) { try { alat.ganti(a, b); return; } catch { /* satu per satu */ } }
      mkdirSync(b, { recursive: true }); for (const x of readdirSync(a)) pindah(join(a, x), join(b, x), alat, gagal); if (!readdirSync(a).length) rmdirSync(a); return;
    }
    // Nama yang sudah ada di tempat baru tidak pernah ditimpa. Pengaturan digabung; yang lain dibiarkan di tempat lama.
    if (!existsSync(b)) pindahBerkas(a, b, alat);
    else if (b.endsWith('setelan.json')) { const g = { ...JSON.parse(readFileSync(a, 'utf8')), ...JSON.parse(readFileSync(b, 'utf8')) }; writeFileSync(`${b}.pindah`, JSON.stringify(g)); renameSync(`${b}.pindah`, b); rmSync(a); }
  } catch (e) { gagal.push(`${a}: ${e instanceof Error ? e.message : e}`); }
}
/** Mengembalikan yang gagal; kosong berarti selesai atau memang tidak ada yang perlu dipindahkan. */
export function pindahkan(lama: string[], baru: string, alat: Alat = ASLI): string[] {
  if (existsSync(join(baru, SELESAI))) return [];
  const gagal: string[] = [], dari = lama.filter((x) => x !== baru && existsSync(x)); if (!dari.length) return [];
  mkdirSync(baru, { recursive: true });
  for (const l of dari) for (const n of ISI) if (existsSync(join(l, n))) pindah(join(l, n), join(baru, n), alat, gagal);
  if (!gagal.length) writeFileSync(join(baru, SELESAI), JSON.stringify({ dari, saat: new Date().toISOString() }));
  return gagal;
}
