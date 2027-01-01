/**
 * Mengukur versi web dengan relay lokal: HP kelas menengah (CPU diperlambat 4 kali) di jaringan 4G, memakai Chrome atau Edge tanpa jendela.
 * Pakai: node relay/uji/ukur-web.ts [--potret=<folder>]   (butuh dist/vercel yang dibangun dengan SEKTOR_RELAY=http://127.0.0.1:8787)
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium, type Page } from 'playwright-core';
import { jalankanTiruan } from './f1-tiruan.ts';

const akar = resolve(import.meta.dirname, '../..'), W = join(akar, 'dist/vercel'), ASAL = 'http://127.0.0.1:5330', F1 = 'http://127.0.0.1:5310', FOTO = process.argv.find((x) => x.startsWith('--potret='))?.slice(9), tidur = (ms: number) => new Promise((r) => setTimeout(r, ms));
const JENIS: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.gz': 'application/gzip' };
const vercel = JSON.parse(readFileSync(join(akar, 'vercel.json'), 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] }, kepala = vercel.headers[0]!.headers.map((h) => [h.key, h.value.replace('connect-src ', 'connect-src http://127.0.0.1:8787 ws://127.0.0.1:8787 ')] as const);
let adaSesi = true; const sesi = () => JSON.stringify(adaSesi ? [{ kunci: 1, pertemuan: 1, mulai: Date.now() - 600_000, akhir: Date.now() + 3_600_000, jenis: 'Race', nama: 'Race', tempat: 'Uji', negara: '', sirkuit: 14, namaSirkuit: 'Uji', batal: false }] : []), padat = new Map<string, Buffer>();
const situs = createServer((q, r) => {
  const j = new URL(q.url!, 'http://x').pathname, f = join(W, j === '/' ? 'index.html' : j); for (const [k, v] of kepala) r.setHeader(k, v);
  if (!f.startsWith(W) || !existsSync(f)) { r.statusCode = 404; r.end(); return; } r.setHeader('Content-Type', JENIS[extname(f)] ?? 'application/octet-stream'); if (j.startsWith('/assets/')) r.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  let b = readFileSync(f); if (j === '/') b = Buffer.from(b.toString().replace(/(id="sesi">)[\s\S]*?(<\/script>)/, (_, a, c) => a + sesi() + c));
  if (/\.(html|js|css|json|svg|webmanifest|glb)$/.test(f)) { r.setHeader('Content-Encoding', 'gzip'); const k = j === '/' ? null : j; b = k && padat.has(k) ? padat.get(k)! : gzipSync(b); if (k) padat.set(k, b); } r.end(b);
}); await new Promise<void>((ya) => situs.listen(5330, '127.0.0.1', ya));
const simpan = mkdtempSync(join(tmpdir(), 'relay-ukur-')), f1 = await jalankanTiruan({ port: 5310, menit: 40, laju: 1 }), R = join(akar, 'relay');
const w = spawn(process.execPath, [join(R, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--port', '8787', '--ip', '127.0.0.1', '--persist-to', simpan, '--test-scheduled', '--show-interactive-dev-session=false', '--var', 'LIVE_AKTIF:1', '--var', `ASAL:${F1},${ASAL}`, '--var', `F1_TIRUAN:${F1}`], { cwd: R, stdio: 'ignore', windowsHide: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
let gagal = 0; const cek = (n: string, ok: unknown, x: unknown = '') => { if (!ok) gagal++; console.log(`${ok ? 'ok   ' : 'GAGAL'} ${n}`, x); };
const JARING = { '4G': { latency: 85, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 }, '4G lambat': { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 } };
try {
  for (let i = 0; i < 120 && !(await fetch('http://127.0.0.1:8787').then(() => true, () => false)); i++) await tidur(250); await fetch('http://127.0.0.1:8787/__scheduled?cron=*/5+*+*+*+*'); await tidur(2500);
  const chrome = existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'chrome' : 'msedge', b = await chromium.launch({ channel: chrome, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), galat: string[] = [];
  const buka = async (jaring: keyof typeof JARING | null, hash = '', hp = true): Promise<{ p: Page; tutup(): Promise<void> }> => {
    const c = await b.newContext(hp ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 768 } }), p = await c.newPage(); p.on('pageerror', (e) => galat.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) galat.push(m.text()); });
    await p.addInitScript(() => { const x = window as any; x.ukur = {}; const f = () => { const s = x.siaran; if (s?.baris?.length >= 18 && !x.ukur.isi) x.ukur.isi = performance.now(); if (document.querySelector('canvas[data-engine]') && !x.ukur.tiga) x.ukur.tiga = performance.now(); if (s?.pemutar?.pesan?.length > 5000 && !x.ukur.riwayat) x.ukur.riwayat = performance.now(); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    if (jaring) { const d = await c.newCDPSession(p); await d.send('Network.enable'); await d.send('Network.emulateNetworkConditions', { offline: false, ...JARING[jaring] }); await d.send('Emulation.setCPUThrottlingRate', { rate: 4 }); }
    await p.goto(`${ASAL}/${hash}`, { waitUntil: 'commit' }); return { p, tutup: () => c.close() };
  };
  for (const jaring of ['4G', '4G lambat'] as const) {
    const hasil: { fcp: number; isi: number; js: number }[] = [];
    for (let i = 0; i < 3; i++) { const { p, tutup } = await buka(jaring); await p.waitForFunction(() => (window as any).ukur.isi, null, { timeout: 30_000 }); await tidur(200); hasil.push(await p.evaluate(() => ({ fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? NaN, isi: (window as any).ukur.isi, js: performance.getEntriesByType('resource').filter((r) => /\.js$/.test(r.name) && r.startTime < (window as any).ukur.isi).reduce((a, r) => a + (r as PerformanceResourceTiming).encodedBodySize, 0) }))); await tutup(); }
    const m = (k: 'fcp' | 'isi' | 'js') => [...hasil].map((h) => h[k]).sort((a, c) => a - c)[1]!, utama = jaring === '4G'; const n = (x: number) => `${(x / 1000).toFixed(2)} dtk`;
    if (utama) { cek('isi pertama di bawah 2 detik', m('fcp') < 2000, n(m('fcp'))); cek('klasemen live terisi di bawah 3 detik', m('isi') < 3000, n(m('isi'))); cek('JavaScript sebelum klasemen di bawah 250 KB', m('js') < 250 * 1024, `${(m('js') / 1024).toFixed(0)} KB`); } else console.log(`     ${jaring}: isi pertama ${n(m('fcp'))}, klasemen ${n(m('isi'))}`);
  }
  const { p, tutup } = await buka(null); await p.waitForFunction(() => (window as any).ukur.isi, null, { timeout: 20_000 }); const kunci = await p.evaluate(() => { (window as any).awal = (window as any).siaran; return true; });
  const tiga = await p.waitForFunction(() => (window as any).ukur.tiga, null, { timeout: 20_000 }).then(() => true, () => false); cek('3D menyusul sesudah klasemen', tiga, JSON.stringify(await p.evaluate(() => (window as any).ukur)));
  f1.laju = 60; await tidur(9000); f1.laju = 1; await tidur(3000); const jalan = await p.evaluate(() => { const s = (window as any).siaran; return { sama: s === (window as any).awal, pesan: s.pemutar.pesan.length, pertama: s.pemutar.pesan[0].jenis, lap: Object.values(s.sesi.catatan).reduce((a: number, c: any) => a + c.lap.length, 0), jeda: s.jedaSumber, teks: document.body.innerText.slice(0, 160) }; }); cek('mengikuti live tanpa memuat ulang layar', kunci && jalan.sama && jalan.lap > 0, JSON.stringify(jalan)); if (FOTO) await p.screenshot({ path: join(FOTO, 'web-live-hp.png') }); await tutup();
  const pc = await buka(null, '', false); await pc.p.waitForFunction(() => (window as any).ukur.isi, null, { timeout: 20_000 }); await tidur(7000); const lengkap = await pc.p.evaluate(() => { const s = (window as any).siaran; return { pesan: s.pemutar.pesan.length, lap: Object.values(s.sesi.catatan).reduce((a: number, c: any) => a + c.lap.length, 0) }; }); cek('riwayat lengkap menyusul di latar', lengkap.lap > 20 && lengkap.pesan > 1000, JSON.stringify(lengkap)); if (FOTO) await pc.p.screenshot({ path: join(FOTO, 'web-live-pc.png') }); await pc.tutup();
  adaSesi = false; const a = await buka(null, '#/atur'); await a.p.waitForSelector('.atur'); await tidur(600); const t = await a.p.innerText('.atur'); cek('bagian khusus laptop disembunyikan, atribusi lengkap', !/Tonton di HP|Logo tim|Rekaman live/.test(t) && ['OpenF1', 'Jolpica', 'Open-Meteo', 'Qvist_designs', 'tidak resmi', 'nonkomersial'].every((x) => t.includes(x))); cek('dukungan terlihat tanpa menggulir, dan tidak ada yang dijual', await a.p.locator('.tombol-dukung').evaluate((e) => { const k = e.getBoundingClientRect(); return k.top >= 0 && k.bottom <= innerHeight && k.height >= 44; }) && await a.p.locator('.pintu-dukung').isVisible() && !/\bPro\b|DecKit|PitCall/.test(t)); if (FOTO) await a.p.screenshot({ path: join(FOTO, 'web-atur.png') }); await a.tutup();
  const r = JSON.parse(readFileSync(join(W, 'data/daftar.json'), 'utf8')).replay[0], rp = await buka(null, `#/replay/${r}`, false); await rp.p.waitForFunction(() => (window as any).ukur.isi, null, { timeout: 30_000 }); const gps = await rp.p.waitForFunction(() => (window as any).siaran.gps && (window as any).siaran.telemetri, null, { timeout: 30_000 }).then(() => true, () => false); cek('putar ulang beserta GPS dan telemetri dari data statis', gps); if (FOTO) await rp.p.screenshot({ path: join(FOTO, 'web-replay.png') }); await rp.tutup();
  cek('tidak ada galat di halaman', !galat.length, [...new Set(galat)].slice(0, 5)); await b.close();
} catch (e) { gagal++; console.error(e); } finally { try { execFileSync('taskkill', ['/PID', String(w.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* sudah mati */ } f1.tutup(); situs.close(); situs.closeAllConnections(); await tidur(500); try { rmSync(simpan, { recursive: true, force: true }); } catch { /* masih dipegang */ } }
console.log(gagal ? `${gagal} gagal` : 'Semua lolos'); process.exit(gagal ? 1 : 0);
