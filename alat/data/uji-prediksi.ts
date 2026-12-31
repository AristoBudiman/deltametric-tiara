/** Uji mundur prediksi posisi: di beberapa titik balapan, bandingkan dengan hasil akhir dan dengan urutan saat itu. Pakai: node alat/data/uji-prediksi.ts <session_key ...> [--unduh] [--kisi] */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { klasemen } from '../../inti/klasemen.ts';
import { Pemutar } from '../../inti/pemutar.ts';
import { SUSUT, urutanAkhir } from '../../inti/prediksi.ts';
import { OpenF1, type BahanSesi } from '../../inti/sumber/openf1.ts';
import { pesanDariOpenF1 } from '../../inti/sumber/openf1-ke-pesan.ts';
import { pengunduh } from '../../server/unduh.ts';

const kunci = process.argv.slice(2).filter((x) => /^\d+$/.test(x)).map(Number), D = 'data/bahan-prediksi', api = new OpenF1(pengunduh('data/unduhan')), TITIK = [0.3, 0.45, 0.6, 0.75, 0.9]; mkdirSync(D, { recursive: true });
interface Contoh { balapan: string; titik: number; sesi: Pemutar['sesi']; B: ReturnType<typeof klasemen>; lap: number; total: number; akhir: Map<string, number> }
const C: Contoh[] = [];
await Promise.all(kunci.map(async (k) => {
  const f = `${D}/${k}.json.gz`; let b: BahanSesi; if (existsSync(f)) b = JSON.parse(gunzipSync(readFileSync(f)).toString('utf8')); else { b = await api.bahan((await api.sesi(k))!); writeFileSync(f, gzipSync(JSON.stringify(b))); }
  const pesan = pesanDariOpenF1(b, null), p = new Pemutar(pesan); p.lompat(p.akhir); const total = Number(p.sesi.topik.LapCount?.TotalLaps) || Math.max(...b.lap.map((l) => l.lap_number)), akhir = new Map(klasemen(p.sesi).filter((x) => x.status !== 'tersingkir').map((x, i) => [x.nomor, i + 1]));
  for (const t of TITIK) { const lap = Math.round(total * t), q = new Pemutar(pesan), pem = b.lap.filter((l) => l.lap_number === lap + 1 && l.date_start).map((l) => Date.parse(l.date_start!)); if (!pem.length) continue; q.lompat(Math.min(...pem) + 5000); C.push({ balapan: `${b.sesi.location} ${b.sesi.year}`, titik: t, sesi: q.sesi, B: klasemen(q.sesi), lap, total, akhir }); }
}));
/** Selisih posisi rata-rata, dihitung hanya di antara mobil yang finis supaya mobil yang mundur kemudian tidak ikut menggeser. */
const nilai = (urut: string[], akhir: Map<string, number>) => { const h = urut.filter((m) => akhir.has(m)), a = [...h].sort((x, y) => akhir.get(x)! - akhir.get(y)!); return { n: h.length, salah: h.reduce((s, m, i) => s + Math.abs(i - a.indexOf(m)), 0), jarak: h.map((m, i) => a.indexOf(m) - i) }; };
function ukur(susut: number, tulis = false) {
  const per = new Map<number, { n: number; kini: number; pred: number; jarak: number[] }>(), bal = new Map<string, [number, number]>();
  for (const c of C) { const p = urutanAkhir(c.sesi, c.B, c.total - c.lap, susut), k = nilai(c.B.filter((b) => b.status !== 'tersingkir').map((b) => b.nomor), c.akhir), q = nilai(p, c.akhir), x = per.get(c.titik) ?? { n: 0, kini: 0, pred: 0, jarak: [] }; x.n += q.n; x.kini += k.salah; x.pred += q.salah; x.jarak.push(...q.jarak); per.set(c.titik, x); const y = bal.get(c.balapan) ?? [0, 0]; y[0] += k.salah; y[1] += q.salah; bal.set(c.balapan, y); }
  if (tulis) { for (const t of TITIK) { const x = per.get(t); if (x) { const j = x.jarak.map(Math.abs).sort((a, b) => a - b); console.log(`${t * 100}% jarak: urutan kini meleset ${(x.kini / x.n).toFixed(2)}, prediksi ${(x.pred / x.n).toFixed(2)} posisi; 80% dalam ±${j[Math.floor(j.length * 0.8)]} (${x.n} contoh)`); } } console.log([...bal].map(([n, [a, b]]) => `${n}: ${a} → ${b}`).join('\n')); }
  return per;
}
const rata = (p: ReturnType<typeof ukur>) => { let n = 0, a = 0, b = 0; for (const x of p.values()) { n += x.n; a += x.kini; b += x.pred; } return [a / n, b / n] as const; };
if (process.argv.includes('--kisi')) for (const x of [0, 0.1, 0.15, 0.2, 0.25, 0.35, 0.5, 0.7]) console.log(`susut ${x}: ${rata(ukur(x)).map((y) => y.toFixed(3)).join(' → ')}`);
const r = rata(ukur(SUSUT, true)); console.log('semua', r.map((x) => x.toFixed(3)).join(' → '));
