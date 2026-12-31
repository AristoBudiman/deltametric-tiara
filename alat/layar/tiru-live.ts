/**
 * Server sungguhan dengan aliran tiruan dari sebuah rekaman, untuk menguji jalur live tanpa menunggu sesi.
 * Pakai: node alat/layar/tiru-live.ts [--menit=60] [--port=5292] [--laju=1] [--rekaman=<berkas>] [--hp]   (butuh `npm run build`)
 * Tekan Enter di masukan: "diam", "jalan", "putus", "sesi" (sesi baru dengan nomor lain).
 */
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { gunzipSync } from 'node:zlib';
import { waktuPesan } from '../../inti/pemutar.ts';
import { uraiBaris, type Pesan } from '../../inti/pesan.ts';
import { RiwayatLive, ServerLayar } from '../../server/layar.ts';
import { Perekam } from '../../server/rekaman.ts';

const nilai = (n: string, a: string) => process.argv.find((x) => x.startsWith(`--${n}=`))?.slice(n.length + 3) ?? a;
const berkas = nilai('rekaman', 'uji/rekaman/sao-paulo-2026-race.jsonl.gz'), laju = Number(nilai('laju', '1'));
const pesan: Pesan[] = gunzipSync(readFileSync(berkas)).toString('utf8').split('\n').flatMap((b) => uraiBaris(b) ?? []);
const riwayat = new RiwayatLive(), layar = new ServerLayar({ web: 'dist/web', riwayat, perekam: new Perekam('uji/sementara/rekaman-tiru'), port: Number(nilai('port', '5292')) });
const ubah = pesan.filter((p) => p.jenis === 'ubah'), awal = pesan.find((p) => p.jenis === 'awal')!, mulai = waktuPesan(ubah[0]!), dari = mulai + Number(nilai('menit', '60')) * 60_000;
let i = pesan.findIndex((p) => p.jenis === 'ubah' && p.waktu > dari), t = dari, lalu = Date.now(), diam = false;
riwayat.tambah(pesan.slice(0, i)); riwayat.setelStatus({ keadaan: 'tersambung', sejak: Date.now() });
console.log(`http://localhost:${await layar.mulai()}/`); if (process.argv.includes('--hp')) console.log((await layar.bukaHp()).alamat.join(' '));
const jam = setInterval(() => {
  const kini = Date.now(); if (!diam) t += (kini - lalu) * laju; lalu = kini; const a = i; if (diam) return;
  while (i < pesan.length && waktuPesan(pesan[i]!) <= t) i++; if (i > a) riwayat.tambah(pesan.slice(a, i));
}, 100);
createInterface({ input: process.stdin }).on('line', (b) => {
  if (b === 'diam') diam = true; if (b === 'jalan') { diam = false; riwayat.setelStatus({ keadaan: 'tersambung', sejak: Date.now() }); }
  if (b === 'putus') { diam = true; riwayat.setelStatus({ keadaan: 'menunggu', alasan: 'uji', cobaLagi: Date.now() + 5000 }); }
  if (b === 'sesi') { const topik = structuredClone(awal.jenis === 'awal' ? awal.topik : {}); topik.SessionInfo.Key = 999; riwayat.tambah([{ jenis: 'awal', terima: t, topik }]); }
  if (b === 'tutup') { clearInterval(jam); void layar.tutup().then(() => process.exit(0)); }
});
