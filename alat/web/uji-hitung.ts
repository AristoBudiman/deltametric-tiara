/**
 * Memeriksa penghitung kunjungan versi web dengan skrip Vercel yang asli, diambil dari alamat umumnya. Kirimannya ditampung di laptop ini dan tidak sampai ke Vercel.
 * Pakai: node alat/web/uji-hitung.ts [--potret=<folder>]   (sesudah node alat/web/bangun.ts)
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { sajikan } from './sajikan.ts';

const A = 'http://127.0.0.1:5332', W = resolve(import.meta.dirname, '../../dist/vercel'), FOTO = process.argv.find((x) => x.startsWith('--potret='))?.slice(9), tidur = (ms: number) => new Promise((r) => setTimeout(r, ms));
let gagal = 0; const cek = (n: string, ok: unknown, x: unknown = '') => { if (!ok) gagal++; console.log(`${ok ? 'ok   ' : 'GAGAL'} ${n}`, x); };
const skrip = await (await fetch('https://va.vercel-scripts.com/v1/script.js')).text(), kiriman: { ke: string; isi: any; cookie: string }[] = []; let nyala = true;
const s = await sajikan({ folder: W, port: 5332, vercel: (q, r) => {
  if (!nyala) { r.statusCode = 404; r.setHeader('Content-Type', 'text/plain'); r.end('NOT_FOUND'); return; }
  if (q.method === 'GET') { r.setHeader('Content-Type', 'text/javascript'); r.end(skrip); return; }
  let b = ''; q.on('data', (x) => { b += x; }); q.on('end', () => { kiriman.push({ ke: q.url!, isi: JSON.parse(b), cookie: q.headers.cookie ?? '' }); r.end('OK'); });
} });
const b = await chromium.launch({ channel: existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'chrome' : 'msedge', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-blink-features=AutomationControlled'] });
// Skrip Vercel tidak menghitung peramban otomatis, jadi tandanya disamarkan.
const UA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${b.version().split('.')[0]}.0.0.0 Safari/537.36`;
const galat: string[] = [], buka = async () => { const c = await b.newContext({ userAgent: UA, viewport: { width: 1366, height: 768 } }), p = await c.newPage(); p.on('pageerror', (e) => galat.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') galat.push(m.text()); }); return { c, p }; };
const jalur = () => kiriman.map((k) => new URL(k.isi.o).pathname), diam = () => tidur(4000);
/** Menunggu kiriman ke-n, lalu sebentar lagi supaya kiriman yang berlebih ikut ketahuan. */
const sampai = async (n: number) => { for (let i = 0; i < 100 && kiriman.length < n; i++) await tidur(100); await tidur(700); };
try {
  const { c, p } = await buka(); let urut: number[] = [];
  await p.goto(`${A}/?dari=uji&id=rahasia#bagian`); await sampai(1);
  urut = await p.evaluate(() => [performance.getEntriesByName('first-contentful-paint')[0]!.startTime, performance.getEntriesByType('resource').find((r) => r.name.includes('/_vercel/'))!.startTime]);
  cek('kunjungan pertama terhitung sekali', kiriman.length === 1 && kiriman[0]!.ke === '/_vercel/insights/view', jalur()); cek('skripnya dimuat sesudah isi tampil', urut[1]! > urut[0]!, urut.map(Math.round));
  cek('isi sesudah tanda tanya dan tanda pagar dibuang', kiriman[0]?.isi.o === `${A}/`, kiriman[0]?.isi);
  await p.locator('.luar-nav').getByText('Jadwal').click(); await sampai(2); await p.locator('.luar-nav').getByText('Klasemen').click(); await sampai(3); cek('pindah halaman terhitung sekali', jalur().join() === '/,/jadwal,/klasemen', jalur());
  await p.goBack(); await sampai(4); cek('tombol kembali terhitung sekali', jalur().slice(3).join() === '/jadwal', jalur());
  await p.goto(`${A}/en`); await sampai(5); cek('halaman Inggris terhitung', jalur().slice(4).join() === '/en', jalur());
  kiriman.length = 0; await p.goto(`${A}/#/jadwal`); await sampai(1); cek('tautan lama terhitung di alamat barunya', jalur().join() === '/jadwal', jalur());
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => undefined)); await p.reload(); await sampai(2); cek('tetap terhitung dengan service worker', jalur().length === 2, jalur());
  cek('tanpa cookie', !(await c.cookies()).length && kiriman.every((k) => !k.cookie)); cek('tidak ada tanda yang disimpan di peramban', await p.evaluate(() => !Object.keys(localStorage).some((k) => /va_|hitung/.test(k))));
  // Pengecualian
  const lain = await c.newPage(); await lain.goto(`${A}/klasemen`); await sampai(3); kiriman.length = 0;
  await p.goto(`${A}/?jangan-hitung=1`); const kabar = p.getByText('Browser ini tidak ikut dihitung'); await kabar.waitFor(); if (FOTO) { await tidur(700); await p.screenshot({ path: join(FOTO, 'web-jangan-hitung.png') }); }
  await diam(); await p.locator('.luar-nav').getByText('Jadwal').click(); await tidur(1000); await p.goto(`${A}/klasemen`); await diam(); cek('browser yang dikecualikan tidak terhitung sejak kunjungan itu', !kiriman.length && await p.evaluate(() => !document.querySelector('script[src*="_vercel"]')), jalur());
  await lain.locator('.luar-nav').getByText('Jadwal').click(); await diam(); cek('tab lain yang masih terbuka ikut berhenti', !kiriman.length, jalur()); await lain.close();
  await p.goto(`${A}/?jangan-hitung=0&x=1`); await p.getByText('Browser ini ikut dihitung lagi').waitFor(); const sisa = await p.evaluate(() => location.search); await sampai(1); cek('pengecualian dibatalkan, dan langsung terhitung', jalur().join() === '/' && sisa === '?x=1', [jalur(), sisa]);
  cek('konfirmasinya hilang sendiri', await p.getByText('Browser ini').waitFor({ state: 'detached', timeout: 8000 }).then(() => true, () => false)); cek('tidak ada galat', !galat.length, galat.slice(0, 5)); await c.close();
  // Belum dinyalakan di Vercel, atau diblokir
  nyala = false; kiriman.length = 0; galat.length = 0; const m = await buka(); await m.p.goto(`${A}/`); await diam(); await m.p.locator('.luar-nav').getByText('Jadwal').click(); await m.p.getByRole('heading', { name: /^Jadwal F1/ }).waitFor(); cek('tanpa penghitung, webnya tetap berjalan', galat.every((x) => /404|_vercel/.test(x)), galat); await m.c.close();
  nyala = true; galat.length = 0; const k = await buka(); await k.c.route('**/_vercel/**', (r) => r.abort('blockedbyclient')); await k.p.goto(`${A}/`); await diam(); await k.p.locator('.luar-nav').getByText('Jadwal').click(); await k.p.getByRole('heading', { name: /^Jadwal F1/ }).waitFor(); cek('diblokir, webnya tetap berjalan', !kiriman.length && galat.every((x) => /ERR_BLOCKED_BY_CLIENT/.test(x)), galat); await k.c.close();
  const t = await (await fetch(`${A}/tidak-ada`)).text(); cek('halaman 404 tidak dihitung', !t.includes('hitung-'));
} catch (e) { gagal++; console.error(e); } finally { await b.close(); s.tutup(); }
console.log(gagal ? `${gagal} gagal` : 'Semua lolos'); process.exit(gagal ? 1 : 0);
