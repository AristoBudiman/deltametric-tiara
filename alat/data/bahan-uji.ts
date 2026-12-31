/** Unduh bahan uji dari OpenF1 ke uji/bahan/. Pakai: node alat/data/bahan-uji.ts <nama>=<session_key> ... */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { OpenF1 } from '../../inti/sumber/openf1.ts';
import { pengunduh } from '../../server/unduh.ts';

const api = new OpenF1(pengunduh('data/unduhan'));
mkdirSync('uji/bahan', { recursive: true });
for (const a of process.argv.slice(2)) {
  const [nama, kunci] = a.split('=');
  const sesi = await api.sesi(Number(kunci));
  if (!sesi) { console.error(`${a}: sesi tidak ada`); process.exitCode = 1; continue; }
  const b = await api.bahan(sesi);
  const z = gzipSync(JSON.stringify(b), { level: 9 });
  writeFileSync(`uji/bahan/${nama}.json.gz`, z);
  console.log(nama, sesi.location, sesi.session_name, `${(z.length / 1024).toFixed(0)} KB`,
    Object.entries(b).map(([k, v]) => `${k}:${Array.isArray(v) ? v.length : v ? 1 : 0}`).join(' '));
}
