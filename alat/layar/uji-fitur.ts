/**
 * Uji fitur di luar aliran live lewat server dan peramban sungguhan: kendali replay, tanpa spoiler, pintu HP beserta QR, dan logo tim.
 * Pakai: npm run build && node alat/layar/uji-fitur.ts [replay|spoiler|hp|logo]   (tanpa pilihan: keempatnya bersamaan; sesi lama dibaca dari data/unduhan, jadi internet hanya perlu sekali)
 */
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';
import jsQR from 'jsqr';
import { chromium, type Page } from 'playwright-core';
import { OpenF1 } from '../../inti/sumber/openf1.ts';
import { Arsip } from '../../server/arsip.ts';
import { RiwayatLive, ServerLayar } from '../../server/layar.ts';
import { LogoTim } from '../../server/logo.ts';
import { Perekam } from '../../server/rekaman.ts';
import { pengunduh } from '../../server/unduh.ts';

const BAGIAN = ['replay', 'spoiler', 'hp', 'logo'], bagian = process.argv[2];
if (!bagian) { const h = await Promise.all(BAGIAN.map((x) => new Promise<number>((r) => { const p = spawn(process.execPath, [import.meta.filename, x]); let t = ''; p.stdout.on('data', (d) => (t += d)); p.stderr.on('data', (d) => (t += d)); p.on('close', (k) => { console.log(`${x}\n${t}`); r(k ?? 1); }); }))); process.exit(h.some(Boolean) ? 1 : 0); }
const SEMENTARA = resolve('uji/sementara/fitur', bagian); rmSync(SEMENTARA, { recursive: true, force: true }); mkdirSync(join(SEMENTARA, 'folder'), { recursive: true });
const KUNCI = 11412, tidur = (n: number) => new Promise((r) => setTimeout(r, n));
let gagal = 0; const cek = (n: string, x: unknown, sah: boolean) => { console.log(sah ? 'ok   ' : 'GAGAL', n, JSON.stringify(x)); if (!sah) gagal++; };
const server = new ServerLayar({ web: 'dist/web', riwayat: new RiwayatLive(), perekam: new Perekam(join(SEMENTARA, 'rekaman')), logo: new LogoTim(join(SEMENTARA, 'logo-tim')), arsip: new Arsip(new OpenF1(pengunduh('data/unduhan')), 'aset/sirkuit', 'data/jejak') });
const alamat = `http://localhost:${await server.mulai()}/`, b = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), galat: string[] = [];
const buka = async (url: string, width = 1366, height = 768) => { const c = await b.newContext({ viewport: { width, height } }), p = await c.newPage(); p.on('pageerror', (e) => galat.push(String(e))); await p.goto(url); return p; };
const potret = (p: Page, n: string) => p.screenshot({ path: `uji/sementara/potret-luar/fitur-${n}.png` });

// 1. Kendali replay
if (bagian === 'replay') {
  const p = await buka(`${alamat}#/replay/${KUNCI}`); await p.waitForSelector('.kemudi', { timeout: 90_000 });
  const baca = () => p.evaluate(() => { const x = (window as any).siaran; return { nyata: performance.now(), jam: x.jam as number, lap: Number(x.sesi.topik.LapCount?.CurrentLap ?? 0), jalan: x.pemutar.berjalan as boolean, laju: x.pemutar.kecepatan as number, mulai: x.pemutar.mulai as number, akhir: x.pemutar.akhir as number }; });
  const a = await baca(); await tidur(2000); const z = await baca(); cek('replay berjalan 1x', [z.jam - a.jam, z.nyata - a.nyata], Math.abs(z.jam - a.jam - (z.nyata - a.nyata)) < 300);
  await p.getByRole('button', { name: 'Maju: Lampu padam' }).click(); await tidur(300); const m = await baca(); cek('lompat ke start', m.jam - a.mulai, m.jam > z.jam + 60_000);
  await p.getByLabel('Kecepatan').selectOption('30'); const l0 = await baca(); await tidur(2000); const l1 = await baca(); const laju = (l1.jam - l0.jam) / (l1.nyata - l0.nyata); cek('30x', laju, Math.abs(laju - 30) < 3); await p.getByLabel('Kecepatan').selectOption('1');
  await p.locator('body').click({ position: { x: 700, y: 4 } }); await p.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  await p.keyboard.press('Space'); await tidur(200); const j0 = await baca(); await tidur(700); const j1 = await baca(); cek('spasi menjeda', [j0.jalan, j1.jam - j0.jam], !j0.jalan && j1.jam === j0.jam);
  await p.keyboard.press('ArrowRight'); const k = await baca(); cek('panah kanan 15 detik', k.jam - j1.jam, Math.abs(k.jam - j1.jam - 15_000) < 50);
  await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); const kk = await baca(); cek('panah kiri dua kali', kk.jam - k.jam, Math.abs(kk.jam - k.jam + 30_000) < 50);
  const g = p.getByRole('slider', { name: 'Posisi putar' }), kotak = (await g.boundingBox())!; await p.mouse.click(kotak.x + kotak.width * 0.6, kotak.y + kotak.height / 2); await tidur(400); const s = await baca(); cek('linimasa diketuk di 60%', [(s.jam - s.mulai) / (s.akhir - s.mulai), s.lap], Math.abs((s.jam - s.mulai) / (s.akhir - s.mulai) - 0.6) < 0.03 && s.lap > 10);
  await p.getByRole('button', { name: /^Mundur/ }).click(); await tidur(300); const w = await baca(); cek('mundur ke kejadian', w.jam - s.jam, w.jam < s.jam);
  await g.fill(String(Math.floor(s.akhir / 1000) * 1000)); await tidur(500); cek('akhir balapan', await p.locator('.kepala-kini b').textContent(), /menang/.test((await p.locator('.kepala-kini b').textContent()) ?? ''));
  await potret(p, 'replay-akhir'); await p.context().close();
}
// 2. Tanpa spoiler
if (bagian === 'spoiler') {
  const p = await buka(`${alamat}#/atur`); await p.getByLabel(/Tanpa spoiler/).check(); let minta = 0; p.on('request', (r) => { if (/api\/(replay|musim)/.test(r.url())) minta++; });
  await p.goto(`${alamat}#/balapan/${KUNCI}`); await p.getByRole('button', { name: 'Tampilkan hasil' }).waitFor(); const t = await p.locator('main').innerText(); cek('hasil tertutup dan tidak diunduh', minta, !/menang|Podium|Verstappen|Norris|Russell/i.test(t) && !minta); await potret(p, 'spoiler');
  await p.goto(`${alamat}#/musim`); await tidur(1200); const mu = await p.locator('main').innerText(); cek('klasemen musim ikut tertutup', mu.slice(0, 160), /disembunyikan/i.test(mu) && !minta);
  await p.goto(`${alamat}#/replay/${KUNCI}`); await p.waitForSelector('.kemudi', { timeout: 60_000 }); const kem = await p.locator('.kemudi').innerHTML(); cek('linimasa tidak membocorkan', kem.length, !/memimpin|Safety Car|Red flag|keluar"/.test(kem));
  await p.goto(`${alamat}#/balapan/${KUNCI}`); await p.getByRole('button', { name: 'Tampilkan hasil' }).click(); await p.locator('.cerita-menang').waitFor({ timeout: 60_000 }); cek('terbuka saat diminta', await p.locator('.cerita-menang').innerText(), true);
  await p.reload(); await p.getByRole('button', { name: 'Tampilkan hasil' }).waitFor(); cek('pilihan tersimpan sesudah dimuat ulang', true, true); await p.context().close();
}
// 3. Pintu HP dan QR
if (bagian === 'hp') {
  const p = await buka(`${alamat}#/atur`); await p.getByRole('button', { name: 'Buka untuk HP' }).click(); await p.locator('.qr').waitFor(); const teks = (await p.locator('.hp-alamat').innerText()).trim(); await potret(p, 'hp-qr');
  const png = await p.locator('.qr').screenshot(), px = await p.evaluate(async (d) => { const i = await createImageBitmap(await (await fetch(d)).blob()), c = new OffscreenCanvas(i.width, i.height), x = c.getContext('2d')!; x.drawImage(i, 0, 0); return { l: i.width, t: i.height, d: [...x.getImageData(0, 0, i.width, i.height).data] }; }, `data:image/png;base64,${png.toString('base64')}`);
  const isi = jsQR(Uint8ClampedArray.from(px.d), px.l, px.t)?.data; cek('QR terbaca sebagai alamat yang tertulis', isi?.replace(/\/[^/]{6,}\/$/, '/<kode>/'), isi === teks);
  const hp = await buka(teks, 390, 844); await hp.locator('.luar-pesan, .cerita, .tunggu').first().waitFor(); await tidur(5000); cek('HP terhitung', await p.locator('.hp-qr b').innerText(), (await p.locator('.hp-qr b').innerText()) === '1');
  await hp.goto(`${teks}#/atur`); await hp.reload(); await hp.getByText('Sumber data dan lisensi').first().waitFor(); const h = await hp.locator('main').innerText(); cek('HP tidak punya kendali laptop', true, !/Buka untuk HP|Pilih folder/.test(h)); await potret(hp, 'hp-atur');
  const kode = await hp.evaluate(async () => [(await fetch('api/hp', { method: 'POST', headers: { 'X-Sektor': '1' } })).status, (await fetch('api/logo-tim/ferrari.svg', { method: 'DELETE', headers: { 'X-Sektor': '1' } })).status]); cek('permintaan mengubah dari HP ditolak', kode, kode.every((x) => x === 403));
  await p.getByRole('button', { name: 'Tutup untuk HP' }).click(); await p.getByRole('button', { name: 'Buka untuk HP' }).waitFor(); const mati = await fetch(teks).then(() => false, () => true); cek('pintu tertutup', mati, mati); await hp.context().close(); await p.context().close();
}
// 4. Logo tim, dengan gambar uji buatan sendiri
if (bagian === 'logo') {
  const svg = (w: string, x = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 30">${x}<rect width="60" height="30" fill="${w}"/><circle cx="30" cy="15" r="9" fill="#fff"/></svg>`;
  const f = (n: string, i: string | Buffer) => { const q = join(SEMENTARA, n); writeFileSync(q, i); return q; };
  const zip = (b: [string, string][]) => { const L: Buffer[] = [], P: Buffer[] = []; let di = 0; for (const [n, i] of b) { const nm = Buffer.from(n), as = Buffer.from(i), pd = deflateRawSync(as), kr = crc32(as), a = Buffer.alloc(30), c = Buffer.alloc(46); a.writeUInt32LE(0x04034b50, 0); a.writeUInt16LE(20, 4); a.writeUInt16LE(8, 8); a.writeUInt32LE(kr, 14); a.writeUInt32LE(pd.length, 18); a.writeUInt32LE(as.length, 22); a.writeUInt16LE(nm.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(kr, 16); c.writeUInt32LE(pd.length, 20); c.writeUInt32LE(as.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(di, 42); L.push(a, nm, pd); P.push(c, nm); di += 30 + nm.length + pd.length; } const pusat = Buffer.concat(P), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(b.length, 8); e.writeUInt16LE(b.length, 10); e.writeUInt32LE(pusat.length, 12); e.writeUInt32LE(di, 16); return Buffer.concat([...L, pusat, e]); };
  const p = await buka(`${alamat}#/atur`), kabar = p.locator('section', { has: p.getByRole('heading', { name: 'Logo tim' }) }).locator('[role=status]'), masuk = p.locator('input[accept]');
  await masuk.setInputFiles([f('ferrari.svg', svg('#a33', '<script>window.bobol=1</script>')), f('bukan-tim.svg', svg('#000')), f('mclaren.png', 'ini bukan png')]); await p.getByText(/1 logo terpasang/).waitFor(); cek('satu diterima, dua dilewati dengan alasan', await kabar.innerText(), /bukan-tim/.test(await kabar.innerText()) && /mclaren/.test(await kabar.innerText()));
  const isi = await p.evaluate(() => fetch('api/logo-tim/ferrari.svg').then((r) => r.text())); cek('skrip di SVG dibuang', isi.length, !/script|bobol/.test(isi));
  await masuk.setInputFiles(f('logo.zip', zip([['logo/red-bull.svg', svg('#224')], ['logo/williams.svg', svg('#15c')], ['logo/catatan.txt', 'x']]))); await p.getByText(/2 logo terpasang/).waitFor(); cek('zip', await kabar.innerText(), true);
  await masuk.setInputFiles(f('rusak.zip', 'bukan zip')); await p.getByText(/0 logo terpasang/).waitFor(); cek('zip rusak', await kabar.innerText(), /rusak\.zip/.test(await kabar.innerText()));
  writeFileSync(join(SEMENTARA, 'folder', 'haas.svg'), svg('#777')); await p.locator('input[webkitdirectory]').setInputFiles(join(SEMENTARA, 'folder')); await p.getByText(/1 logo terpasang/).waitFor(); await p.waitForFunction(() => document.querySelectorAll('.daftar-tim img').length === 4, null, { timeout: 5000 }).catch(() => {}); cek('folder', await p.locator('.daftar-tim img').count(), (await p.locator('.daftar-tim img').count()) === 4); await potret(p, 'logo');
  await p.goto(`${alamat}#/balapan/${KUNCI}`); await p.locator('.hasil img').first().waitFor({ timeout: 60_000 }); const rusak = await p.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('.hasil img')].map((x) => [x.naturalWidth, x.clientHeight])); cek('logo tampil di hasil balapan', rusak.length, rusak.length === 8 && rusak.every(([w, h]) => w! > 0 && h! >= 20));
  await p.goto(`${alamat}#/replay/${KUNCI}`); await p.locator('.klasemen img').first().waitFor({ timeout: 60_000 }); cek('logo tampil di klasemen sesi', await p.locator('.klasemen img').count(), (await p.locator('.klasemen img').count()) === 8); await tidur(1500); await potret(p, 'logo-klasemen');
  await p.goto(`${alamat}#/atur`); await p.locator('.daftar-tim li', { hasText: 'Ferrari' }).getByRole('button', { name: 'Lepas' }).click(); await p.waitForFunction(() => document.querySelectorAll('.daftar-tim img').length === 3); cek('dilepas, kembali ke tanda bawaan', 3, true); await p.context().close();
}
cek('tanpa galat halaman', galat.slice(0, 3), !galat.length); await b.close(); await server.tutup(); console.log(gagal ? `${gagal} gagal` : 'Semua lolos'); process.exit(gagal ? 1 : 0);
