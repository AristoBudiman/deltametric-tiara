/**
 * Uji installer: pasang versi bernama lama, buka, timpa dengan versi bernama baru selagi terbuka, jalankan, copot. Semuanya senyap (/S), ke folder sementara,
 * dan memakai identitas uji, jadi aplikasi yang dipakai pemakai tidak tersentuh. Buat dulu keduanya:
 *   node desktop/bangun.ts --uji-versi=0.0.1 "--uji-nama=Sektor Uji"   dan   node desktop/bangun.ts --uji-versi=0.0.2 "--uji-nama=DeltaMetric Uji"
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const LAMA = 'Sektor Uji', BARU = 'DeltaMetric Uji', lama = resolve(`uji/sementara/rilis-0.0.1/${LAMA}-Setup-0.0.1.exe`), baru = resolve(`uji/sementara/rilis-0.0.2/${BARU}-Setup-0.0.2.exe`), KE = resolve('uji/sementara/pasang'), EXE_LAMA = join(KE, `${LAMA}.exe`), EXE = join(KE, `${BARU}.exe`), HENTI = resolve('uji/sementara/henti-installer'), DATA = join(process.env.APPDATA!, BARU), TANDA = join(DATA, 'uji-installer.txt');
let gagal = 0; const cek = (n: string, x: unknown, sah: boolean) => { console.log(sah ? 'ok   ' : 'GAGAL', n, JSON.stringify(x)); if (!sah) gagal++; }, tidur = (n: number) => new Promise((r) => setTimeout(r, n));
/** Semua yang perlu diketahui dari Windows dalam satu panggilan; tiap PowerShell yang dibuka memakan hampir satu detik. */
interface Keadaan { proses: number; pintasan: string[]; terdaftar: string[]; versi: string }
const keadaan = (): Keadaan => JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-Command', `$s = New-Object -ComObject WScript.Shell
$p = @(@([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')) | ForEach-Object { Join-Path $_ '${LAMA}.lnk'; Join-Path $_ '${BARU}.lnk' } | Where-Object { Test-Path $_ } | ForEach-Object { $s.CreateShortcut($_).TargetPath })
$t = @(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like '${LAMA}*' -or $_.DisplayName -like '${BARU}*' } | ForEach-Object { $_.DisplayName })
$e = @('${EXE}', '${EXE_LAMA}') | Where-Object { Test-Path $_ } | Select-Object -First 1; $v = if ($e) { (Get-Item $e).VersionInfo.ProductVersion } else { '' }
@{ proses = @(Get-Process '${LAMA}', '${BARU}' -ErrorAction SilentlyContinue).Count; pintasan = $p; terdaftar = $t; versi = $v } | ConvertTo-Json -Compress`], { windowsHide: true }).toString());
const jalan = (exe: string, arg: string) => new Promise<number | null>((r) => spawn(exe, [arg], { windowsVerbatimArguments: true, windowsHide: true, stdio: 'ignore' }).on('exit', r));
const aplikasi = (exe: string, bagian?: string) => { const h = spawnSync(process.execPath, ['alat/desktop/uji-aplikasi.ts', exe, ...(bagian ? [bagian] : [])], { windowsHide: true, encoding: 'utf8', timeout: 120_000 }); const b = h.stdout.split('\n').filter((x) => /^GAGAL/.test(x)); cek(`aplikasi terpasang dijalankan (${bagian ?? 'semua uji'})`, b.length ? b : h.stdout.trim().split('\n').at(-1), h.status === 0); };

const mula = keadaan(); if (mula.proses || mula.terdaftar.length || mula.pintasan.length) { console.error('Sisa uji sebelumnya masih terpasang atau berjalan. Copot dulu lewat uji/sementara/pasang.'); process.exit(2); }
const adaData = existsSync(DATA); rmSync(KE, { recursive: true, force: true }); rmSync(HENTI, { force: true });
const saksi = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'alat/desktop/saksi.ps1', '-Exe', EXE, '-Berhenti', HENTI, '-Nama', [lama, baru].map((x) => basename(x, '.exe')).concat(`Uninstall ${LAMA}`, `Uninstall ${BARU}`, 'Un_A', LAMA).join()], { windowsHide: true }); let kata = ''; saksi.stdout.on('data', (d) => { kata += d; }); const saksiSelesai = new Promise((r) => saksi.on('exit', r)); await tidur(1500);
try {
  let t = Date.now(); cek('pasang versi lama', await jalan(lama, `/S /D=${KE}`), existsSync(EXE_LAMA)); const l1 = (Date.now() - t) / 1000; await tidur(1500); const a = keadaan(); cek('versi, detik', [a.versi, l1], a.versi.startsWith('0.0.1'));
  cek('tidak membuka aplikasi sesudah dipasang', a.proses, a.proses === 0); cek('pintasan di desktop dan Start', a.pintasan, a.pintasan.length === 2 && a.pintasan.every((x) => x.toLowerCase() === EXE_LAMA.toLowerCase())); cek('terdaftar untuk dicopot', a.terdaftar, a.terdaftar.length === 1 && a.terdaftar[0]!.startsWith(LAMA));
  aplikasi(EXE_LAMA, 'port'); mkdirSync(DATA, { recursive: true }); writeFileSync(TANDA, 'data penonton');
  // Aplikasi lama dibiarkan terbuka: installer yang harus menutupnya.
  const buka = spawn(EXE_LAMA, [], { stdio: 'ignore', env: { SystemRoot: process.env.SystemRoot!, windir: process.env.windir!, TEMP: process.env.TEMP!, TMP: process.env.TMP!, APPDATA: process.env.APPDATA!, LOCALAPPDATA: process.env.LOCALAPPDATA!, USERPROFILE: process.env.USERPROFILE!, PATH: `${process.env.SystemRoot}\\System32`, SEKTOR_DATA: resolve('uji/sementara/aplikasi/terbuka'), SEKTOR_PORT: '5320', SEKTOR_UJI: '1' } }); await tidur(4000); cek('aplikasi lama terbuka', keadaan().proses, buka.exitCode === null);
  t = Date.now(); cek('pasang versi baru di atasnya', await jalan(baru, `/S /D=${KE}`), existsSync(EXE)); const l2 = (Date.now() - t) / 1000; await tidur(1500); const b = keadaan(); cek('versi, detik', [b.versi, l2], !!b.versi && b.versi !== a.versi); cek('tidak membuka aplikasi sesudah diperbarui', b.proses, b.proses === 0);
  cek('data penonton selamat', true, readFileSync(TANDA, 'utf8') === 'data penonton'); cek('pintasan tetap dua, satu pendaftaran', [b.pintasan.length, b.terdaftar], b.pintasan.length === 2 && b.pintasan.every((x) => x.toLowerCase() === EXE.toLowerCase()) && b.terdaftar.length === 1 && b.terdaftar[0]!.startsWith(BARU)); cek('tidak ada sisa bernama lama', readdirSync(KE).filter((x) => x.includes(LAMA)), !readdirSync(KE).some((x) => x.includes(LAMA)));
  const salinan = (k: string) => existsSync(join(process.env.LOCALAPPDATA!, `${k}-updater`)); cek('salinan installer lama dibuang', true, !salinan('sektor-uji'));
  aplikasi(EXE);
  await jalan(join(KE, `Uninstall ${BARU}.exe`), '/S'); for (let i = 0; i < 100 && existsSync(EXE); i++) await tidur(200); await tidur(1500); const c = keadaan();
  const sisa = existsSync(KE) ? readdirSync(KE) : []; cek('dicopot bersih', sisa, sisa.length === 0); cek('pintasan dan pendaftaran hilang', [c.pintasan, c.terdaftar], !c.pintasan.length && !c.terdaftar.length); cek('salinan installer ikut dicopot', true, !salinan('deltametric-uji')); cek('data penonton tidak ikut dihapus', true, existsSync(TANDA));
} finally {
  // Hanya tanda uji yang dihapus; folder datanya hanya bila uji ini yang membuatnya dan kini kosong.
  rmSync(TANDA, { force: true }); if (!adaData && existsSync(DATA) && !readdirSync(DATA).length) rmSync(DATA, { recursive: true }); writeFileSync(HENTI, ''); await saksiSelesai; rmSync(HENTI, { force: true });
}
cek(kata.trim(), '', /aktif 0 kali, menyentuh layar utama: *$/.test(kata.trim())); console.log(gagal ? `${gagal} gagal` : 'Semua lolos'); process.exit(gagal ? 1 : 0);
