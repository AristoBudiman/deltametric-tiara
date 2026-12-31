/**
 * Mengukur kontras semua tulisan di halaman sungguhan untuk 12 tema, terang dan malam, di race, qualifying, balapan terakhir, Lainnya, dan HP; sekaligus memotretnya.
 * Tulisan di atas kanvas atau maket tidak diukur di sini; warnanya diperiksa di inti/uji/tema.uji.ts. Pakai: node alat/layar/uji-tema.ts [folder] [tema,tema]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { TEMA } from '../../inti/tema.ts';
const [folder = 'uji/sementara/potret-tema', pilih] = process.argv.slice(2), A = process.env.ALAMAT ?? 'http://localhost:5290/'; mkdirSync(folder, { recursive: true });
const LAYAR = [['race', '?menit=62', 1366, 768], ['kuali', '?uji=quali-sao-paulo&menit=100', 1366, 768], ['terakhir', '?luar#/terakhir', 1366, 768], ['atur', '?luar#/atur', 1366, 768], ['hp', '?menit=62', 390, 844]] as const;
const pakai = TEMA.filter((t) => !pilih || pilih.split(',').includes(t.kunci)).map((t) => t.kunci), b = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }); let buruk = 0, banyak = 0;
// Satu halaman untuk tiap layar; temanya diganti di tempat, jadi pergantian tanpa muat ulang ikut teruji.
await Promise.all(LAYAR.map(async ([n, u, width, height]) => {
  const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce' }), galat: string[] = []; p.on('pageerror', (e) => galat.push(String(e).slice(0, 200))); p.on('console', (x) => { if (x.type() === 'error') galat.push(x.text().slice(0, 200)); });
  await p.addInitScript(() => { localStorage.setItem('malam', 'false'); }); await p.goto(A + u); await p.waitForSelector(u.includes('luar') ? '.cerita section:nth-of-type(2)' : '.maket canvas', { timeout: 30_000 }).catch(() => galat.push('tidak siap')); await p.waitForTimeout(2000); await p.evaluate(() => { (window as any).tetap = true; });
  for (const m of [0, 1]) { if (m) { await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /^Malam$|tampilan malam/.test(x.textContent!))!.click(); }); }
  for (const t of pakai) {
  await p.evaluate(async (t) => { const jalur = '/src/data/setelan.ts'; (await import(jalur)).tulis('tema', t); }, t); await p.waitForTimeout(450);
  const h = await p.evaluate(() => {
    type W = [number, number, number, number]; const K = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!, warna = (s: string): W => { K.clearRect(0, 0, 1, 1); K.fillStyle = s; K.fillRect(0, 0, 1, 1); const d = K.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!, d[3]! / 255]; };
    const Y = (w: W) => { const [r, g, b] = w.slice(0, 3).map((x) => { const c = x / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, di = (a: W, b: W): W => [0, 1, 2].map((i) => a[i]! * a[3] + b[i]! * (1 - a[3])).concat(1) as W;
    const jelek: string[] = []; let n = 0;
    for (const e of document.querySelectorAll<HTMLElement>('main *')) {
      if (e.closest('svg, canvas, .sr, option, [aria-hidden], :disabled') || ![...e.childNodes].some((x) => x.nodeType === 3 && x.textContent!.trim())) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).visibility === 'hidden') continue;
      const lapis: W[] = []; let ada = false, kabur = 1; for (let x: HTMLElement | null = e; x; x = x.parentElement) { const g = getComputedStyle(x); kabur *= Number(g.opacity); const w = [...(g.backgroundImage.match(/(rgba?|color)\([^)]*\)/g) ?? []).slice(0, 1).map(warna), warna(g.backgroundColor)]; for (const y of w) if (y[3] > 0) lapis.push(y); if (lapis.some((y) => y[3] > 0.99)) { ada = true; break; } }
      if (!ada) { jelek.push(`tanpa alas: ${e.textContent!.trim().slice(0, 25)}`); continue; } let alas: W = lapis.at(-1)!; for (const y of lapis.slice(0, -1).reverse()) alas = di(y, alas);
      const c = warna(getComputedStyle(e).color); c[3] *= kabur; const a = Y(di(c, alas)), z = Y(alas), r = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05); n++; if (r < 4.45) jelek.push(`${r.toFixed(2)} ${e.className || e.tagName}: ${e.textContent!.trim().slice(0, 25)}`);
    } return { n, jelek: [...new Set(jelek)], luap: document.documentElement.scrollWidth > innerWidth || !(window as any).tetap };
  });
  await p.screenshot({ path: `${folder}/${n}-${t}-${m ? 'malam' : 'terang'}.png` }); banyak += h.n; if (h.jelek.length || h.luap || galat.length || h.n < 25) { buruk++; console.log(`${t} ${m ? 'malam' : 'terang'} ${n}`, h.n, h.luap ? 'MELUAP' : '', h.jelek.slice(0, 6), [...new Set(galat)].slice(0, 2)); }
  } } await p.close();
}));
await b.close(); console.log(`${banyak} tulisan diukur, ${buruk} layar bermasalah`); process.exit(buruk ? 1 : 0);
