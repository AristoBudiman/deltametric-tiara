/** Seberapa besar kamera Ikuti menengadah dan menunduk di sirkuit yang bergunung, dan potretnya. Pakai: node alat/layar/ukur-kamera.ts */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('uji/sementara/potret-kamera', { recursive: true }); const b = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
await Promise.all(([[7, 'Spa'], [19, 'Spielberg'], [14, 'Interlagos'], [10, 'Melbourne']] as const).map(async ([k, n]) => {
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); await p.goto(`http://localhost:5290/?menit=40&laju=2&pilih=4&sirkuit=${k}`); await p.waitForSelector('.maket canvas'); await p.getByRole('button', { name: 'Perbesar' }).click(); await p.getByRole('button', { name: /^Ikuti/ }).click(); await p.waitForTimeout(2600);
  const h: number[] = []; let naik = -90, turun = 90; for (let i = 0; i < 85; i++) { const t = await p.evaluate(() => (window as any).kamera.tunduk as number); h.push(t); if (t > naik + 0.8) { naik = t; await p.screenshot({ path: `uji/sementara/potret-kamera/${n}-naik.png` }); } if (t < turun - 0.8) { turun = t; await p.screenshot({ path: `uji/sementara/potret-kamera/${n}-turun.png` }); } await p.waitForTimeout(380); }
  h.sort((a, z) => a - z); console.log(`${n}: sudut kamera ${h[0]!.toFixed(1)}° sampai ${h.at(-1)!.toFixed(1)}°, separuh waktunya ${h[Math.floor(h.length / 4)]!.toFixed(1)}° sampai ${h[Math.floor((h.length * 3) / 4)]!.toFixed(1)}°`); await p.close();
})); await b.close();
