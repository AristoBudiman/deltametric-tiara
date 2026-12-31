/**
 * Ukur taksiran posisi terhadap GPS OpenF1 pada rekaman asli São Paulo 2026.
 * Pakai: node alat/data/ukur-posisi.ts [berkas sirkuit] [--rinci] [--simpan] [--hanya=0,1]
 * Enam cara diukur berurutan; `--hanya` memilih sebagian supaya bisa dijalankan paralel.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { JejakGps } from '../../inti/jejak.ts';
import { klasemen } from '../../inti/klasemen.ts';
import { Lintasan, selisihLingkar, type BerkasSirkuit } from '../../inti/lintasan.ts';
import { Gerak, Penaksir, selaraskan } from '../../inti/penaksir.ts';
import { uraiBaris, type Pesan } from '../../inti/pesan.ts';
import { Sesi } from '../../inti/sesi.ts';
import { OpenF1, type BahanSesi, type LokasiOF1 } from '../../inti/sumber/openf1.ts';
import { pengunduh } from '../../server/unduh.ts';

const berkas: BerkasSirkuit = JSON.parse(readFileSync(process.argv.slice(2).find((a) => a.endsWith('.json')) ?? 'aset/sirkuit/14.json', 'utf8'));
const rinci = process.argv.includes('--rinci');
const buka = (n: string) => gunzipSync(readFileSync(n)).toString('utf8');
const { sesi: info }: BahanSesi = JSON.parse(buka('uji/bahan/race-sao-paulo.json.gz'));
const pesan: Pesan[] = buka('uji/rekaman/sao-paulo-2026-race.jsonl.gz').split('\n').flatMap((l) => uraiBaris(l) ?? []);
const ubah = pesan.filter((p) => p.jenis === 'ubah');
const mulai = ubah[0]!.waktu, akhir = ubah.at(-1)!.waktu;

const api = new OpenF1(pengunduh('data/unduhan')), potongan: LokasiOF1[][] = [];
for await (const p of api.lokasi(info, Date.parse('2026-11-08T17:00:00Z'), Date.parse('2026-11-08T18:50:00Z'))) potongan.push(p);
const gps = new JejakGps(potongan);
const L = new Lintasan(berkas);

interface Galat { t: number; m: string; e: number; kuning: boolean; pit: boolean; resmi: boolean }
/** `maju`: penaksir sudah mendengar kabar sekian milidetik lebih awal daripada layar, seperti pada tunda siaran. */
function ukur(p: Penaksir, maju: number, halus: boolean, beda = false): Galat[] {
  const depan = new Sesi(), layar = new Sesi(), hasil: Galat[] = [], gerak = new Map<string, Gerak>(), dekat = new Map<string, number>();
  let i = 0, j = 0;
  const jalan = (s: Sesi, k: number, sampai: number, dengar: boolean) => {
    while (k < pesan.length && (pesan[k]!.jenis === 'awal' || (pesan[k] as { waktu: number }).waktu <= sampai)) {
      const e = s.terapkan(pesan[k++]!);
      if (dengar) p.kejadian(e, s);
    }
    return k;
  };
  const langkah = halus ? 100 : 500;
  for (let t = mulai, n = 0; t < akhir; t += langkah, n++) {
    i = jalan(depan, i, t + maju, true); j = jalan(layar, j, t, false);
    const S = new Map<string, number>(), yakin = new Map<string, number>();
    for (const m of layar.mobil) {
      const x = p.taksir(m, t);
      if (!x) continue;
      let s = x.S;
      if (halus) { let g = gerak.get(m); if (!g) gerak.set(m, (g = new Gerak(L))); s = g.maju(s, t); }
      S.set(m, s); yakin.set(m, x.yakin);
    }
    if (halus && n % 5) continue;
    if (beda) selaraskan(klasemen(layar).filter((b) => b.status === 'lintasan').map((b) => b.nomor), S);
    for (const [m, s] of S) {
      const q = gps.titik(m, t), b = layar.baris[m];
      if (!q || !yakin.get(m) || b?.Retired || b?.Stopped) continue;
      const d = dekat.get(m), r = d === undefined ? L.proyeksi(q.x, q.y) : L.proyeksi(q.x, q.y, d);
      const benar = r.jarak > 60 ? L.proyeksi(q.x, q.y) : r;
      dekat.set(m, benar.s);
      hasil.push({ t, m, e: selisihLingkar(s, benar.s, L.panjang), kuning: layar.statusLintasan !== '1', pit: !!b?.InPit, resmi: Number(b?.NumberOfLaps) < 71 });
    }
  }
  return hasil;
}

function lapor(nama: string, g: Galat[]) {
  const a = g.map((x) => Math.abs(x.e)).sort((x, y) => x - y), q = (p: number) => a[Math.min(a.length - 1, Math.floor(a.length * p))]?.toFixed(1);
  console.log(nama.padEnd(44), 'n', String(a.length).padStart(6), ' median', q(0.5), ' p95', q(0.95), ' p99', q(0.99), ' maks', q(1));
}
const jalan = (g: Galat[]) => g.filter((x) => !x.pit && x.resmi);
const kosong = () => new Lintasan({ ...berkas, mini: null });

const bagian: Record<string, () => Galat[]> = {
  '3 titik, langsung': () => ukur(new Penaksir(L, { tigaTitik: true }), 0, false),
  'mini-sektor, langsung': () => ukur(new Penaksir(L), 0, false),
  'mini-sektor, langsung, letak belum dikenal': () => ukur(new Penaksir(kosong()), 0, false),
  'mini-sektor, dihaluskan untuk layar': () => ukur(new Penaksir(L), 0, true),
  'mini-sektor, dihaluskan dan diselaraskan': () => ukur(new Penaksir(L), 0, true, true),
  'mini-sektor, siaran ditunda 10 detik': () => ukur(new Penaksir(L), 10_000, false),
};
const hanya = process.argv.find((a) => a.startsWith('--hanya='))?.slice(8).split(',').map(Number);
for (const [i, [nama, f]] of Object.entries(bagian).entries()) {
  if (hanya && !hanya.includes(i)) continue;
  const g = f();
  lapor(nama, jalan(g));
  if (nama === 'mini-sektor, langsung') lapor('  di pit lane', g.filter((x) => x.pit));
  if (rinci && nama === 'mini-sektor, langsung') {
    const x = jalan(g);
    console.log('  rata-rata bertanda', (x.reduce((n, y) => n + y.e, 0) / x.length).toFixed(1));
    const per = new Map<string, number>();
    for (const y of x) if (Math.abs(y.e) > 150) { const k = `${new Date(y.t).toISOString().slice(11, 16)} ${y.m}`; per.set(k, (per.get(k) ?? 0) + 1); }
    console.log([...per].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, n]) => `${k}:${n}`).join('  '));
  }
}
const p = new Penaksir(kosong()), s = new Sesi();
for (const x of pesan) p.kejadian(s.terapkan(x), s);
const letak = p.mini.terpelajari()?.map((x) => x.map((v) => Math.round(v * 10) / 10)) ?? null;
console.log('letak terpelajari', JSON.stringify(letak));
if (process.argv.includes('--simpan') && letak) writeFileSync('aset/sirkuit/14.json', `${JSON.stringify({ ...berkas, mini: letak })}\n`);
