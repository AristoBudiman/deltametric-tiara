/** Bagian Cloudflare dari sambungan F1: negosiasi dan soket keluar lewat fetch. Urutannya sama dengan server/f1.ts. */
import { alamatSoket, Ditolak, NEGOSIASI, type Lingkungan } from '../../inti/sumber/f1.ts';

const KEPALA = { 'User-Agent': 'BestHTTP' };
/** `asal` hanya diisi saat uji lokal dengan F1 tiruan. */
export const lingkunganCloudflare = (asal?: string): Lingkungan => {
  const ganti = (u: string) => (asal ? u.replace(/^(https|wss):\/\/[^/]+/, asal) : u.replace(/^wss:/, 'https:'));
  return {
    async negosiasi() {
      const o = await fetch(ganti(NEGOSIASI), { method: 'OPTIONS', headers: KEPALA, signal: AbortSignal.timeout(15_000) }); await o.body?.cancel();
      const cookie = o.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
      const r = await fetch(`${ganti(NEGOSIASI)}?negotiateVersion=1`, { method: 'POST', headers: { ...KEPALA, ...(cookie ? { Cookie: cookie } : {}) }, signal: AbortSignal.timeout(15_000) });
      if (r.status === 401 || r.status === 403) throw new Ditolak(`server F1 menolak tanpa login (HTTP ${r.status})`);
      if (!r.ok) throw new Error(`negosiasi gagal (HTTP ${r.status})`);
      const { connectionToken } = await r.json() as { connectionToken?: string }; if (!connectionToken) throw new Error('negosiasi tidak memberi token');
      return { alamat: alamatSoket(connectionToken), cookie };
    },
    soket(alamat, cookie, p) {
      let s: WebSocket | null = null, usai = false; const akhiri = (x: string) => { if (!usai) { usai = true; p.tutup(x); } };
      void (async () => {
        const r = await fetch(ganti(alamat), { headers: { ...KEPALA, Upgrade: 'websocket', ...(cookie ? { Cookie: cookie } : {}) } });
        if (!r.webSocket) { await r.body?.cancel(); return akhiri(`soket ditolak (HTTP ${r.status})`); }
        s = r.webSocket; s.accept(); if (usai) { s.close(); return; }
        s.addEventListener('message', (e) => p.teks(typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data as ArrayBuffer)));
        s.addEventListener('close', (e) => akhiri(`soket ditutup (${e.code})`)); s.addEventListener('error', () => akhiri('soket bermasalah'));
        p.buka();
      })().catch((e) => akhiri(e instanceof Error ? e.message : String(e)));
      return { kirim: (t) => { s?.send(t); }, tutup: () => { usai = true; try { s?.close(1000); } catch { /* sudah tertutup */ } } };
    },
    tunda(ms, f) { const t = setTimeout(f, ms); return () => clearTimeout(t); },
    sekarang: () => Date.now(),
  };
};
