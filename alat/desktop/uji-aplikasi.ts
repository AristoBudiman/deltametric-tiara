/** Uji aplikasi jadi. Pakai: node alat/desktop/uji-aplikasi.ts [berkas exe] [bagian]. PATH-nya dikosongkan dari Node, dan datanya di folder sementara. */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { basename, dirname, join, resolve } from 'node:path';
import { _electron, type ElectronApplication, type Page } from 'playwright-core';

// Pemakai memakai laptop ini. Semua yang dibuka di sini memakai SEKTOR_UJI=1: tidak pernah di layar utama dan tidak pernah aktif.
const EXE = resolve(process.argv[2] ?? 'rilis/win-unpacked/DeltaMetric.exe'), bagian = process.argv[3], D = resolve('uji/sementara/aplikasi'), tidur = (n: number) => new Promise((r) => setTimeout(r, n));
let gagal = 0; const cek = (n: string, x: unknown, sah: boolean) => { console.log(sah ? 'ok   ' : 'GAGAL', n, JSON.stringify(x)); if (!sah) gagal++; };
const env = (data: string, port: number, lain: Record<string, string> = {}) => ({ SystemRoot: process.env.SystemRoot!, windir: process.env.windir!, TEMP: process.env.TEMP!, TMP: process.env.TMP!, APPDATA: process.env.APPDATA!, LOCALAPPDATA: process.env.LOCALAPPDATA!, USERPROFILE: process.env.USERPROFILE!, PATH: `${process.env.SystemRoot}\\System32`, SEKTOR_DATA: data, SEKTOR_PORT: String(port), ...lain, SEKTOR_UJI: '1' });
const nyala = async (n: string, port: number, lain = {}): Promise<[ElectronApplication, Page]> => { const a = await _electron.launch({ executablePath: EXE, env: env(`${D}/${n}`, port, lain), timeout: 30_000 }), p = await a.firstWindow(); await p.waitForSelector('.layar', { timeout: 20_000 }); return [a, p]; };
/** Proses dari folder aplikasi ini saja, jadi salinan lain yang mungkin sedang dipakai pemakai tidak terhitung. */
const proses = () => Number(execFileSync('powershell.exe', ['-NoProfile', '-Command', `@(Get-CimInstance Win32_Process -Filter "Name='${basename(EXE)}'" | Where-Object { $_.ExecutablePath -eq '${EXE}' }).Count`], { windowsHide: true }).toString().trim());
mkdirSync(D, { recursive: true });
/** Sesudah setiap aplikasi dibuka: tidak pernah aktif dan tidak pernah menyentuh layar utama. */
const sopan = async (a: ElectronApplication, n: string) => { const c = await a.evaluate(({ BrowserWindow, screen }) => { const j = BrowserWindow.getAllWindows()[0]!, b = j.getBounds(), u = screen.getPrimaryDisplay().bounds; return { ...(globalThis as any).sektorUji, terlihat: j.isVisible(), aktifKini: j.isFocused(), b, sentuh: j.isVisible() && b.x < u.x + u.width && u.x < b.x + b.width && b.y < u.y + u.height && u.y < b.y + b.height }; }); cek(`${n}: di luar layar utama, tidak aktif`, c, c.aktif === 0 && c.menyentuhUtama === 0 && !c.sentuh && !c.aktifKini && (c.bolehTampil || !c.terlihat)); return c; };
const uji: Record<string, () => Promise<void>> = {
  async jendela() { // dijalankan paling dulu; bila gagal, yang lain tidak dibuka
    rmSync(`${D}/jendela`, { recursive: true, force: true }); mkdirSync(`${D}/jendela`, { recursive: true });
    writeFileSync(`${D}/jendela/jendela.json`, JSON.stringify({ x: 60, y: 50, width: 1100, height: 700, besar: true, atas: true })); // letak yang paling berbahaya: di layar utama, dibesarkan, selalu di atas
    const [a] = await nyala('jendela', 5310); await tidur(1500); await sopan(a, 'simpanan di layar utama'); await a.close();
  },
  async ulang() { // buka dan tutup lima kali tanpa sisa
    rmSync(`${D}/ulang`, { recursive: true, force: true }); const lama: number[] = [];
    for (let i = 0; i < 5; i++) { const t = Date.now(), [a, p] = await nyala('ulang', 5311); lama.push(Date.now() - t); if (!i) { cek('judul dan isi', await p.title(), (await p.locator('.layar').innerText()).length > 20); cek('halaman tidak bisa menyentuh Node', true, await p.evaluate(() => typeof (window as any).require === 'undefined' && typeof (window as any).process === 'undefined')); cek('versi', await p.evaluate(() => (window as any).sektorApp.versi()), true); } await a.close(); }
    let n = proses(); for (let i = 0; i < 20 && n; i++) { await tidur(300); n = proses(); } cek('lima kali buka dan tutup, lama buka (ms)', lama, lama.every((x) => x < 15_000)); cek('tanpa sisa proses', n, n === 0);
  },
  async port() { // port terpakai: tetap jalan, dan pengaturan tidak hilang walau alamatnya berganti
    rmSync(`${D}/port`, { recursive: true, force: true }); let [a, p] = await nyala('port', 5312); await p.evaluate(() => { localStorage.setItem('setelan:tanpaSpoiler', 'true'); }); await tidur(1500); const u1 = p.url(); await a.close(); cek('pengaturan ditulis ke berkas', true, existsSync(`${D}/port/setelan.json`) && JSON.parse(readFileSync(`${D}/port/setelan.json`, 'utf8'))['setelan:tanpaSpoiler'] === 'true');
    const s = createServer(); await new Promise<void>((r) => s.listen(5312, '127.0.0.1', () => r())); [a, p] = await nyala('port', 5312); cek('pindah ke port lain', [u1, p.url()], !p.url().includes(':5312')); cek('pengaturan ikut', true, (await p.evaluate(() => localStorage.getItem('setelan:tanpaSpoiler'))) === 'true'); await a.close(); s.close();
  },
  async pindahan() { // folder data tiruan bernama lama: ikut pindah, terpakai di layar, dan tidak ada yang ditulis di folder program
    rmSync(`${D}/pindahan`, { recursive: true, force: true }); const L = `${D}/pindahan/Lama`, B = `${D}/pindahan/Baru`; mkdirSync(`${L}/rekaman`, { recursive: true }); mkdirSync(`${L}/logo-tim`); writeFileSync(`${L}/setelan.json`, JSON.stringify({ 'setelan:kenal': 'true', 'setelan:tema': '"ferrari"', malam: 'true' })); writeFileSync(`${L}/rekaman/2026-uji-race.jsonl`, '{}\n'); writeFileSync(`${L}/logo-tim/ferrari.svg`, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0h1v1z"/></svg>');
    const [a, p] = await nyala('pindahan/Baru', 5315, { SEKTOR_DATA_LAMA: L }); cek('judul memakai nama baru', await p.title(), (await p.title()) === 'DeltaMetric'); cek('tema dan malam ikut', await p.evaluate(() => [document.documentElement.style.getPropertyValue('--aksen'), document.documentElement.dataset.malam]), await p.evaluate(() => document.documentElement.style.getPropertyValue('--aksen') === '#e8112d' && document.documentElement.dataset.malam === 'true'));
    const api = await p.evaluate(async () => [await (await fetch('api/rekaman')).json(), await (await fetch('api/logo-tim')).json()]); cek('rekaman dan logo ikut', api, JSON.stringify(api).includes('2026-uji-race') && JSON.stringify(api).includes('ferrari')); cek('folder lama kosong dari data', true, !existsSync(`${L}/rekaman`) && !existsSync(`${L}/setelan.json`) && existsSync(`${B}/pindahan.json`)); await a.close();
    cek('tidak menulis di folder program', true, !existsSync(join(dirname(EXE), 'data')) && !existsSync('dist/app/data'));
  },
  async luring() { // tanpa internet dan tanpa simpanan
    rmSync(`${D}/luring`, { recursive: true, force: true }); const [a, p] = await nyala('luring', 5313, { SEKTOR_LURING: '1' }); await p.getByRole('button', { name: 'Lewati' }).click(); await p.getByText(/Kalender belum bisa diambil/).waitFor({ timeout: 40_000 }); cek('tanpa internet: dijelaskan, tidak kosong', (await p.locator('.luar-pesan').innerText()).slice(0, 90), true); await p.goto(`${p.url().split('#')[0]}#/atur`); await p.getByRole('heading', { name: 'Sumber data dan lisensi' }).waitFor(); cek('layar lain tetap bisa dibuka', true, true);
    await p.getByRole('button', { name: 'Baca semua lisensi' }).click(); await p.locator('.lisensi').waitFor(); const l = await p.locator('.lisensi').innerText(), kurang = ['three.js authors', 'Permission is hereby granted, free of charge', 'Permission to use, copy, modify, and/or distribute', 'SIL OPEN FONT LICENSE', 'Copernicus WorldDEM-30'].filter((x) => !l.includes(x)); cek('lisensi terbaca di Tentang tanpa internet', kurang, !kurang.length); const f = join(dirname(EXE), 'LISENSI.md'); cek('LISENSI.md ada di folder pemasangan', f, existsSync(f) && readFileSync(f).equals(readFileSync('docs/LISENSI.md'))); await a.close();
  },
  async tunggal() { // salinan kedua memunculkan yang pertama lalu berhenti
    const [a, p] = await nyala('tunggal', 5314); const k = spawn(EXE, [], { env: env(`${D}/tunggal`, 5314) as NodeJS.ProcessEnv }); const kode = await Promise.race([new Promise((r) => k.on('exit', r)), tidur(12_000).then(() => 'masih hidup')]); cek('salinan kedua berhenti sendiri', kode, kode === 0); cek('jendela tetap satu', a.windows().length, a.windows().length === 1);
    await sopan(a, 'sesudah salinan kedua'); const w = await a.browserWindow(p), lalu = await w.evaluate((x) => { const b = x.getBounds(); x.setBounds({ x: b.x + 12, y: b.y + 10, width: b.width - 140, height: b.height - 90 }); return x.getBounds(); }); cek('selalu di atas dicatat', true, await p.evaluate(() => (window as any).sektorApp.atas(true))); await a.close();
    const [c, q] = await nyala('tunggal', 5314), v = await (await c.browserWindow(q)).evaluate((x) => x.getBounds()), atas = await q.evaluate(() => (window as any).sektorApp.atas()); await sopan(c, 'dibuka lagi'); cek('ukuran, letak, dan selalu di atas diingat', [lalu, v, atas], (['x', 'y', 'width', 'height'] as const).every((k) => Math.abs(v[k] - lalu[k]) < 4) && atas); await c.close();
  },
};
await uji.jendela!().catch((e) => cek('jendela', String(e).slice(0, 400), false)); if (gagal) { console.log('Berhenti: aturan layar pemakai tidak terpenuhi.'); process.exit(1); }
const pilih = Object.entries(uji).filter(([n]) => n !== 'jendela' && (!bagian || n === bagian));
// `ulang` menghitung sisa proses, jadi berjalan sesudah yang lain selesai.
for (const r of await Promise.allSettled(pilih.filter(([n]) => n !== 'ulang').map(([, f]) => f()))) if (r.status === 'rejected') cek('berjalan sampai selesai', String(r.reason).slice(0, 400), false);
for (const [n, f] of pilih) if (n === 'ulang') await f().catch((e) => cek('berjalan sampai selesai', String(e).slice(0, 400), false));
console.log(gagal ? `${gagal} gagal` : 'Semua lolos'); process.exit(gagal ? 1 : 0);
