/**
 * Uji relay di laptop: F1 tiruan -> wrangler dev -> 200 penonton. Kecepatan asli, dipercepat, putus di tengah, penonton yang datang terlambat, dan objek yang dimulai ulang.
 * Pakai: node relay/uji/uji-relay.ts [--penonton=200]. Tidak menghubungi F1 maupun Cloudflare.
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import WebSocket from 'ws';
import { PenjahitLive } from '../../inti/arus-live.ts';
import { uraiBaris, type Pesan } from '../../inti/pesan.ts';
import type { IsiRiwayat, Potret } from '../../inti/potret.ts';
import { Sesi } from '../../inti/sesi.ts';
import { jalankanTiruan } from './f1-tiruan.ts';

const N = Number(process.argv.find((x) => x.startsWith('--penonton='))?.slice(11) ?? 200), R = resolve(import.meta.dirname, '..'), ASAL = 'http://127.0.0.1:5310', U = 'http://127.0.0.1:8787', simpan = mkdtempSync(join(tmpdir(), 'relay-uji-'));
const tidur = (ms: number) => new Promise((r) => setTimeout(r, ms)), tengah = (a: number[], q = 0.5) => [...a].sort((x, y) => x - y)[Math.floor(a.length * q)] ?? NaN;
let gagal = 0; const cek = (n: string, ok: unknown, x: unknown = '') => { if (!ok) gagal++; console.log(`${ok ? 'ok   ' : 'GAGAL'} ${n}`, x); };
let w: ChildProcess;
const nyalakan = async (aktif = '1') => {
  w = spawn(process.execPath, [join(R, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--port', '8787', '--ip', '127.0.0.1', '--persist-to', simpan, '--test-scheduled', '--show-interactive-dev-session=false', '--var', `LIVE_AKTIF:${aktif}`, '--var', `ASAL:${ASAL}`, '--var', `F1_TIRUAN:${ASAL}`, '--var', 'KUNCI_UJI:uji'], { cwd: R, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  let log = ''; w.stdout!.on('data', (d) => { log += d; }); w.stderr!.on('data', (d) => { log += d; }); w.on('exit', () => { if (gagal) console.log(log.split('\n').filter((x) => !/GET \/ws 101/.test(x)).slice(-12).join('\n')); });
  for (let i = 0; i < 120; i++) { if (await fetch(U).then(() => true, () => false)) return; await tidur(250); } throw new Error(`wrangler tidak menyala: ${log.slice(-800)}`);
};
const matikan = async () => { try { execFileSync('taskkill', ['/PID', String(w.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* sudah mati */ } await tidur(1200); };
const cron = () => fetch(`${U}/__scheduled?cron=*/5+*+*+*+*`), ambil = (j: string) => fetch(U + j, { headers: { Origin: ASAL } });

interface Penonton { s: WebSocket; jeda: number[]; isi: number; potret: Potret | null; baris: string[]; jahit: PenjahitLive; celah: number; status: string[]; t0: number; tutup: number }
function datang(): Penonton {
  const s = new WebSocket(U.replace('http', 'ws') + '/ws', { headers: { Origin: ASAL } }), p: Penonton = { s, jeda: [], isi: 0, potret: null, baris: [], jahit: new PenjahitLive(), celah: 0, status: [], t0: performance.now(), tutup: 0 };
  s.on('error', () => {}); s.on('close', (k) => { p.tutup = k; });
  s.on('message', (d, biner) => {
    const kini = Date.now();
    if (biner) { p.potret = JSON.parse(gunzipSync(d as Buffer).toString()) as Potret; p.jahit.potret(p.potret.rangkaian, p.potret.jumlah); p.isi = performance.now() - p.t0; return; }
    const m = JSON.parse(d.toString()); if (m.jenis === 'status') { p.status.push(m.aktif ? m.status.keadaan : 'mati'); return; }
    const x = p.jahit.soket(m.rangkaian, m.dari, m.baris); if (!x) { if (p.potret) p.celah++; return; } p.baris.push(...m.baris.slice(m.baris.length - x.length)); for (const y of x) if (y.jenis === 'ubah') p.jeda.push(kini - y.waktu);
  });
  return p;
}
async function riwayat(): Promise<{ r: IsiRiwayat; baris: string[]; ms: number }> {
  const t = performance.now(), r = await (await ambil('/riwayat')).json() as IsiRiwayat, b = await Promise.all([...r.potongan.map((p) => ambil(`/riwayat/${r.rangkaian}/${p.dari}`).then((x) => x.text())), ambil(`/riwayat/${r.rangkaian}/ekor`).then((x) => x.text())]);
  return { r, baris: b.flatMap((x) => (x ? x.split('\n') : [])), ms: performance.now() - t };
}
const keadaan = (p: Pesan[]) => { const s = new Sesi(); for (const x of p) s.terapkan(x); return s.topik; }, urai = (b: string[]) => b.flatMap((x) => uraiBaris(x) ?? []);
const samakan = (x: any): any => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));

const f1 = await jalankanTiruan({ port: 5310, menit: 40, laju: 1 });
try {
  await nyalakan('0');
  const m = datang(); await tidur(1000); cek('LIVE_AKTIF mati: dijelaskan, lalu ditutup', m.status[0] === 'mati' && m.tutup === 4000, [m.status, m.tutup]); await cron(); await tidur(500); cek('LIVE_AKTIF mati: F1 tidak dihubungi', f1.sambungan === 0); await matikan();
  await nyalakan(); cek('tanpa asal ditolak', (await fetch(`${U}/riwayat`)).status === 403 && (await fetch(`${U}/riwayat`, { headers: { Origin: 'https://lain.example' } })).status === 403);
  const u = await (await fetch(`${U}/uji-f1`, { headers: { 'X-Kunci': 'uji' } })).json() as { diterima: boolean }; cek('uji sambungan F1 satu kali', u.diterima, JSON.stringify(u)); cek('uji F1 tanpa kunci tersembunyi', (await fetch(`${U}/uji-f1`)).status === 404);
  await cron(); await tidur(1500); cek('cron menyambungkan relay', f1.sambungan === 2, f1.sambungan);

  const semua: Penonton[] = []; for (let i = 0; i < N; i++) { semua.push(datang()); if (i % 20 === 19) await tidur(50); } await tidur(1500); for (const p of semua) p.jeda.length = 0; await tidur(12_000);
  const jeda = semua.flatMap((p) => p.jeda), isi = semua.map((p) => p.isi);
  cek(`${N} penonton tersambung dan terisi`, semua.every((p) => p.potret && p.isi > 0), `isi pertama median ${tengah(isi).toFixed(0)} ms, p95 ${tengah(isi, 0.95).toFixed(0)} ms`);
  cek('jeda relay median di bawah 500 ms (kecepatan asli)', tengah(jeda) < 500, `median ${tengah(jeda)} ms, p95 ${tengah(jeda, 0.95)} ms, ${jeda.length} pesan`);
  cek('tidak ada celah', semua.every((p) => !p.celah));
  f1.laju = 20; await tidur(8000); const cepat = semua.flatMap((p) => p.jeda.slice(-200)); cek('dipercepat 20 kali: tetap tanpa celah', semua.every((p) => !p.celah && p.s.readyState === 1), `median ${tengah(cepat)} ms`);
  f1.laju = 1; const lama = f1.sambungan; f1.putuskan(); await tidur(4000); cek('putus di tengah: tersambung lagi sendiri', f1.sambungan === lama + 1 && semua.every((p) => !p.celah), semua[0]!.status.slice(-4));
  const akhir = datang(); await tidur(1200); const r = await riwayat(); cek('penonton yang datang di akhir langsung terisi', akhir.potret, `${akhir.isi.toFixed(0)} ms`);
  cek('riwayat lengkap dan urut', r.baris.length >= akhir.potret!.jumlah && !r.baris.some((b) => !uraiBaris(b)), `${r.baris.length} baris, ${r.r.potongan.length} potongan, ${r.ms.toFixed(0)} ms`);
  const sebagian = keadaan(urai([akhir.potret!.baris])), penuh = keadaan(urai(r.baris.slice(0, akhir.potret!.jumlah))); cek('potret sama dengan riwayat yang digabung', samakan(sebagian) === samakan(penuh), Object.keys(penuh).filter((k) => samakan(penuh[k]) !== samakan(sebagian[k])).join());
  const s0 = semua[0]!, lanjut = urai([s0.potret!.baris, ...s0.baris]), j0 = s0.potret!.jumlah + s0.baris.length, r2 = await riwayat(); cek('penonton lama sama dengan riwayat', j0 <= r2.baris.length && samakan(keadaan(lanjut)) === samakan(keadaan(urai(r2.baris.slice(0, j0)))));
  await tidur(10_500); const sebelum = (await riwayat()).baris.length; await matikan(); cek('penonton diputus saat relay mati', semua.every((p) => p.s.readyState !== 1)); await nyalakan(); const t0 = Date.now(); await cron(); await tidur(1500);
  const pulih = datang(); await tidur(1200); const r3 = await riwayat(); cek('objek dimulai ulang: rangkaian dan riwayatnya kembali', pulih.potret?.rangkaian === r2.r.rangkaian && r3.baris.length >= sebelum * 0.9, `${sebelum} -> ${r3.baris.length} baris, ${Date.now() - t0} ms`);
  cek('sesudah dimulai ulang, potret tetap sama dengan riwayat', samakan(keadaan(urai([pulih.potret!.baris]))) === samakan(keadaan(urai(r3.baris.slice(0, pulih.potret!.jumlah)))));
  pulih.s.send('halo'); await tidur(300); cek('penonton yang mengirim diputus', pulih.tutup === 1008, pulih.tutup);
} catch (e) { gagal++; console.error(e); } finally { await matikan(); f1.tutup(); try { rmSync(simpan, { recursive: true, force: true }); } catch { /* masih dipegang sebentar */ } }
console.log(gagal ? `${gagal} gagal` : 'Semua lolos'); process.exit(gagal ? 1 : 0);
