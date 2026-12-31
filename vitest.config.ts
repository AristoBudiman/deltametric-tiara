import { existsSync, globSync, readFileSync } from 'node:fs';
import { configDefaults, defineConfig } from 'vitest/config';

// Rekaman siaran F1 tidak disebarkan. Tanpa berkasnya, uji yang memakainya dilewati.
const POLA = '{inti,server,web,desktop}/uji/**/*.uji.ts';
const lewati = existsSync('uji/rekaman/sao-paulo-2026-race.jsonl.gz') ? [] : globSync(POLA).filter((f) => /rekaman\(\)|uji\/rekaman/.test(readFileSync(f, 'utf8'))).map((f) => f.replaceAll('\\', '/'));
if (lewati.length) console.log(`Dilewati tanpa rekaman: ${lewati.length} berkas uji.`);
export default defineConfig({ test: { include: [POLA], exclude: [...configDefaults.exclude, ...lewati], testTimeout: 20_000 } });
