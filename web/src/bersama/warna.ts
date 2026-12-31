/** Warna tim dari data, disesuaikan terhadap latar, dan kompon ban. */
import { campur, HITAM, kontras, terang } from '../../../inti/tema.ts';

/** Geser ke terang atau gelap sampai cukup terpisah dari latar, tanpa mengubah rona lebih dari perlu. */
export function warnaTim(warna: string | null, latar: string, minimal = 2.2): string {
  const w = warna ?? '#8a8f94', tuju = terang(latar) > 0.25 ? '#000000' : '#ffffff';
  for (let f = 0; f <= 0.8; f += 0.05) { const c = campur(w, tuju, f); if (kontras(c, latar) >= minimal) return c; }
  return campur(w, tuju, 0.8);
}
export const tulisanDi = (latar: string) => (kontras(HITAM, latar) >= kontras('#ffffff', latar) ? HITAM : '#ffffff');

/** Warna tim sebagai alas tulisan: digelapkan sedikit bila tulisan putih maupun hitam di atasnya belum jelas melewati 4,5. Tepi huruf kecil selalu lebih pudar daripada warnanya, jadi sasarannya 5,2. */
export function alasTim(warna: string | null, latar: string, minimal?: number): string {
  let w = warnaTim(warna, latar, minimal);
  for (let i = 0; i < 16 && kontras(tulisanDi(w), w) < 5.2; i++) w = campur(w, '#000000', 0.03);
  return w;
}

/** Warna tim 2026 dari OpenF1, hanya untuk layar yang datanya tidak membawa warna. Saat sesi berjalan warnanya selalu dari data. */
export const WARNA_TIM: Record<string, string> = { mclaren: '#f47600', ferrari: '#ed1131', mercedes: '#00d7b6', 'red-bull': '#4781d7', 'racing-bulls': '#6c98ff', 'aston-martin': '#229971', alpine: '#00a1e8', williams: '#1868db', haas: '#9c9fa2', audi: '#f50537', cadillac: '#909090' };

export const KOMPON: Record<string, { huruf: string; nama: string; warna: string }> = {
  SOFT: { huruf: 'S', nama: 'Soft', warna: '#e6523f' }, MEDIUM: { huruf: 'M', nama: 'Medium', warna: '#ecb92f' }, HARD: { huruf: 'H', nama: 'Hard', warna: '#eceff0' },
  INTERMEDIATE: { huruf: 'I', nama: 'Intermediate', warna: '#4fae5a' }, WET: { huruf: 'W', nama: 'Wet', warna: '#4a8fd8' },
};
