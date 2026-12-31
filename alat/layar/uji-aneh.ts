/** Data rusak di peramban sungguhan: semua panel terbuka, sesi dilompati, dan tidak satu pun boleh menjatuhkan layar. Butuh `npm run dev`. Pakai: node alat/layar/uji-aneh.ts */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { keBaris, type Pesan } from '../../inti/pesan.ts';
import { pesanDariOpenF1 } from '../../inti/sumber/openf1-ke-pesan.ts';
import { BUKAN_RACE, KHUSUS_RACE, PANEL, type Panel } from '../../inti/susunan.ts';
const acak = (b: number) => () => (b = (b * 48271) % 2147483647) / 2147483647, ANEH = [null, '', 'xx', -5, 1e12, [], {}, true, 'LAP', '99:99.999'];
function rusak(x: any, r: () => number): any { if (x === null || typeof x !== 'object') return ANEH[Math.floor(r() * ANEH.length)]; const k = Object.keys(x); if (!k.length || r() < 0.12) return ANEH[Math.floor(r() * ANEH.length)]; const i = k[Math.floor(r() * k.length)]!, y: any = Array.isArray(x) ? [...x] : { ...x }; y[i] = rusak(x[i], r); return y; }
let gagal = 0; const cek = (n: string, x: unknown, sah: boolean) => { console.log(sah ? 'ok   ' : 'GAGAL', n, JSON.stringify(x)); if (!sah) gagal++; };
const b = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
await Promise.all(([['sprint-shanghai', 'race', 3, 1366, 768], ['quali-sao-paulo', 'qualifying', 11, 1366, 768], ['race-sao-paulo', 'race', 17, 390, 844]] as const).map(async ([uji, jenis, benih, width, height]) => {
  const r = acak(benih * 7919), bahan = JSON.parse(gunzipSync(readFileSync(`uji/bahan/${uji}.json.gz`)).toString('utf8')), P = pesanDariOpenF1(bahan, null).map((p): Pesan => (p.jenis === 'ubah' && r() < 0.05 ? { ...p, data: rusak(p.data, r) } : p));
  const race = jenis === 'race', panel = (Object.keys(PANEL) as Panel[]).filter((k) => (race ? !BUKAN_RACE.includes(k) : !KHUSUS_RACE.includes(k))), hp = width < 760, baris = [0, 1, 2, 3].map((i) => panel.filter((_, j) => j % 4 === i));
  const c = await b.newContext({ viewport: { width, height } }), p = await c.newPage(), galat: string[] = [], mogok = new Set<string>(); p.on('pageerror', (e) => galat.push(String(e).slice(0, 200))); p.on('console', (m) => { if (/^Panel .* mogok/.test(m.text())) mogok.add(m.text().slice(0, 260)); });
  await p.route('**/uji/sesi/**', (q) => q.fulfill({ contentType: 'application/x-ndjson', body: P.map(keBaris).join('\n') }));
  await p.addInitScript(([k, pc, hpp]) => { localStorage.setItem(`setelan:susunan:pc:${k}`, pc as string); localStorage.setItem(`setelan:susunan:hp:${k}`, hpp as string); }, [jenis, JSON.stringify({ dari: 'bawaan', pc: { arah: 'tegak', isi: baris.map((x) => ({ b: 1, n: { arah: 'mendatar', isi: x.map((y) => ({ b: 1, n: { p: [y] } })) } })) } }), JSON.stringify({ dari: 'bawaan', hp: ['klasemen', 'kartu', 'kabar', 'stint', 'pit', 'lembar'] })] as const);
  await p.goto(`http://localhost:5290/?uji=${uji}&menit=2`); await p.waitForFunction(() => 'siaran' in window, null, { timeout: 30_000 });
  for (let i = 1; i <= 12; i++) { await p.evaluate((f) => { const x = (window as any).siaran; x.lompat(x.pemutar.mulai + (x.pemutar.akhir - x.pemutar.mulai) * f); x.pemutar.kecepatan = 30; }, i / 12.5); if (hp) await p.locator('.tab button').nth(i % 6).click({ timeout: 3000 }).catch(() => galat.push('tab hilang')); await p.waitForTimeout(450); }
  cek(`${uji} ${width}: layar tetap ada`, { panel: hp ? 6 : panel.length, galat: galat.slice(0, 2) }, !galat.length && (await p.locator('.kepala').count()) === 1); cek(`${uji} ${width}: tidak ada panel yang mogok`, [...mogok], !mogok.size); await p.screenshot({ path: `uji/sementara/potret-luar/aneh-${uji}.png` }); await c.close();
}));
// Penahan panel: satu panel sengaja dibuat gagal, yang lain harus tetap berjalan, lalu ia pulih sendiri.
{ const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await p.goto('http://localhost:5290/?uji=practice-sao-paulo&menit=30'); await p.waitForSelector('.klasemen'); await p.getByRole('button', { name: 'Cuaca', exact: true }).click(); await p.locator('.cuaca').waitFor();
  await p.evaluate(() => { const s = (window as any).siaran.sesi, asli = s.cuaca; Object.defineProperty(s, 'cuaca', { configurable: true, get() { throw new Error('sengaja'); } }); (window as any).pulih = () => { delete s.cuaca; s.cuaca = asli; }; }); await p.locator('.mogok').waitFor({ timeout: 5000 }); cek('panel yang mogok berdiri sendiri', await p.locator('.mogok b').innerText(), (await p.locator('.klasemen').count()) === 1); await p.evaluate(() => (window as any).pulih()); await p.locator('.cuaca').waitFor({ timeout: 9000 }); cek('pulih sendiri', true, (await p.locator('.mogok').count()) === 0); await p.close(); }
await b.close(); console.log(gagal ? `${gagal} gagal` : 'Semua lolos'); process.exit(gagal ? 1 : 0);
