/**
 * Server F1 tiruan untuk menguji relay di laptop: negosiasi, jabat tangan, dan aliran dari sebuah rekaman atau sesi contoh.
 * Waktu tiap pesan diganti dengan saat ia dikirim, jadi penonton bisa mengukur jeda relay. Juga menyajikan jadwal dengan satu sesi yang sedang berlangsung.
 * Pakai: node relay/uji/f1-tiruan.ts [--port=5310] [--menit=40] [--laju=1]
 */
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { gabung, salin, type Objek } from '../../inti/gabung.ts';
import { waktuPesan } from '../../inti/pemutar.ts';
import { uraiBaris, type Pesan } from '../../inti/pesan.ts';
import { pesanDariOpenF1 } from '../../inti/sumber/openf1-ke-pesan.ts';

const akar = resolve(import.meta.dirname, '../..'), baca = (f: string) => gunzipSync(readFileSync(resolve(akar, f))).toString('utf8');
export function bahan(): Pesan[] {
  const r = 'uji/rekaman/sao-paulo-2026-race.jsonl.gz';   // rekaman siaran hanya ada di laptop pembuatnya; selain itu balapan yang sama dari OpenF1
  return existsSync(resolve(akar, r)) ? baca(r).split('\n').flatMap((b) => uraiBaris(b) ?? []) : pesanDariOpenF1(JSON.parse(baca('uji/bahan/race-sao-paulo.json.gz')), JSON.parse(readFileSync(resolve(akar, 'aset/sirkuit/14.json'), 'utf8')));
}
export interface Tiruan { port: number; laju: number; terkirim: number; tolak: boolean; sambungan: number; putuskan(): void; tutup(): void }
export async function jalankanTiruan(o: { port: number; menit: number; laju: number }): Promise<Tiruan> {
  const pesan = bahan(), ubah = pesan.filter((p) => p.jenis === 'ubah'), dari = waktuPesan(ubah[0]!) + o.menit * 60_000, P = '\x1e'; let i = pesan.findIndex((p) => p.jenis === 'ubah' && p.waktu > dari), t = dari, lalu = Date.now();
  const topik: Objek = {}, terap = (p: Pesan) => { if (p.jenis === 'awal') Object.assign(topik, salin(p.topik)); else topik[p.topik] = gabung(topik[p.topik], p.data); }; for (const p of pesan.slice(0, i)) terap(p);
  const ikut = new Set<WebSocket>(), th = new Date().getUTCFullYear(), x: Tiruan = { port: o.port, laju: o.laju, terkirim: 0, tolak: false, sambungan: 0, putuskan() { for (const w of ikut) w.terminate(); }, tutup() { clearInterval(jam); this.putuskan(); s.close(); s.closeAllConnections(); } };
  const s = createServer((q, r) => {
    const u = new URL(q.url!, 'http://x');
    if (u.pathname === `/data/jadwal-${th}.json`) { r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify([{ kunci: 1, pertemuan: 1, mulai: Date.now() - 600_000, akhir: Date.now() + 3_600_000, jenis: 'Race', nama: 'Race', tempat: 'Uji', negara: '', sirkuit: 14, namaSirkuit: 'Uji', batal: false }])); return; }
    if (u.pathname !== '/signalrcore/negotiate') { r.statusCode = 404; r.end(); return; }
    if (q.method === 'OPTIONS') { r.statusCode = 405; r.setHeader('Set-Cookie', 'AWSALBCORS=uji; Path=/'); r.end(); return; }
    if (x.tolak) { r.statusCode = 403; r.end(); return; }
    r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify({ connectionToken: q.headers.cookie?.includes('AWSALBCORS=uji') ? 'token-uji' : 'tanpa-cookie' }));
  });
  const ws = new WebSocketServer({ server: s });
  ws.on('connection', (w, q) => { if (!q.url!.includes('token-uji')) { w.close(); return; } x.sambungan++; w.on('error', () => {}); w.on('close', () => ikut.delete(w)); w.on('message', (d) => { const m = JSON.parse(d.toString().split(P)[0]!); if (m.protocol) w.send(`{}${P}`); else if (m.target === 'Subscribe') { w.send(JSON.stringify({ type: 3, invocationId: '0', result: topik }) + P); ikut.add(w); } }); });
  const jam = setInterval(() => {
    const kini = Date.now(); t += (kini - lalu) * x.laju; lalu = kini;
    for (; i < pesan.length && waktuPesan(pesan[i]!) <= t; i++) { const p = pesan[i]!; terap(p); if (p.jenis === 'awal') continue; const b = JSON.stringify({ type: 1, target: 'feed', arguments: [p.topik, p.data, new Date(kini).toISOString()] }) + P; for (const w of ikut) w.send(b); x.terkirim++; }
  }, 20);
  await new Promise<void>((ya) => s.listen(o.port, '127.0.0.1', ya)); return x;
}
if (import.meta.main) { const n = (k: string, a: number) => Number(process.argv.find((y) => y.startsWith(`--${k}=`))?.split('=')[1] ?? a), x = await jalankanTiruan({ port: n('port', 5310), menit: n('menit', 40), laju: n('laju', 1) }); console.log(`F1 tiruan di http://127.0.0.1:${x.port}`); }
