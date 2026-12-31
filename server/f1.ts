/** Bagian Node dari sambungan F1: negosiasi HTTP dan soket dengan cookie. */
import WebSocket from 'ws';
import { alamatSoket, Ditolak, NEGOSIASI, type Lingkungan } from '../inti/sumber/f1.ts';

const KEPALA = { 'User-Agent': 'BestHTTP' };

export const lingkunganNode: Lingkungan = {
  async negosiasi() {
    // OPTIONS menjawab 405, tetapi memberi cookie AWSALBCORS yang dibutuhkan permintaan berikutnya.
    const o = await fetch(NEGOSIASI, { method: 'OPTIONS', headers: KEPALA, signal: AbortSignal.timeout(15_000) });
    const cookie = o.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const r = await fetch(`${NEGOSIASI}?negotiateVersion=1`, {
      method: 'POST', headers: { ...KEPALA, ...(cookie ? { Cookie: cookie } : {}) }, signal: AbortSignal.timeout(15_000),
    });
    if (r.status === 401 || r.status === 403) throw new Ditolak(`server F1 menolak tanpa login (HTTP ${r.status})`);
    if (!r.ok) throw new Error(`negosiasi gagal (HTTP ${r.status})`);
    const { connectionToken } = await r.json() as { connectionToken?: string };
    if (!connectionToken) throw new Error('negosiasi tidak memberi token');
    return { alamat: alamatSoket(connectionToken), cookie };
  },
  soket(alamat, cookie, p) {
    const s = new WebSocket(alamat, { headers: { ...KEPALA, ...(cookie ? { Cookie: cookie } : {}) }, handshakeTimeout: 15_000 });
    s.on('open', () => p.buka());
    s.on('message', (d) => p.teks(d.toString()));
    s.on('error', (e) => p.tutup(e.message));
    s.on('close', (kode) => p.tutup(`soket ditutup (${kode})`));
    return { kirim: (t) => { if (s.readyState === WebSocket.OPEN) s.send(t); }, tutup: () => s.terminate() };
  },
  tunda(ms, f) { const t = setTimeout(f, ms); return () => clearTimeout(t); },
  sekarang: () => Date.now(),
};
