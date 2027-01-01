import { createReadStream, existsSync, readdirSync, readFileSync } from 'node:fs';
import { createGunzip, gunzipSync, gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { keBaris } from '../inti/pesan.ts';
import { OpenF1 } from '../inti/sumber/openf1.ts';
import { Arsip, prakiraanSirkuit } from '../server/arsip.ts';
import { pengunduh } from '../server/unduh.ts';
import { pesanDariOpenF1 } from '../inti/sumber/openf1-ke-pesan.ts';

const akar = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));

/** Rekaman São Paulo hanya untuk pengembangan: disajikan server dev, tidak pernah ikut hasil build. */
const rekamanUji: Plugin = {
  name: 'rekaman-uji', apply: 'serve',
  configureServer(s) {
    s.middlewares.use('/uji/rekaman', (_, r) => {
      const f = akar('uji/rekaman/sao-paulo-2026-race.jsonl.gz'); r.setHeader('Content-Type', 'application/gzip');
      if (existsSync(f)) { createReadStream(f).pipe(r); return; }
      // Rekamannya tidak disebarkan. Tanpa berkas itu, balapan yang sama dari OpenF1.
      r.end(gzipSync(pesanDariOpenF1(JSON.parse(gunzipSync(readFileSync(akar('uji/bahan/race-sao-paulo.json.gz'))).toString('utf8')), JSON.parse(readFileSync(akar('aset/sirkuit/14.json'), 'utf8'))).map(keBaris).join('\n')));
    });
    // Practice, Qualifying, dan Sprint dari bahan uji, diubah menjadi pesan yang sama dengan live.
    s.middlewares.use('/uji/sesi', (q, r) => {
      const f = akar(`uji/bahan/${/^\/([a-z-]+)/.exec(q.url!)?.[1] ?? ''}.json.gz`);
      if (!existsSync(f)) { r.statusCode = 404; r.end(); return; }
      const b = JSON.parse(gunzipSync(readFileSync(f)).toString('utf8')), k = akar(`aset/sirkuit/${b.sesi.circuit_key}.json`);
      r.setHeader('Content-Type', 'application/x-ndjson'); r.end(pesanDariOpenF1(b, existsSync(k) ? JSON.parse(readFileSync(k, 'utf8')) : null).map(keBaris).join('\n'));
    });
    s.middlewares.use('/api/musim', (q, r) => {
      const f = akar(`uji/bahan/musim-${Number(q.url!.slice(1))}.json.gz`);
      if (!existsSync(f)) { r.statusCode = 404; r.end(); return; }
      r.setHeader('Content-Type', 'application/json'); createReadStream(f).pipe(createGunzip()).pipe(r);
    });
    // Arsip yang sama dengan server aplikasi, dengan simpanan di data/unduhan.
    const arsip = new Arsip(new OpenF1(pengunduh(akar('data/unduhan'))), akar('aset/sirkuit'), akar('data/jejak'));
    s.middlewares.use('/api/jadwal', (q, r) => { arsip.jadwal(Number(q.url!.slice(1))).then((j) => { r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(j)); }, () => { r.statusCode = 503; r.end(); }); });
    s.middlewares.use('/api/replay', (q, r) => { arsip.pesan(Number(q.url!.slice(1))).then((b) => { if (!b) r.statusCode = 404; r.end(b?.join('\n')); }, () => { r.statusCode = 503; r.end(); }); });
    s.middlewares.use('/api/jejak', (q, r) => { const [, k, j] = q.url!.split('/'); arsip.jejak(Number(k), j === 'gps' ? 'gps' : 'telemetri').then((b) => { if (!b) r.statusCode = 404; r.end(b); }, () => { r.statusCode = 503; r.end(); }); });
    const ramal = prakiraanSirkuit(pengunduh(akar('data/unduhan')), akar('aset/sirkuit'));
    s.middlewares.use('/api/prakiraan', (q, r) => { ramal(Number(q.url!.slice(1))).then((x) => { if (!x) r.statusCode = 404; r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(x)); }, () => { r.statusCode = 503; r.end(); }); });
    // Logo milik pemakai, hanya bila ia menaruhnya. Selain itu daftar kosong dan tanda tim buatan sendiri yang dipakai.
    s.middlewares.use('/api/logo-tim', (_, r) => {
      const d = akar('aset/logo-tim'), f = existsSync(d) ? readdirSync(d).filter((x) => /^[a-z-]+\.(svg|png)$/.test(x)) : [];
      r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(Object.fromEntries(f.map((x) => [x.replace(/\.\w+$/, ''), `/logo-tim/${x}`]))));
    });
  },
};

/** Nama dari aplikasi.json ke judul halaman. */
const nama: Plugin = { name: 'nama', transformIndexHtml: (h) => h.replaceAll('%NAMA%', JSON.parse(readFileSync(akar('aplikasi.json'), 'utf8')).nama) };

/** Hanya alamat https yang diterima; yang kosong tidak menampilkan apa pun. */
const tautanDukungan = () => { const x = String(JSON.parse(readFileSync(akar('aplikasi.json'), 'utf8')).dukung ?? ''); return x.startsWith('https://') ? x : ''; };
/** Versi web dibangun dengan `node alat/web/bangun.ts`, yang juga membuat data statisnya. */
const WEB = process.env.SEKTOR_WEB === '1';
const halamanWeb: Plugin = { name: 'halaman-web', transformIndexHtml: () => [
  { tag: 'meta', attrs: { name: 'description', content: 'Live timing F1 dengan klasemen, strategi, dan lintasan 3D. Proyek penggemar yang tidak resmi.' }, injectTo: 'head' as const },
  { tag: 'link', attrs: { rel: 'manifest', href: './aplikasi.webmanifest' }, injectTo: 'head' as const },
  ...(process.env.SEKTOR_RELAY ? [{ tag: 'link', attrs: { rel: 'preconnect', href: process.env.SEKTOR_RELAY }, injectTo: 'head-prepend' as const }] : []),
  // Diisi alat/web/bangun.ts: sesi beberapa hari ke depan, supaya live tidak menunggu kalender.
  { tag: 'script', attrs: { type: 'application/json', id: 'sesi' }, children: '[]', injectTo: 'body-prepend' as const },
] };

export default defineConfig({
  define: {
    'import.meta.env.VITE_DUKUNG': JSON.stringify(process.env.SEKTOR_TANPA_DUKUNGAN === '1' ? '' : tautanDukungan()),
    'import.meta.env.VITE_WEB': JSON.stringify(WEB ? '1' : ''), 'import.meta.env.VITE_RELAY': JSON.stringify(process.env.SEKTOR_RELAY ?? ''),
  },
  base: './', root: akar('web'), publicDir: akar('aset'), plugins: [react(), nama, rekamanUji, ...(WEB ? [halamanWeb] : [])],
  build: { outDir: akar(WEB ? 'dist/vercel' : 'dist/web'), emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  server: { port: 5290, strictPort: true, fs: { allow: [akar('.')] } },
});
