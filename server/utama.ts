/** Menjalankan semuanya tanpa Electron: node server/utama.ts [--live] [--port=5291] [--hp]   (butuh `npm run build` lebih dulu) */
import { sesiSekitar } from '../inti/jadwal.ts';
import { SambunganF1 } from '../inti/sumber/f1.ts';
import { OpenF1 } from '../inti/sumber/openf1.ts';
import { Jolpica } from '../inti/sumber/jolpica.ts';
import { Arsip, prakiraanSirkuit } from './arsip.ts';
import { lingkunganNode } from './f1.ts';
import { RiwayatLive, ServerLayar } from './layar.ts';
import { LogoTim } from './logo.ts';
import { Perekam } from './rekaman.ts';
import { pengunduh } from './unduh.ts';

export interface OpsiJalan { web: string; data: string; port?: number; /** Tersambung terus, bukan hanya di sekitar jadwal. */ selalu?: boolean }

export async function jalankan(o: OpsiJalan) {
  const riwayat = new RiwayatLive(), perekam = new Perekam(`${o.data}/rekaman`);
  await perekam.rapikan().catch((e) => console.error('rekaman:', e));
  const ambil = pengunduh(`${o.data}/unduhan`), jolpica = new Jolpica(ambil), api = new OpenF1(ambil), arsip = new Arsip(api, `${o.web}/sirkuit`, `${o.data}/jejak`);
  const layar = new ServerLayar({ web: o.web, riwayat, perekam, musim: (t) => jolpica.musim(t), logo: new LogoTim(`${o.data}/logo-tim`), arsip, prakiraan: prakiraanSirkuit(ambil, `${o.web}/sirkuit`), ...(o.port ? { port: o.port } : {}) });
  await layar.mulai();
  const f1 = new SambunganF1(lingkunganNode, (p) => { riwayat.tambah(p); perekam.tulis(p).catch((e) => console.error('rekaman:', e)); }, (s) => riwayat.setelStatus(s));
  /** Hanya tersambung di sekitar jadwal sesi. Bila jadwal tidak bisa diambil, tidak menyambung dan dicoba lagi. */
  const periksa = async () => {
    let perlu = !!o.selalu;
    if (!perlu) try {
      const s = (await api.daftarSesi(new Date().getUTCFullYear())).filter((x) => !x.is_cancelled).map((x) => ({ mulai: Date.parse(x.date_start), akhir: Date.parse(x.date_end) }));
      perlu = !!sesiSekitar(s, Date.now());
    } catch (e) { console.error('jadwal:', e); if (f1.status.keadaan !== 'putus') return; }
    if (perlu) f1.mulai(); else if (f1.status.keadaan !== 'putus') { f1.berhenti(); await perekam.tutup(); }
  };
  void periksa();
  // OpenF1 tertutup saat sesi live, jadi hasil terakhir dan poin musim diambil jauh sebelumnya.
  const siapkan = () => { const t = new Date().getUTCFullYear(); void arsip.siapkan().catch((e) => console.error('arsip:', e)); for (const x of [t - 1, t]) void jolpica.musim(x).catch((e) => console.error('musim:', e)); };
  siapkan(); const harian = setInterval(siapkan, 3 * 3_600_000);
  const jam = setInterval(() => void periksa(), 60_000);
  return { layar, async tutup() { clearInterval(jam); clearInterval(harian); f1.berhenti(); await perekam.tutup(); await layar.tutup(); } };
}

if (import.meta.main) {
  const ada = (n: string) => process.argv.includes(n), port = Number(process.argv.find((a) => a.startsWith('--port='))?.slice(7) ?? 5291);
  const j = await jalankan({ web: 'dist/web', data: 'data', port, selalu: ada('--live') });
  console.log(`Buka http://localhost:${j.layar.port}/`);
  if (ada('--hp')) console.log('HP:', (await j.layar.bukaHp()).alamat.join('  '));
  process.once('SIGINT', () => void j.tutup().then(() => process.exit(0)));
}
