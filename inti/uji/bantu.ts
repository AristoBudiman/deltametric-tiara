import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { uraiBaris, type Pesan } from '../pesan.ts';
import { Sesi, type Kejadian } from '../sesi.ts';
import type { Musim } from '../musim.ts';
import type { BahanSesi } from '../sumber/openf1.ts';

const baca = (b: string) => gunzipSync(readFileSync(new URL(`../../uji/${b}`, import.meta.url))).toString('utf8');
export const bahan = (nama: string): BahanSesi => JSON.parse(baca(`bahan/${nama}.json.gz`));
export const bahanMusim = (tahun: number): Musim => JSON.parse(baca(`bahan/musim-${tahun}.json.gz`));
export const rekaman = (): Pesan[] => baca('rekaman/sao-paulo-2026-race.jsonl.gz').split('\n').flatMap((l) => uraiBaris(l) ?? []);
export function jalankan(pesan: readonly Pesan[]): { sesi: Sesi; kejadian: Kejadian[] } {
  const sesi = new Sesi(), kejadian: Kejadian[] = [];
  for (const p of pesan) kejadian.push(...sesi.terapkan(p));
  return { sesi, kejadian };
}
