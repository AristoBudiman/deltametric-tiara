/** Menyajikan dist/vercel di laptop dengan aturan yang sama seperti Vercel: kepala dari vercel.json, alamat tanpa .html, dan 404 sungguhan. Hanya untuk uji. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const JENIS: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.gz': 'application/gzip', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
export async function sajikan(o: { folder: string; port: number; kepala?: (csp: string) => string; /** Mengganti sesi yang tertulis di halamannya. */ sesi?: () => string; /** Menjawab alamat milik Vercel, `/_vercel/...`. Tanpa ini jawabannya 404, seperti saat penghitungnya belum dinyalakan. */ vercel?: (q: IncomingMessage, r: ServerResponse) => void }): Promise<{ tutup(): void }> {
  const v = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../vercel.json'), 'utf8')) as { cleanUrls: boolean; trailingSlash: boolean; headers: { source: string; headers: { key: string; value: string }[] }[] }, W = resolve(o.folder), padat = new Map<string, Buffer>();
  const aturan = v.headers.map((h) => ({ cocok: new RegExp(`^${h.source}$`), isi: h.headers.map((x) => [x.key, o.kepala ? o.kepala(x.value) : x.value] as const) }));
  const s = createServer((q, r) => {
    const j = decodeURIComponent(new URL(q.url!, 'http://x').pathname); for (const a of aturan) if (a.cocok.test(j)) for (const [k, x] of a.isi) r.setHeader(k, x);
    if (j.startsWith('/_vercel/')) { if (o.vercel) o.vercel(q, r); else { r.statusCode = 404; r.setHeader('Content-Type', 'text/plain'); r.end('NOT_FOUND'); } return; }
    const pindah = v.cleanUrls && /\.html$/.test(j) ? j.replace(/(^|\/)index\.html$|\.html$/, '') || '/' : !v.trailingSlash && j !== '/' && j.endsWith('/') ? j.replace(/\/+$/, '') : null; if (pindah) { r.statusCode = 308; r.setHeader('Location', pindah); r.end(); return; }
    let f = join(W, j === '/' ? 'index.html' : j); if (!f.startsWith(W + sep)) { r.statusCode = 400; r.end(); return; }
    if (!existsSync(f) || statSync(f).isDirectory()) f += '.html'; if (!existsSync(f)) { r.statusCode = 404; f = join(W, '404.html'); }
    r.setHeader('Content-Type', JENIS[extname(f)] ?? 'application/octet-stream'); const halaman = f.endsWith('.html'); let b = padat.get(f); const ringkas = /\.(html|js|css|json|svg|webmanifest|glb|xml|txt)$/.test(f);
    if (!b) { b = readFileSync(f); if (halaman && o.sesi) b = Buffer.from(b.toString().replace(/(id="sesi">)[\s\S]*?(<\/script>)/, (_, a, c) => a + o.sesi!() + c)); if (ringkas) b = gzipSync(b); if (!(halaman && o.sesi)) padat.set(f, b); }
    if (ringkas) r.setHeader('Content-Encoding', 'gzip'); r.end(b);
  });
  await new Promise<void>((ya) => s.listen(o.port, '127.0.0.1', ya)); return { tutup() { s.close(); s.closeAllConnections(); } };
}
