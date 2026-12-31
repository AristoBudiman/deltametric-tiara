/** Olah data/amatan-tikungan.json menjadi `tikungan` di aset/sirkuit/, beserta kerapatan contohnya. Pakai: node alat/data/tikungan.ts [--tulis] */
import { readFileSync, writeFileSync } from 'node:fs';
import { Lintasan, selisihLingkar, type BerkasSirkuit } from '../../inti/lintasan.ts';
import { tikungan } from '../../inti/tikungan.ts';
import { median } from '../../inti/waktu.ts';

const A = JSON.parse(readFileSync('data/amatan-tikungan.json', 'utf8')) as Record<string, { no: number; s: number; jarak: number }[]>, sebar: number[] = []; let n = 0;
for (const [k, a] of Object.entries(A)) {
  const f = `aset/sirkuit/${k}.json`, b = JSON.parse(readFileSync(f, 'utf8')) as BerkasSirkuit, l = new Lintasan(b), h = tikungan(l, a); n += h.length;
  for (const t of h) { const s = a.filter((x) => x.no === t.no && x.jarak < 45).map((x) => x.s), m = median(s.map((x) => selisihLingkar(x, s[0]!, l.panjang)))!; if (s.length > 1) for (const x of s) sebar.push(Math.abs(selisihLingkar(x, s[0]!, l.panjang) - m)); }
  console.log(`${b.nama}: ${h.map((x) => `${x.no}@${x.s}`).join(' ')}`); if (process.argv.includes('--tulis')) { if (h.length) b.tikungan = h; else delete b.tikungan; writeFileSync(f, `${JSON.stringify(b)}\n`); }
}
sebar.sort((a, b) => a - b); console.log(`${n} tikungan di ${Object.keys(A).length} sirkuit. Contoh tikungan yang sama tersebar median ${sebar[sebar.length >> 1]} m, p95 ${sebar[Math.floor(sebar.length * 0.95)]} m`);
