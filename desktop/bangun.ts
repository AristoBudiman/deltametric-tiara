/**
 * Merakit aplikasi ke dist/app lalu membuat installer di rilis/. Pakai: node desktop/bangun.ts [--folder]
 * --folder: tanpa installer, hanya aplikasi yang siap dijalankan di rilis/win-unpacked.
 * --uji-versi=0.2.0 --uji-nama="Sektor Uji": installer bernomor dan bernama lain di uji/sementara/rilis-0.2.0, untuk menguji pembaruan dan pergantian nama.
 *   Identitasnya bagi Windows selalu berbeda, jadi aplikasi yang sungguhan dipakai pemakai tidak tersentuh. Memakai dist/web yang sudah ada.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { build as bangunInstaller, Platform } from 'electron-builder';
import { build } from 'vite';

const ujiVersi = process.argv.find((a) => a.startsWith('--uji-versi='))?.slice(12);
const ujiNama = process.argv.find((a) => a.startsWith('--uji-nama='))?.slice(11); if (!!ujiVersi !== !!ujiNama) throw new Error('--uji-versi dan --uji-nama dipakai berpasangan');
const akar = resolve(import.meta.dirname, '..'), APP = resolve(akar, ujiVersi ? `dist/app-${ujiVersi}` : 'dist/app'), KELUAR = resolve(akar, ujiVersi ? `uji/sementara/rilis-${ujiVersi}` : 'rilis'), paket = JSON.parse(readFileSync(resolve(akar, 'package.json'), 'utf8')), merek = JSON.parse(readFileSync(resolve(akar, 'aplikasi.json'), 'utf8')) as { nama: string; kunci: string; kunciLama: string[] }, nama = ujiNama ?? merek.nama, kunci = ujiNama ? ujiNama.toLowerCase().replaceAll(' ', '-') : merek.kunci;
if (!ujiVersi) await build({ configFile: resolve(akar, 'web/vite.config.ts'), logLevel: 'warn' });
rmSync(APP, { recursive: true, force: true }); mkdirSync(APP, { recursive: true });
/** Logo milik pemakai dan bahan mentah tidak pernah ikut dibagikan. */
const TERLARANG = /^(logo-tim|mentah|tema\.json)$/;
cpSync(resolve(akar, 'dist/web'), resolve(APP, 'web'), { recursive: true, filter: (x) => !relative(resolve(akar, 'dist/web'), x).split(sep).some((y) => TERLARANG.test(y)) });
for (const [masuk, keluar, format] of [['desktop/utama.ts', 'utama.js', 'es'], ['desktop/pramuat.ts', 'pramuat.cjs', 'cjs']] as const)
  await build({ root: akar, configFile: false, logLevel: 'warn', publicDir: false, define: { 'import.meta.main': 'false' }, ssr: { noExternal: true, external: ['electron'] }, build: { ssr: resolve(akar, masuk), outDir: APP, emptyOutDir: false, target: 'node22', minify: false, rollupOptions: { external: ['electron', 'bufferutil', 'utf-8-validate'], output: { format, entryFileNames: keluar } } } });
writeFileSync(resolve(APP, 'package.json'), JSON.stringify({ name: kunci, productName: nama, version: ujiVersi ?? paket.version, type: 'module', main: 'utama.js', description: `${nama}: live timing dengan lintasan 3D`, author: 'Tiara' }));
// Installer menyimpan salinan dirinya di <kunci>-updater. Yang bernama lama dibuang saat memasang, yang ini saat dicopot; bukan data penonton.
const NSH = `${APP}.nsh`, buang = (k: string) => `  RMDir /r "$LOCALAPPDATA\\${k}-updater"\n`;
writeFileSync(NSH, `!macro customInstall\n${(ujiNama ? ['sektor-uji'] : merek.kunciLama).filter((k) => k !== kunci).map(buang).join('')}!macroend\n!macro customUnInstall\n  \${ifNot} \${isUpdated}\n  ${buang(kunci)}  \${endIf}\n!macroend\n`);
await bangunInstaller({
  targets: Platform.WINDOWS.createTarget(process.argv.includes('--folder') ? 'dir' : 'nsis'),
  config: {
    // Tetap sama walau namanya berganti: dari sinilah Windows tahu bahwa ini pembaruan, bukan aplikasi kedua.
    appId: ujiNama ? 'id.sektor.uji' : 'id.sektor.app', productName: nama, directories: { app: APP, output: KELUAR, buildResources: resolve(akar, 'desktop') }, electronVersion: JSON.parse(readFileSync(resolve(akar, 'node_modules/electron/package.json'), 'utf8')).version,
    files: ['**/*', '!**/node_modules/**'], asar: true, extraFiles: [{ from: resolve(akar, 'docs/LISENSI.md'), to: 'LISENSI.md' }], npmRebuild: false, publish: null, electronLanguages: ['id', 'en-US'], compression: 'normal',
    win: { icon: resolve(akar, 'aset/merek/ikon.ico'), artifactName: '${productName}-Setup-${version}.${ext}' },
    // Per pengguna, tanpa admin. Data penonton di AppData tidak dihapus saat dicopot kecuali diminta.
    nsis: { include: NSH, oneClick: true, perMachine: false, allowElevation: false, createDesktopShortcut: true, createStartMenuShortcut: true, shortcutName: nama, runAfterFinish: true, deleteAppDataOnUninstall: false, language: '1057', installerLanguages: ['id_ID'] },
  },
});
