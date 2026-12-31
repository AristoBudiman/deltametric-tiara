/** Uji ketahanan: kanvas tidak boleh tumbuh dan fps tidak boleh turun selama halaman dibiarkan. Pakai: node alat/layar/tahan.ts [detik] [kueri] */
import { chromium } from 'playwright-core';
const detik = Number(process.argv[2] ?? 30), kueri = process.argv[3] ?? '';
const b = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let buruk = 0;
await Promise.all([[1366, 768], [1920, 1080], [820, 1180], [390, 844]].map(async ([width, height]) => {
  const p = await b.newPage({ viewport: { width: width!, height: height! } }); await p.goto(`${process.env.ALAMAT ?? 'http://localhost:5290/'}?laju=4&${kueri}`); await p.waitForFunction(() => 'siaran' in window);
  const ukur = () => p.evaluate(async () => { const kanvas = [...document.querySelectorAll('canvas')].map((c) => `${c.width}x${c.height}`).join(' '); let n = 0; const t = performance.now(); await new Promise<void>((r) => { const f = () => { n++; if (performance.now() - t > 1500) r(); else requestAnimationFrame(f); }; f(); }); return { kanvas, fps: Math.round((n * 1000) / (performance.now() - t)), heap: Math.round(((performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize) / 1e6) }; });
  await p.waitForTimeout(3000); const a = await ukur(); await p.waitForTimeout(detik * 1000); const z = await ukur(); if (a.kanvas !== z.kanvas || z.fps < a.fps * 0.6) buruk++;
  console.log(`${width}x${height}`, JSON.stringify(a), '→', JSON.stringify(z));
}));
await b.close(); process.exitCode = buruk ? 1 : 0;
