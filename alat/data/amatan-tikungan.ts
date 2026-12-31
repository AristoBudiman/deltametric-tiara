/**
 * Kumpulkan letak tikungan bernomor dari pesan Race Control: "TRACK LIMITS AT TURN 12 LAP 6 16:33:28" menyebut nomor resmi dan jamnya,
 * dan GPS mobil itu pada jam tersebut menunjukkan tempatnya. Hasil mentahnya di data/amatan-tikungan.json; `tikungan.ts` yang mengolahnya.
 * Pakai: node alat/data/amatan-tikungan.ts [circuit_key ...]
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { JejakGps } from '../../inti/jejak.ts';
import { Lintasan, type BerkasSirkuit } from '../../inti/lintasan.ts';
import { OpenF1, type LokasiOF1, type RaceControlOF1, type SesiOF1 } from '../../inti/sumber/openf1.ts';
import { pengunduh } from '../../server/unduh.ts';

const CONTOH = 4, ambil = pengunduh('data/unduhan'), api = new OpenF1(ambil), D = 'https://api.openf1.org/v1', BERKAS = 'data/amatan-tikungan.json';
type Amatan = Record<string, { no: number; s: number; jarak: number; sesi: number }[]>;
let hasil: Amatan = {}; try { hasil = JSON.parse(readFileSync(BERKAS, 'utf8')); } catch { /* baru */ }
const minta = process.argv.slice(2), sesi = (await Promise.all([2026, 2025, 2024, 2023].map((t) => api.daftarSesi(t)))).flat().filter((s) => !s.is_cancelled && Date.parse(s.date_end) < Date.now() - 86_400_000);
const larik = async <T>(url: string) => { const { isi } = await ambil<unknown>(url, { segar: Infinity }); return Array.isArray(isi) ? isi as T[] : []; };
const POLA = /^CAR (\d+) \([A-Z]{3}\) .*TRACK LIMITS AT TURN (\d+) LAP \d+ (\d\d):(\d\d):(\d\d)/;

async function satu(k: string): Promise<string> {
  const b = JSON.parse(readFileSync(`aset/sirkuit/${k}.json`, 'utf8')) as BerkasSirkuit; if (b.sumber.jenis !== 'gps') return `${k} tanpa GPS`;
  const l = new Lintasan(b), /* Tes pramusim tidak punya pesan track limits, jadi hanya akhir pekan balapan. */ pertemuan = [...new Set(sesi.filter((s) => s.circuit_key === b.kunci && s.session_name === 'Race').map((s) => s.meeting_key))].slice(0, 3), calon = new Map<number, { s: SesiOF1; m: number; t: number }[]>();
  for (const p of pertemuan) for (const x of await larik<RaceControlOF1 & { session_key: number }>(`${D}/race_control?meeting_key=${p}`)) {
    const m = POLA.exec(x.message ?? ''), s = sesi.find((y) => y.session_key === x.session_key); if (!m || !s) continue;
    // Jam di pesan adalah jam setempat; tanggalnya dari waktu pesan itu sendiri.
    const g = /^(-?)(\d+):(\d+)/.exec(s.gmt_offset)!, geser = (g[1] ? -1 : 1) * (Number(g[2]) * 60 + Number(g[3])) * 60_000, tiba = Date.parse(x.date), hari = Math.floor((tiba + geser) / 86_400_000) * 86_400_000;
    let t = hari + ((Number(m[3]) * 60 + Number(m[4])) * 60 + Number(m[5])) * 1000 - geser; if (t > tiba + 60_000) t -= 86_400_000;
    if (tiba - t < 30 * 60_000) calon.set(Number(m[2]), [...(calon.get(Number(m[2])) ?? []), { s, m: Number(m[1]), t }]);
  }
  const h: Amatan[string] = [];
  await Promise.all([...calon].map(async ([no, c]) => { for (let i = 0; i < Math.min(CONTOH, c.length); i++) {
    const { s, m, t } = c[Math.floor((i * c.length) / Math.min(CONTOH, c.length))]!, iso = (x: number) => new Date(x).toISOString().slice(0, 23);
    const r = await larik<LokasiOF1>(`${D}/location?session_key=${s.session_key}&driver_number=${m}&date>=${iso(t - 1500)}&date<=${iso(t + 2500)}`), p = new JejakGps([r]).titik(String(m), t + 500); if (!p) continue;
    const q = l.proyeksi(p.x, p.y); h.push({ no, s: Math.round(q.s), jarak: Math.round(q.jarak), sesi: s.session_key });
  } }));
  hasil[k] = h.sort((a, c) => a.no - c.no || a.s - c.s); mkdirSync('data', { recursive: true }); writeFileSync(BERKAS, JSON.stringify(hasil));
  return `${k} ${b.nama}: ${[...calon.keys()].sort((a, c) => a - c).map((n) => `T${n} ${h.filter((x) => x.no === n).map((x) => x.s).join('/')}`).join(', ')}`;
}
const antre = minta.length ? minta : readdirSync('aset/sirkuit').map((f) => f.replace('.json', '')).filter((k) => !hasil[k]);
await Promise.all([0, 1, 2].map(async () => { for (let k; (k = antre.shift());) console.log(await satu(k).catch((e) => `${k} GAGAL ${e?.message ?? e}`)); }));
