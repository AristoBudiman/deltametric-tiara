/** Potret lensa di tiap lapisan, siang dan malam, PC dan HP. Pakai: node alat/layar/potret-lensa.ts <folder> [kunci sesi untuk replay] */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const folder = process.argv[2] ?? 'uji/sementara/potret-lensa', sesi = process.argv[3]; mkdirSync(folder, { recursive: true });
const b = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), galat: string[] = [];
await Promise.all([{ w: 1366, h: 768, m: 0 }, { w: 390, h: 844, m: 0 }, { w: 1366, h: 768, m: 1 }].map(async ({ w, h, m }) => {
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.setDefaultTimeout(9000); p.on('pageerror', (e) => galat.push(String(e))); p.on('console', (x) => { if (x.type() === 'error' || /shader|WebGL/i.test(x.text())) galat.push(x.text().slice(0, 500)); });
  await p.goto(sesi ? `http://localhost:5290/?luar&malam=${m}&pilih=44#/replay/${sesi}` : `http://localhost:5290/?menit=62&pilih=44&malam=${m}`); await p.waitForSelector('.maket canvas', { timeout: 40_000 }); if (sesi) { await p.waitForFunction(() => (window as any).siaran?.telemetri, null, { timeout: 40_000 }); await p.evaluate(() => { const x = (window as any).siaran; x.lompat(x.pemutar.mulai + 62 * 60_000); }); } await p.waitForTimeout(1500);
  await p.getByRole('button', { name: 'Lensa', exact: true }).click(); await p.waitForTimeout(600); const k = (await p.locator('.maket').boundingBox())!;
  for (const [i, n] of ['Kecepatan', 'Mini-sektor', 'Kemiringan', 'Bandingkan'].entries()) { await p.getByRole('button', { name: n, exact: true }).first().click(); const x = k.x + k.width * [0.3, 0.62, 0.42, 0.72][i]!, y = k.y + k.height * [0.62, 0.55, 0.5, 0.6][i]!; await p.mouse.move(x - 60, y - 30); await p.mouse.move(x, y, { steps: 12 }); if (n === 'Mini-sektor') await p.screenshot({ path: `${folder}/${w}-${m}-gerak.png` }); await p.waitForTimeout(700); await p.screenshot({ path: `${folder}/${w}-${m}-${n}.png` }); console.log(w, m, n, '|', await p.locator('.lensa-nilai b').innerText()); }
  await p.close();
}));
console.log([...new Set(galat)].slice(0, 4)); await b.close();
