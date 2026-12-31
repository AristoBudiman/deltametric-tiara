/** Potret layar luar sesi dari server dev, dengan galat konsol dan luapan. Pakai: node alat/layar/potret-luar.ts <folder> [--ukuran=360x800,844x390] [--malam] [--menit=60] [--susunan=lengkap] <rute>[@gulir] ... */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const arg = process.argv.slice(2), malam = arg.includes('--malam'), susunan = arg.find((x) => x.startsWith('--susunan='))?.slice(10) ?? '', menit = Number(arg.find((x) => x.startsWith('--menit='))?.slice(8) ?? 60), ukuran = (arg.find((x) => x.startsWith('--ukuran='))?.slice(9) ?? '1366x768,390x844').split(',').map((x) => x.split('x').map(Number)), [folder = 'uji/sementara/potret-luar', ...rute] = arg.filter((x) => !x.startsWith('--')); mkdirSync(folder, { recursive: true });
const b = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), kerja = rute.flatMap((r) => ukuran.map(([w, h]) => ({ r, w: w!, h: h! })));
await Promise.all([0, 1, 2, 3].map(async () => { for (let k; (k = kerja.shift());) {
  const { r, w, h } = k, [jalur, gulir] = r.split('@'), p = await b.newPage({ viewport: { width: w, height: h } }), galat: string[] = []; p.setDefaultTimeout(8000); if (susunan) await p.addInitScript((d) => { for (const l of ['pc', 'hp']) for (const k of ['race', 'qualifying', 'practice']) localStorage.setItem(`setelan:susunan:${l}:${k}`, JSON.stringify({ dari: d })); }, susunan);
  p.on('console', (m) => { if (m.type() === 'error') galat.push(m.text().slice(0, 250)); }); p.on('pageerror', (e) => galat.push(String(e).slice(0, 250)));
  await p.goto(`http://localhost:5290/?luar${malam ? '&malam=1' : ''}#/${jalur}`); await p.waitForSelector(/^(replay|rekaman)/.test(jalur!) ? '.kemudi' : '.cerita', { timeout: 60_000 }).catch(() => galat.push('tidak siap')); await p.waitForTimeout(2500);
  if (/^(replay|rekaman)/.test(jalur!)) { // @ berarti tab yang dibuka; GPS dan telemetri ditunggu lebih dulu
    await p.waitForFunction(() => { const x = (window as any).siaran; return !!x?.telemetri || x?.jejakGagal; }, null, { timeout: 60_000 }).catch(() => galat.push('jejak tidak datang'));
    await p.evaluate((m) => { const x = (window as any).siaran; x.lompat(x.pemutar.mulai + m * 60_000); }, menit); await p.waitForTimeout(500);
    for (const t of gulir?.split('+') ?? []) await p.getByRole('button', { name: t, exact: true }).first().click().catch(() => galat.push(`tidak ada tombol ${t}`)); await p.waitForTimeout(1500);
  } else if (gulir) { await p.evaluate((x) => { const g = document.querySelector('.cerita')!; const e = /^\d+$/.test(x) ? null : [...g.querySelectorAll('h2')].find((y) => y.textContent!.startsWith(x)); if (e) e.scrollIntoView(); else g.scrollTop = Number(x); }, gulir); await p.waitForTimeout(2500); }
  const nama = `${folder}/${r.replace(/[^a-z0-9]+/gi, '-')}-${w}${susunan && `-${susunan}`}${malam ? '-malam' : ''}.png`; await p.screenshot({ path: nama });
  const luap = await p.evaluate(() => { const L = innerWidth; return { luap: document.documentElement.scrollWidth > L, luar: [...document.querySelectorAll('main *')].filter((e) => { const k = e.getBoundingClientRect(); return k.width && !e.closest('.hasil-gulir, svg, .sr, .kemudi-garis') && (k.right > L + 1 || k.left < -1); }).slice(0, 4).map((e) => e.className || e.tagName), teks: document.querySelector('.luar-pesan, .tunggu')?.textContent?.slice(0, 120) }; });
  console.log(nama, JSON.stringify(luap), galat.length ? `GALAT ${[...new Set(galat)].slice(0, 3).join(' | ')}` : ''); await p.close();
} }));
await b.close();
