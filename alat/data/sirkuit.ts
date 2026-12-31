/**
 * Bangun berkas sirkuit ke aset/sirkuit/ dari GPS balapan terakhir di tiap sirkuit.
 * Pakai: node alat/data/sirkuit.ts [circuit_key ...] [--letak: hanya mengisi lintang dan bujur]   (tanpa argumen: kalender 2027 dan semua sirkuit sejak 2023)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { JejakGps } from '../../inti/jejak.ts';
import { lapBersih, lewatPit } from '../../inti/lap-bersih.ts';
import { bangunSirkuit, Lintasan, ringkas, type BerkasSirkuit, type HasilBentuk } from '../../inti/lintasan.ts';
import { cocokkan, dariPeta, keMeter } from '../../inti/peta.ts';
import { OpenF1, type LokasiOF1, type SesiOF1 } from '../../inti/sumber/openf1.ts';
import { pengunduh } from '../../server/unduh.ts';
import { HAK_DEM, ketinggian } from './ketinggian.ts';

const PETA = 'https://raw.githubusercontent.com/bacinger/f1-circuits/master/f1-circuits.geojson';
/** Kunci sirkuit F1 ke kode di bacinger/f1-circuits (MIT). */
const KODE: Record<number, string> = {
  2: 'gb-1948', 4: 'hu-1986', 6: 'it-1953', 7: 'be-1925', 9: 'us-2012', 10: 'au-1953', 12: 'my-1999', 14: 'br-1940', 15: 'es-1991', 19: 'at-1969',
  22: 'mc-1929', 23: 'ca-1978', 39: 'it-1922', 46: 'jp-1962', 49: 'cn-2004', 55: 'nl-1948', 59: 'tr-2005', 61: 'sg-2008', 63: 'bh-2002', 65: 'mx-1962',
  70: 'ae-2009', 144: 'az-2016', 147: 'pt-2008', 149: 'sa-2021', 150: 'qa-2004', 151: 'us-2022', 152: 'us-2023', 153: 'es-2026',
};
const JENDELA = 600_000;

const ambil = pengunduh('data/unduhan'), api = new OpenF1(ambil);
const peta = (await ambil<{ features: { properties: { id: string; length: number }; geometry: { coordinates: number[][] } }[] }>(PETA, { segar: 30 * 86_400_000 })).isi.features;
const tahun = [2027, 2026, 2025, 2024, 2023];
const semua = (await Promise.all(tahun.map((t) => api.daftarSesi(t)))).flat();
const balapan = semua.filter((s) => s.session_name === 'Race' && !s.is_cancelled);
const minta = process.argv.slice(2).filter((x) => !x.startsWith('--')).map(Number);
const kunci = minta.length ? minta : [...new Set(balapan.map((s) => s.circuit_key))];
mkdirSync('aset/sirkuit', { recursive: true });

/** Jendela 10 menit yang memuat paling banyak contoh. */
function jendela(waktu: number[], jumlah: number, bukan: number[] = []): number[] {
  const n = new Map<number, number>();
  for (const t of waktu) { const k = Math.floor(t / JENDELA) * JENDELA; n.set(k, (n.get(k) ?? 0) + 1); }
  return [...n].filter(([k]) => !bukan.includes(k)).sort((a, b) => b[1] - a[1]).slice(0, jumlah).map(([k]) => k);
}

/** Tengah peta terbuka, sampai sekitar 100 meter. */
const letak = (p: (typeof peta)[number]): [number, number] => { const c = p.geometry.coordinates, t = (i: number) => Math.round((c.reduce((a, q) => a + q[i]!, 0) / c.length) * 1000) / 1000; return [t(1), t(0)]; };
if (process.argv.includes('--letak')) { for (const [k, id] of Object.entries(KODE)) { const f = `aset/sirkuit/${k}.json`, p = peta.find((x) => x.properties.id === id); if (p) try { const b = JSON.parse(readFileSync(f, 'utf8')) as BerkasSirkuit; b.letak = letak(p); writeFileSync(f, `${JSON.stringify(b)}\n`); console.log(b.nama, b.letak); } catch { /* belum ada */ } } process.exit(0); }

async function satu(k: number): Promise<string> {
  const p = peta.find((f) => f.properties.id === KODE[k]);
  const calon = balapan.filter((s) => s.circuit_key === k);
  const rujuk = calon[0]!, lampau = calon.filter((s) => Date.parse(s.date_end) < Date.now() - 86_400_000);
  const identitas = (s: SesiOF1) => ({ kunci: k, nama: s.circuit_short_name, tempat: s.location });
  // GPS satu balapan bisa cacat. Bila jalur pit atau lap bersihnya kurang, balapan tahun sebelumnya dicoba.
  let cadangan: { h: HasilBentuk; s: SesiOF1 } | null = null;
  for (const s of lampau) {
    const { lap, pit } = await api.lapDanPit(s);
    const bersih = lapBersih({ lap, pit }), lewat = lewatPit({ pit });
    if (bersih.length < 40) continue;
    const w = jendela(bersih.map((l) => (l.mulai + l.selesai) / 2), 2);
    w.push(...jendela(lewat.map((x) => x.masuk), 1, w));
    const potongan: LokasiOF1[][] = [];
    for (const t of w) for await (const x of api.lokasi(s, t, t + JENDELA)) potongan.push(x);
    const gps = new JejakGps(potongan), ada = (m: string, a: number, b: number) => gps.titik(m, a) && gps.titik(m, b);
    const h = bangunSirkuit({ ...identitas(rujuk), sumber: { jenis: 'gps', keterangan: `GPS mobil, ${s.location} ${s.year}, OpenF1 (CC BY-NC-SA 4.0)`, tahun: s.year, sesi: s.session_key } },
      gps, bersih.filter((l) => ada(l.mobil, l.mulai, l.selesai)).slice(0, 160), lewat.filter((x) => ada(x.mobil, x.masuk, x.keluar)));
    if (h?.berkas.pit && h.lapDipakai >= 30) { cadangan = { h, s }; break; }
    if (h && !cadangan) cadangan = { h, s };
  }
  if (cadangan) {
    const { h, s } = cadangan;
    let berkas = h.berkas, catatan = 'tanpa peta';
    if (p) {
      const c = cocokkan(new Lintasan(berkas), keMeter(p.geometry.coordinates));
      if (c.simpangan < 60) berkas = { ...berkas, utara: c.utara }; berkas.letak = letak(p);
      catatan = `peta: meleset ${c.simpangan.toFixed(1)} m, ${c.searah ? 'searah' : 'BERLAWANAN'}, awal ${c.geser.toFixed(0)}, panjang resmi ${p.properties.length}`;
    }
    // Letak mini-sektor yang pernah dipelajari dari aliran asli tidak boleh hilang saat berkasnya dibangun ulang.
    try { const lalu = JSON.parse(readFileSync(`aset/sirkuit/${k}.json`, 'utf8')) as BerkasSirkuit; berkas.mini = lalu.mini; if (lalu.tikungan) berkas.tikungan = lalu.tikungan; } catch { /* belum ada */ }
    writeFileSync(`aset/sirkuit/${k}.json`, `${JSON.stringify(ringkas(berkas))}\n`);
    const z = berkas.z;
    return `${k} ${berkas.nama} ${s.year}: ${berkas.panjang.toFixed(0)} m, ${h.lapDipakai} lap, simpangan ${h.simpangan.median.toFixed(2)}/${h.simpangan.p95.toFixed(2)}, naik-turun ${(Math.max(...z) - Math.min(...z)).toFixed(0)} m, lap ${berkas.lap!.toFixed(1)}, pit ${berkas.pit ? `${berkas.pit.x.length} titik ${berkas.pit.lama.toFixed(1)} dtk` : 'TIDAK ADA'}; ${catatan}`;
  }
  if (!p) return `${k} ${rujuk.circuit_short_name}: TIDAK ADA DATA`;
  const b = dariPeta({ ...identitas(rujuk), sumber: { jenis: 'peta', keterangan: 'Peta 2D bacinger/f1-circuits (MIT), tanpa ketinggian. Dibangun ulang dari GPS setelah sesi pertama di sini.', tahun: null, sesi: null } }, keMeter(p.geometry.coordinates));
  b.letak = letak(p);
  try {
    b.z = await ketinggian(p.geometry.coordinates[0]!, b.x, b.y, b.panjang / b.x.length);
    b.sumber.keterangan = `Peta 2D bacinger/f1-circuits (MIT). ${HAK_DEM}. Dibangun ulang dari GPS setelah sesi pertama di sini.`;
  } catch (e) { console.error(`${k}: ketinggian tidak didapat:`, e); }
  writeFileSync(`aset/sirkuit/${k}.json`, `${JSON.stringify(ringkas(b))}\n`);
  return `${k} ${b.nama}: DARI PETA, naik-turun ${Math.max(...b.z).toFixed(0)} m, ${b.panjang.toFixed(0)} m (resmi ${p.properties.length}), lap hitungan ${b.lap!.toFixed(1)}`;
}

// Beberapa sekaligus supaya antrean unduhan selalu terisi; batas permintaannya tetap dijaga pengunduh.
const antre = [...kunci];
await Promise.all([0, 1, 2].map(async () => {
  for (let k; (k = antre.shift()) !== undefined;) console.log(await satu(k).catch((e) => `${k} GAGAL ${e?.stack ?? e}`));
}));
