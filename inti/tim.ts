/** Mengenali tim dari nama di aliran F1, OpenF1, maupun Jolpica. Kuncinya sama dengan nama berkas logo dari pemakai. */
export interface Tim { kunci: string; nama: string; /** Tiga huruf untuk tanda tim buatan sendiri. */ singkat: string }
const DAFTAR: [RegExp, Tim][] = [
  [/racing.?bulls|alpha.?tauri|toro.?rosso|^rb\b|rb f1/, { kunci: 'racing-bulls', nama: 'Racing Bulls', singkat: 'RCB' }],
  [/red.?bull/, { kunci: 'red-bull', nama: 'Red Bull', singkat: 'RBR' }],
  [/mclaren/, { kunci: 'mclaren', nama: 'McLaren', singkat: 'MCL' }],
  [/ferrari/, { kunci: 'ferrari', nama: 'Ferrari', singkat: 'FER' }],
  [/aston/, { kunci: 'aston-martin', nama: 'Aston Martin', singkat: 'AMR' }],
  [/mercedes/, { kunci: 'mercedes', nama: 'Mercedes', singkat: 'MER' }],
  [/alpine|renault/, { kunci: 'alpine', nama: 'Alpine', singkat: 'ALP' }],
  [/williams/, { kunci: 'williams', nama: 'Williams', singkat: 'WIL' }],
  [/haas/, { kunci: 'haas', nama: 'Haas', singkat: 'HAA' }],
  [/audi/, { kunci: 'audi', nama: 'Audi', singkat: 'AUD' }],
  [/sauber|alfa/, { kunci: 'sauber', nama: 'Sauber', singkat: 'SAU' }],
  [/cadillac/, { kunci: 'cadillac', nama: 'Cadillac', singkat: 'CAD' }],
];
export function tim(nama: string): Tim {
  const n = nama.toLowerCase().replace(/_/g, ' ');
  return DAFTAR.find(([p]) => p.test(n))?.[1] ?? { kunci: n.replace(/[^a-z0-9]+/g, '-'), nama, singkat: nama.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() };
}
