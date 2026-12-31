/**
 * Potret halaman dev beserta galat konsol, luapan mendatar, teks terpotong, dan fps.
 * Pakai: node alat/layar/potret.ts <folder> <kueri>[@LxT[,LxT]] ...   contoh: node alat/layar/potret.ts uji/sementara/potret "arah=1@1366x768,390x844"
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const cepat = process.argv.includes('--cepat');
const [folder = 'uji/sementara/potret', ...minta] = process.argv.slice(2).filter((a) => a !== '--cepat');
mkdirSync(folder, { recursive: true });
const b = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const kerja = minta.flatMap((m) => { const [k, u = '1366x768,390x844'] = m.split('@'); return u.split(',').map((x) => ({ k: k!, u: x })); });
const satu = async ({ k, u }: { k: string; u: string }) => {
  const [w, h] = u.split('x').map(Number) as [number, number], hp = w < 1000 && Math.min(w, h) < 800;
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: hp ? 2 : 1, hasTouch: hp, isMobile: hp }), p = await c.newPage();
  const galat: string[] = [];
  p.on('console', (m) => { if (m.type() === 'error') galat.push(m.text().slice(0, 300)); });
  p.on('pageerror', (e) => galat.push(String(e).slice(0, 300)));
  await p.goto(`${process.env.ALAMAT ?? 'http://localhost:5290/'}?${k}`);
  await p.waitForFunction(() => 'siaran' in window, null, { timeout: 30_000 }).catch(() => galat.push('siaran tidak siap'));
  // klik=Teks menekan tombol lebih dulu, untuk memotret keadaan lain.
  const klik = new URLSearchParams(k).get('klik');
  if (klik) await p.getByRole('button', { name: klik }).first().click();
  await p.waitForTimeout(klik ? 3500 : cepat ? 1500 : 2500);
  const nama = `${folder}/${k.replace(/[^a-z0-9]+/gi, '-')}-${u}.png`;
  await p.screenshot({ path: nama });
  const ukur = await p.evaluate(async (cepat) => {
    const fps = cepat.cepat ? 0 : await new Promise<number>((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > 1500) r(Math.round((n * 1000) / (performance.now() - t0))); else requestAnimationFrame(f); }; f(); });
    const LL = cepat.w, e = document.documentElement, potong: string[] = [];
    for (const x of document.querySelectorAll<HTMLElement>('main *')) {
      const k = x.getBoundingClientRect(), g = getComputedStyle(x), isi = [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!isi || !k.width || g.clipPath !== 'none') continue;
      const wadah = x.closest<HTMLElement>('[data-gulir]');
      if (!wadah && (k.left < -1 || k.right > LL + 1)) potong.push(`luar layar: ${x.textContent!.trim().slice(0, 30)}`);
      if (x.scrollWidth > x.clientWidth + 1 && g.overflow !== 'visible' && g.textOverflow !== 'ellipsis') potong.push(`terpotong: ${x.textContent!.trim().slice(0, 30)}`);
      if (LL < 760 && parseFloat(g.fontSize) < 14 && x.closest('svg') === null) potong.push(`kecil ${g.fontSize}: ${x.textContent!.trim().slice(0, 20)}`);
    }
    return { fps, luap: e.scrollWidth > LL || innerWidth > LL, potong: [...new Set(potong)].slice(0, 6) };
  }, { cepat, w });
  console.log(nama, JSON.stringify(ukur), galat.length ? `GALAT ${[...new Set(galat)].slice(0, 4).join(' | ')}` : '');
  await c.close();
};
// Dua sekaligus saat mengukur fps, supaya tidak berebut GPU. --cepat hanya memotret, lima sekaligus.
await Promise.all(Array.from({ length: cepat ? 5 : 2 }).map(async () => { for (let k; (k = kerja.shift());) await satu(k); }));
await b.close();
