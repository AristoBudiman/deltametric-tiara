/** Pintu relay live: memeriksa asal halaman, menyimpan potongan riwayat di tepi jaringan, dan membangunkan pemancar lewat cron. */
import { NEGOSIASI } from '../../inti/sumber/f1.ts';
import { lingkunganCloudflare } from './f1.ts';
import { asalWeb, type Env } from './env.ts';
export { Pemancar } from './pemancar.ts';

const pemancar = (e: Env) => e.PEMANCAR.get(e.PEMANCAR.idFromName('utama'), { locationHint: 'weur' });
const tolak = (kode: number, teks: string) => new Response(teks, { status: kode, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

export default {
  async fetch(q, env, ctx): Promise<Response> {
    const u = new URL(q.url), asal = q.headers.get('Origin') ?? '', izin = asalWeb(env).includes(asal);
    if (u.pathname === '/uji-f1') return ujiF1(q, env);
    // Hanya halaman DeltaMetric. Ini bukan API untuk pihak lain.
    if (!izin) return tolak(403, 'Hanya untuk DeltaMetric');
    if (q.method !== 'GET') return tolak(405, 'Hanya baca');
    const buka = (r: Response, simpan: string) => {
      const padat = r.headers.get('Content-Type') === 'application/octet-stream', h = new Headers({ 'Access-Control-Allow-Origin': asal, 'Access-Control-Expose-Headers': 'X-Dari', Vary: 'Origin', 'Cache-Control': simpan, 'Content-Type': padat ? 'application/x-ndjson' : r.headers.get('Content-Type') ?? 'text/plain' });
      if (padat) h.set('Content-Encoding', 'gzip'); const d = r.headers.get('X-Dari'); if (d) h.set('X-Dari', d);
      return new Response(r.body, { status: r.status, headers: h, encodeBody: padat ? 'manual' : 'automatic' });
    };
    if (u.pathname === '/ws') {
      if (q.headers.get('Upgrade') !== 'websocket') return tolak(426, 'Butuh WebSocket');
      if (env.LIVE_AKTIF !== '1') {
        // Dijawab di sini supaya pemancarnya tidak ikut bangun.
        const { 0: luar, 1: dalam } = new WebSocketPair(); dalam.accept(); dalam.send(JSON.stringify({ jenis: 'status', aktif: false, status: { keadaan: 'putus', alasan: null }, rangkaian: 0, jumlah: 0 })); dalam.close(4000, 'live mati');
        return new Response(null, { status: 101, webSocket: luar });
      }
      return pemancar(env).fetch(q);
    }
    if (env.LIVE_AKTIF !== '1' || !/^\/riwayat(\/\d+\/(\d+|ekor))?$/.test(u.pathname)) return tolak(404, 'Tidak ada');
    // Potongan yang sudah ditutup tidak pernah berubah, jadi cukup diambil sekali dari pemancar untuk semua penonton. Daftar dan ekornya dibagi selama dua detik.
    const tetap = /^\/riwayat\/\d+\/\d+$/.test(u.pathname), kunci = new Request(`${u.origin}${u.pathname}`), ada = await caches.default.match(kunci);
    if (ada) return buka(ada, tetap ? 'private, max-age=3600' : 'no-store');
    const r = await pemancar(env).fetch(new Request(`https://pemancar${u.pathname}`));
    if (r.ok) {
      const simpan = r.clone(), h = new Headers(simpan.headers); h.set('Cache-Control', `public, max-age=${tetap ? 3600 : 2}`);
      ctx.waitUntil(caches.default.put(kunci, new Response(simpan.body, { headers: h }))); return buka(r, tetap ? 'private, max-age=3600' : 'no-store');
    }
    return buka(r, 'no-store');
  },

  async scheduled(c, env): Promise<void> {
    if (c.cron === '17 5 * * *') { if (env.DEPLOY_HOOK) { const r = await fetch(env.DEPLOY_HOOK, { method: 'POST' }); if (!r.ok) console.error('deploy hook:', r.status); } return; }
    if (env.LIVE_AKTIF === '1') await pemancar(env).periksa();
  },
} satisfies ExportedHandler<Env>;

/** Apakah F1 mau menerima sambungan dari server Cloudflare? Hanya negosiasi dan jabat tangan, lalu ditutup. Dijaga kunci rahasia. */
async function ujiF1(q: Request, env: Env): Promise<Response> {
  if (!env.KUNCI_UJI || q.headers.get('X-Kunci') !== env.KUNCI_UJI) return tolak(404, 'Tidak ada');
  const l = lingkunganCloudflare(env.F1_TIRUAN), mulai = Date.now(); let langkah = 'negosiasi';
  try {
    const { alamat, cookie } = await l.negosiasi(); langkah = 'soket';
    const jawab = await new Promise<string>((ya, tidak) => {
      const t = setTimeout(() => tidak(new Error('tidak ada jawaban dalam 15 detik')), 15_000), s = l.soket(alamat, cookie, { buka: () => s.kirim('{"protocol":"json","version":1}\x1e'), teks: (x) => { clearTimeout(t); s.tutup(); ya(x); }, tutup: (x) => { clearTimeout(t); tidak(new Error(x)); } });
    });
    return Response.json({ diterima: !/error/.test(jawab), jawab: jawab.slice(0, 200), ms: Date.now() - mulai, alamat: NEGOSIASI, dari: (q.cf as { colo?: string } | undefined)?.colo ?? null });
  } catch (e) { return Response.json({ diterima: false, gagalDi: langkah, sebab: e instanceof Error ? e.message : String(e), ms: Date.now() - mulai }); }
}
