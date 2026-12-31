/**
 * Aplikasi Windows: menjalankan server yang sama seperti `npm run mulai`, lalu menampilkan webnya di jendela sendiri.
 * SEKTOR_DATA mengganti folder data dan SEKTOR_PORT port awalnya; keduanya untuk pengujian.
 * SEKTOR_DATA_LAMA: folder nama lama tiruan, untuk menguji pindahan. Dengan SEKTOR_DATA saja tidak ada yang dipindahkan.
 * SEKTOR_UJI=1: jendela hanya di monitor yang bukan utama, tidak pernah aktif, dan tanpa dialog. Satu monitor: tidak ditampilkan.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, screen, session, shell } from 'electron';
import aplikasi from '../aplikasi.json' with { type: 'json' };
import { hitungTema, TEMA_BAWAAN } from '../inti/tema.ts';
import { jalankan } from '../server/utama.ts';
import { bersinggungan, letakBiasa, letakUji, type Jendela } from './letak.ts';
import { pindahkan } from './pindahan.ts';

// Hanya untuk pengujian: berlaku seolah laptop tidak punya internet.
if (process.env.SEKTOR_LURING) globalThis.fetch = () => Promise.reject(new Error('luring'));
const UJI = process.env.SEKTOR_UJI === '1';
const SINI = import.meta.dirname, DATA = process.env.SEKTOR_DATA; if (DATA) app.setPath('userData', DATA);
const folder = app.getPath('userData'), BERKAS = join(folder, 'jendela.json'), SETELAN = join(folder, 'setelan.json');
/** Ditulis ke berkas lain lalu ditukar, jadi listrik mati di tengah jalan tidak meninggalkan berkas rusak. */
const tulis = (b: string, isi: string) => { try { mkdirSync(folder, { recursive: true }); writeFileSync(`${b}.tmp`, isi); renameSync(`${b}.tmp`, b); } catch (e) { console.error('simpan:', e); } };
const baca = <T>(b: string): T | null => { try { return existsSync(b) ? JSON.parse(readFileSync(b, 'utf8')) as T : null; } catch { return null; } };

/** Dijalankan sesudah kunci satu salinan didapat, sebelum pengaturan dan rekaman dibaca. */
const pindahData = () => { const uji = process.env.SEKTOR_DATA_LAMA, lama = uji ? [uji] : DATA ? [] : aplikasi.lama.map((n) => join(dirname(folder), n)); for (const g of pindahkan(lama, folder)) console.error('pindahan, dicoba lagi nanti:', g); };
/** Warna jendela sebelum halamannya siap, sesuai tema terakhir. */
const latar = () => { const s = baca<Record<string, string>>(SETELAN) ?? {}; let k = TEMA_BAWAAN; try { k = JSON.parse(s['setelan:tema'] ?? 'null') ?? k; } catch { /* bawaan */ } return hitungTema(k, s.malam ? s.malam === 'true' : nativeTheme.shouldUseDarkColors).kertas; };

let jendela: BrowserWindow | null = null, server: Awaited<ReturnType<typeof jalankan>> | null = null, menutup = false;

/** Selalu di atas dan layar besar hanya dicatat saat diuji, tidak dilakukan: maximize() menampilkan jendela dan mengaktifkannya. */
let atas = false, besar = false;
/** Dibaca uji: apakah jendela pernah tampil, aktif, atau menyentuh layar utama. */
const catatan = { tampil: 0, aktif: 0, menyentuhUtama: 0, bolehTampil: false };
if (UJI) (globalThis as { sektorUji?: typeof catatan }).sektorUji = catatan;
const letakSekarang = (j: Jendela | null) => letakUji(screen.getAllDisplays(), screen.getPrimaryDisplay().id, j);
const sentuhUtama = () => !!jendela && bersinggungan(jendela.getBounds(), screen.getPrimaryDisplay().bounds);

function letakAwal(): Partial<Jendela> & { width: number; height: number } {
  const j = baca<Jendela>(BERKAS), k = letakBiasa(j, j && [j.x, j.y, j.width, j.height].every(Number.isFinite) ? screen.getDisplayMatching(j).workArea : screen.getPrimaryDisplay().workArea);
  if (!UJI) return k;
  const u = letakSekarang(j); catatan.bolehTampil = !!u; return { ...k, ...u };
}
/** Saat diuji, jendela hanya muncul bila seluruhnya di luar layar utama, dan selalu tanpa diaktifkan. */
function tampilkan(): void {
  if (!jendela) return;
  if (!UJI) { jendela.show(); return; }
  if (letakSekarang(jendela.getBounds() as Jendela) && !sentuhUtama()) jendela.showInactive();
}
const simpanLetak = () => { if (jendela && !jendela.isFullScreen()) tulis(BERKAS, JSON.stringify({ ...jendela.getNormalBounds(), besar: UJI ? besar : jendela.isMaximized(), atas })); };
const bukaTautan = (url: string) => { if (!/^https:\/\//.test(url)) return; if (UJI) console.log('tautan luar:', url); else void shell.openExternal(url); };

async function buka(): Promise<void> {
  server ??= await jalankan({ web: join(SINI, 'web'), data: folder, port: Number(process.env.SEKTOR_PORT ?? 5291) });
  const asal = `http://localhost:${server.layar.port}`, a = letakAwal(); atas = !!a.atas; besar = !!a.besar;
  jendela = new BrowserWindow({ ...(a.x !== undefined ? { x: a.x, y: a.y } : {}), width: a.width, height: a.height, minWidth: 380, minHeight: 480, show: false, autoHideMenuBar: true, title: app.getName(), alwaysOnTop: atas && !UJI, focusable: !UJI, skipTaskbar: UJI, backgroundColor: latar(), webPreferences: { preload: join(SINI, 'pramuat.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  // Di monitor yang skalanya beda dari layar utama, Windows membuat jendela sedikit lebih besar dari yang diminta. Tanpa ini ia tumbuh tiap kali dibuka.
  if (a.x !== undefined && a.y !== undefined) jendela.setBounds({ x: a.x, y: a.y, width: a.width, height: a.height });
  if (UJI) {
    jendela.on('show', () => { catatan.tampil++; }); jendela.on('focus', () => { catatan.aktif++; });
    const jaga = () => { if (jendela?.isVisible() && sentuhUtama()) { catatan.menyentuhUtama++; jendela.hide(); } };
    jendela.on('move', jaga); jendela.on('resize', jaga); jendela.on('show', jaga); screen.on('display-removed', () => jendela?.hide()); screen.on('display-metrics-changed', jaga);
  } else if (besar) jendela.maximize();
  const w = jendela.webContents;
  w.setWindowOpenHandler(({ url }) => { bukaTautan(url); return { action: 'deny' }; });
  w.on('will-navigate', (e, url) => { if (!url.startsWith(`${asal}/`)) { e.preventDefault(); bukaTautan(url); } });
  w.on('before-input-event', (e, k) => { if (k.type !== 'keyDown') return; if (k.key === 'F11') { if (!UJI) jendela!.setFullScreen(!jendela!.isFullScreen()); e.preventDefault(); } else if (k.key === 'Escape' && jendela!.isFullScreen()) jendela!.setFullScreen(false); });
  // Gambar 3D yang mogok (misalnya driver diperbarui) dipulihkan sendiri.
  let mogok = 0; w.on('render-process-gone', (_, d) => { if (menutup || d.reason === 'clean-exit') return; if (mogok++ < 3) w.reload(); });
  jendela.once('ready-to-show', tampilkan); jendela.on('close', simpanLetak); jendela.on('closed', () => { jendela = null; });
  await w.loadURL(`${asal}/`);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  pindahData();
  Menu.setApplicationMenu(null);
  app.on('second-instance', () => { if (!jendela) return; if (UJI) { tampilkan(); return; } if (jendela.isMinimized()) jendela.restore(); jendela.show(); jendela.focus(); });
  // Pengaturan layar tersimpan menurut alamat, dan nomor port di dalamnya bisa berganti. Berkas inilah yang berlaku.
  ipcMain.on('setelan:baca', (e) => { e.returnValue = baca<Record<string, string>>(SETELAN) ?? {}; });
  ipcMain.on('setelan:tulis', (_, x: unknown) => { if (x && typeof x === 'object' && Object.values(x).every((v) => typeof v === 'string')) { const t = JSON.stringify(x); if (t.length < 2_000_000) tulis(SETELAN, t); } });
  ipcMain.handle('jendela:atas', (_, x: unknown) => { if (typeof x === 'boolean') { atas = x; if (!UJI) jendela?.setAlwaysOnTop(x); simpanLetak(); } return atas; });
  ipcMain.handle('versi', () => app.getVersion());
  app.whenReady().then(async () => {
    session.defaultSession.setPermissionRequestHandler((_, izin, jawab) => jawab((UJI ? ['clipboard-sanitized-write'] : ['notifications', 'fullscreen', 'clipboard-sanitized-write']).includes(izin)));
    try { await buka(); } catch (e) { console.error(e); if (!UJI) dialog.showErrorBox(app.getName(), `Aplikasi tidak bisa dibuka.\n\n${e instanceof Error ? e.message : e}`); app.exit(1); }
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', (e) => {
    if (menutup || !server) return; e.preventDefault(); menutup = true;
    // Rekaman ditutup rapi dulu, tetapi aplikasi tidak pernah menggantung karenanya.
    void Promise.race([server.tutup(), new Promise((r) => setTimeout(r, 4000))]).catch(() => {}).then(() => app.exit(0));
  });
}
