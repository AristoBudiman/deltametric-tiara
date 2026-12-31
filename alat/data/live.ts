/** Sambung ke aliran F1, rekam, dan cetak keadaannya. Pakai: node alat/data/live.ts [detik] */
import { klasemen } from '../../inti/klasemen.ts';
import { Sesi } from '../../inti/sesi.ts';
import { SambunganF1 } from '../../inti/sumber/f1.ts';
import { lingkunganNode } from '../../server/f1.ts';
import { Perekam } from '../../server/rekaman.ts';

const lama = Number(process.argv[2] ?? 20);
const sesi = new Sesi(), perekam = new Perekam('data/rekaman');
await perekam.rapikan();
const s = new SambunganF1(lingkunganNode, (pesan) => {
  void perekam.tulis(pesan);
  for (const p of pesan) {
    sesi.terapkan(p);
    if (p.jenis === 'awal') console.log('topik terisi:', Object.keys(p.topik).join(' '));
  }
}, (x) => console.log(new Date().toISOString().slice(11, 19), JSON.stringify(x)));
s.mulai();
setTimeout(async () => {
  s.berhenti();
  await perekam.tutup();
  const i = sesi.topik.SessionInfo;
  console.log(i?.Meeting?.Name, i?.Name, '| status', sesi.statusSesi, '| rekaman', (await perekam.daftar()).length);
  for (const b of klasemen(sesi).slice(0, 5)) console.log(b.posisi, b.kode, b.lap, JSON.stringify(b.gap), b.ban, b.umurBan, b.jumlahStop, b.status);
}, lama * 1000);
