/**
 * Menyajikan web dan data ke layar. Dua pintu yang terpisah:
 * - pintu laptop, hanya di 127.0.0.1, boleh mengubah;
 * - pintu HP, di Wi-Fi, baru dibuka saat diminta, alamatnya berawalan kode acak, dan hanya bisa membaca.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import type { Duplex } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { createGunzip, createGzip, gzip } from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { keBaris, type Pesan } from '../inti/pesan.ts';
import type { StatusSambungan } from '../inti/sumber/f1.ts';
import type { Musim } from '../inti/musim.ts';
import type { Prakiraan } from '../inti/sumber/prakiraan.ts';
import type { Arsip } from './arsip.ts';
import { LOGO_MAKS, type LogoTim } from './logo.ts';
import type { Perekam } from './rekaman.ts';

const padat = promisify(gzip);
const JENIS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};
/** Layar yang tertinggal sejauh ini (misalnya HP yang sinyalnya hilang) diputus; ia menyambung ulang dan mengejar lewat riwayat. */
const TERTINGGAL_MAKS = 8 * 1024 * 1024;
const HENTI_DETAK = 30_000;

/** Pesan sesi yang sedang live, sejak keadaan awal, supaya layar yang baru datang punya riwayat lengkap. */
export class RiwayatLive {
  /** Berganti setiap sesi baru; nomor urut hanya berarti di dalam satu rangkaian. */
  rangkaian = 0;
  baris: string[] = [];
  #kunci = '';
  status: StatusSambungan = { keadaan: 'putus', alasan: null };
  #dengar = new Set<(jenis: 'pesan' | 'status', baris: string[], dari: number) => void>();

  tambah(pesan: readonly Pesan[]): void {
    let dari = this.baris.length, baru: string[] = [];
    for (const p of pesan) {
      if (p.jenis === 'awal') {
        const kunci = String(p.topik.SessionInfo?.Key ?? '');
        if (kunci !== this.#kunci) {
          if (baru.length) this.#kabar('pesan', baru, dari);
          this.#kunci = kunci; this.rangkaian++; this.baris = []; dari = 0; baru = [];
        }
      }
      const b = keBaris(p);
      this.baris.push(b); baru.push(b);
    }
    if (baru.length) this.#kabar('pesan', baru, dari);
  }
  setelStatus(s: StatusSambungan): void { this.status = s; this.#kabar('status', [], 0); }
  dengar(f: (jenis: 'pesan' | 'status', baris: string[], dari: number) => void): () => void { this.#dengar.add(f); return () => { this.#dengar.delete(f); }; }
  #kabar(j: 'pesan' | 'status', b: string[], d: number) { for (const f of this.#dengar) f(j, b, d); }
}

export interface OpsiLayar { web: string; riwayat: RiwayatLive; perekam: Perekam; musim?: (tahun: number) => Promise<Musim>; logo?: LogoTim; arsip?: Arsip; prakiraan?: (sirkuit: number) => Promise<Prakiraan | null>; /** Port laptop yang diinginkan; bila terpakai dipilih yang lain. */ port?: number }
export interface PintuHp { alamat: string[]; port: number; kode: string }

export class ServerLayar {
  readonly #o: OpsiLayar;
  #laptop: Server | null = null;
  #hp: { server: Server; info: PintuHp } | null = null;
  readonly #ws = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: { threshold: 1024 } });
  readonly #layar = new Map<WebSocket, { hp: boolean; hidup: boolean }>();
  #detak: NodeJS.Timeout | null = null;
  #lepas = () => {};
  port = 0;

  constructor(o: OpsiLayar) { this.#o = o; }

  get jumlahHp(): number { return [...this.#layar.values()].filter((x) => x.hp).length; }

  async mulai(): Promise<number> {
    this.#laptop = createServer((q, r) => void this.#layani(q, r, false));
    this.#laptop.on('upgrade', (q, s, h) => this.#naik(q, s, h, false));
    this.port = await pasang(this.#laptop, this.#o.port ?? 0, '127.0.0.1');
    this.#lepas = this.#o.riwayat.dengar((jenis, baris, dari) => {
      const isi = jenis === 'status' ? this.#kabarStatus() : JSON.stringify({ jenis: 'pesan', rangkaian: this.#o.riwayat.rangkaian, dari, baris });
      for (const w of this.#layar.keys()) this.#kirim(w, isi);
    });
    this.#detak = setInterval(() => {
      for (const [w, x] of this.#layar) { if (!x.hidup) w.terminate(); else { x.hidup = false; w.ping(); } }
    }, HENTI_DETAK);
    return this.port;
  }

  /** Buka pintu Wi-Fi. Baru di sinilah Windows bertanya soal firewall. */
  async bukaHp(port = 0): Promise<PintuHp> {
    if (this.#hp) return { ...this.#hp.info, alamat: this.#alamat(this.#hp.info.port, this.#hp.info.kode) };
    const kode = randomBytes(9).toString('base64url');
    const server = createServer((q, r) => void this.#layani(q, r, true));
    server.on('upgrade', (q, s, h) => this.#naik(q, s, h, true));
    this.#hp = { server, info: { alamat: [], port: 0, kode } };
    try { this.#hp.info.port = await pasang(server, port, '0.0.0.0'); } catch (e) { this.#hp = null; throw e; }
    this.#hp.info.alamat = this.#alamat(this.#hp.info.port, kode);
    return this.#hp.info;
  }
  async tutupHp(): Promise<void> {
    const h = this.#hp;
    this.#hp = null;
    for (const [w, x] of this.#layar) if (x.hp) w.terminate();
    if (h) await tutup(h.server);
  }
  async tutup(): Promise<void> {
    this.#lepas();
    if (this.#detak) clearInterval(this.#detak);
    for (const w of this.#layar.keys()) w.terminate();
    await this.tutupHp();
    if (this.#laptop) await tutup(this.#laptop);
    this.#laptop = null;
  }

  #alamat(port: number, kode: string): string[] { return alamatWifi().map((a) => `http://${a}:${port}/${kode}/`); }

  /** Jalur yang diminta, atau null bila tidak berhak. */
  #jalur(q: IncomingMessage, hp: boolean): string | null {
    let j: string;
    try { j = decodeURIComponent(new URL(q.url ?? '/', 'http://x').pathname); } catch { return null; }
    if (!hp) {
      // Halaman web lain bisa mengarahkan namanya ke 127.0.0.1; nama asing ditolak.
      const h = (q.headers.host ?? '').replace(/:\d+$/, '');
      return h === '127.0.0.1' || h === 'localhost' ? j : null;
    }
    const kode = Buffer.from(this.#hp?.info.kode ?? ''), m = /^\/([^/]+)(\/.*)$/.exec(j), beri = Buffer.from(m?.[1] ?? '');
    return m && kode.length > 0 && beri.length === kode.length && timingSafeEqual(beri, kode) ? m[2]! : null;
  }

  async #layani(q: IncomingMessage, r: ServerResponse, hp: boolean): Promise<void> {
    try {
      r.setHeader('X-Content-Type-Options', 'nosniff');
      r.setHeader('Referrer-Policy', 'no-referrer'); // alamat HP memuat kode
      const j = this.#jalur(q, hp);
      if (j === null) return akhiri(r, 404, 'Tidak ada');
      if (j.startsWith('/api/')) return await this.#api(q, r, j.slice(5), hp);
      if (q.method !== 'GET' && q.method !== 'HEAD') return akhiri(r, 405, 'Hanya baca');
      await this.#berkas(q, r, j);
    } catch (e) {
      if (!r.headersSent) akhiri(r, 500, 'Gagal'); else r.destroy();
      console.error('layar:', e);
    }
  }

  async #api(q: IncomingMessage, r: ServerResponse, j: string, hp: boolean): Promise<void> {
    if (j === 'hp') {
      // Diminta dari halaman sendiri saja: kepala khusus tidak bisa dikirim lintas situs tanpa izin.
      if (hp || (q.method !== 'GET' && q.headers['x-sektor'] !== '1')) return akhiri(r, 403, 'Hanya dari laptop');
      if (q.method === 'POST') return json(r, { ...await this.bukaHp(), tersambung: this.jumlahHp });
      if (q.method === 'DELETE') { await this.tutupHp(); return json(r, null); }
      return json(r, this.#hp ? { ...await this.bukaHp(), tersambung: this.jumlahHp } : null);
    }
    const l = /^logo-tim\/([a-z-]+\.(?:svg|png))$/.exec(j);
    if (l && this.#o.logo && (q.method === 'PUT' || q.method === 'DELETE')) {
      if (hp || q.headers['x-sektor'] !== '1') return akhiri(r, 403, 'Hanya dari laptop');
      if (q.method === 'DELETE') { await this.#o.logo.hapus(l[1]!); return json(r, null); }
      const potong: Buffer[] = []; let n = 0;
      for await (const b of q) { n += (b as Buffer).length; if (n <= LOGO_MAKS) potong.push(b as Buffer); }
      // Sisanya tetap dibaca sampai habis; bila ditinggal, permintaan berikutnya di sambungan yang sama ikut putus.
      if (n > LOGO_MAKS) return akhiri(r, 413, 'Berkas terlalu besar');
      const galat = await this.#o.logo.pasang(l[1]!, Buffer.concat(potong));
      return galat ? akhiri(r, 422, galat) : json(r, null);
    }
    if (q.method !== 'GET') return akhiri(r, 405, 'Hanya baca');
    if (j === 'logo-tim') return json(r, await this.#o.logo?.daftar() ?? {});
    if (l) {
      const b = await this.#o.logo?.baca(l[1]!);
      if (!b) return akhiri(r, 404, 'Tidak ada');
      // SVG dari luar tidak pernah boleh menjalankan apa pun, juga bila dibuka langsung.
      r.writeHead(200, { 'Content-Type': JENIS[extname(l[1]!)]!, 'Cache-Control': 'no-cache', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" }); r.end(b); return;
    }
    const t = /^musim\/(\d{4})$/.exec(j);
    if (t && this.#o.musim) {
      try { return json(r, await this.#o.musim(Number(t[1]))); } catch (e) { console.error('musim:', e); return akhiri(r, 503, 'Hasil musim belum bisa diambil'); }
    }
    const pk = /^prakiraan\/(\d{1,6})$/.exec(j);
    if (pk && this.#o.prakiraan) {
      try { const x = await this.#o.prakiraan(Number(pk[1])); return x ? json(r, x) : akhiri(r, 404, 'Letak sirkuit ini belum diketahui'); } catch (e) { console.error('prakiraan:', e); return akhiri(r, 503, 'Prakiraan belum bisa diambil'); }
    }
    const jd = /^jadwal\/(\d{4})$/.exec(j), rp = /^replay\/(\d{1,10})$/.exec(j), jj = /^jejak\/(\d{1,10})\/(gps|telemetri)$/.exec(j);
    if ((jd || rp || jj) && this.#o.arsip) {
      try {
        if (jd) return json(r, await this.#o.arsip.jadwal(Number(jd[1])));
        if (jj) { const b = await this.#o.arsip.jejak(Number(jj[1]), jj[2] as 'gps' | 'telemetri'); if (!b) return akhiri(r, 404, 'OpenF1 tidak punya data ini'); r.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'gzip', 'Cache-Control': 'no-store' }); r.end(await padat(b, { level: 3 })); return; }
        const b = await this.#o.arsip.pesan(Number(rp![1])); if (!b) return akhiri(r, 404, 'OpenF1 belum punya data sesi ini');
        r.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Content-Encoding': 'gzip', 'Cache-Control': 'no-store' }); r.end(await padat(b.join('\n'), { level: 3 })); return;
      } catch (e) { console.error('arsip:', e); return akhiri(r, 503, 'OpenF1 tidak bisa dihubungi, dan sesi ini belum tersimpan'); }
    }
    if (j === 'keadaan') return json(r, { hp, status: this.#o.riwayat.status, live: this.#o.riwayat.baris.length > 0 });
    if (j === 'live') {
      const { rangkaian, baris } = this.#o.riwayat, n = baris.length;
      const isi = await padat(baris.slice(0, n).join('\n'), { level: 3 });
      r.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Content-Encoding': 'gzip', 'Cache-Control': 'no-store', 'X-Rangkaian': String(rangkaian), 'X-Jumlah': String(n) });
      r.end(isi);
      return;
    }
    if (j === 'rekaman') return json(r, await this.#o.perekam.daftar());
    const m = /^rekaman\/([a-z0-9-]+\.jsonl(?:\.gz)?)$/.exec(j);
    if (m && (await this.#o.perekam.daftar()).some((x) => x.nama === m[1])) {
      r.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store', 'Content-Encoding': 'gzip' });
      const a = createReadStream(join(this.#o.perekam.folder, m[1]!));
      // Rekaman yang disambung berisi beberapa anggota gzip, yang tidak semua peramban bisa baca; dijadikan satu di sini.
      const z = createGzip({ level: 1 });
      await (m[1]!.endsWith('.gz') ? pipeline(a, createGunzip(), z, r) : pipeline(a, z, r)).catch(() => r.destroy());
      return;
    }
    akhiri(r, 404, 'Tidak ada');
  }

  async #berkas(q: IncomingMessage, r: ServerResponse, j: string): Promise<void> {
    const akar = resolve(this.#o.web), b = resolve(akar, `.${j.endsWith('/') ? `${j}index.html` : j}`);
    if (!b.startsWith(akar + sep) || j.includes('\0')) return akhiri(r, 404, 'Tidak ada');
    const s = await stat(b).catch(() => null);
    if (!s?.isFile()) return akhiri(r, 404, 'Tidak ada');
    r.writeHead(200, {
      'Content-Type': JENIS[extname(b)] ?? 'application/octet-stream', 'Content-Length': s.size,
      'Cache-Control': j.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    if (q.method === 'HEAD') { r.end(); return; }
    const a = createReadStream(b);
    a.on('error', () => r.destroy());
    a.pipe(r);
  }

  #naik(q: IncomingMessage, s: Duplex, h: Buffer, hp: boolean): void {
    s.on('error', () => s.destroy()); // layar yang pergi di tengah jabat tangan tidak boleh menjatuhkan server
    const asal = q.headers.origin;
    // Soket tidak dilindungi aturan asal peramban, jadi asalnya diperiksa di sini.
    const sah = this.#jalur(q, hp) === '/ws' && (!asal || asal === `http://${q.headers.host}`);
    if (!sah) { s.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n'); return; }
    this.#ws.handleUpgrade(q, s, h, (w) => {
      const x = { hp, hidup: true };
      this.#layar.set(w, x);
      w.on('pong', () => { x.hidup = true; });
      w.on('close', () => this.#layar.delete(w));
      w.on('error', () => w.terminate());
      // Isi dari layar diabaikan: soket ini hanya satu arah.
      w.send(this.#kabarStatus());
    });
  }
  #kabarStatus(): string { const v = this.#o.riwayat; return JSON.stringify({ jenis: 'status', status: v.status, rangkaian: v.rangkaian, jumlah: v.baris.length }); }
  #kirim(w: WebSocket, isi: string) {
    if (w.readyState !== w.OPEN) return;
    if (w.bufferedAmount > TERTINGGAL_MAKS) w.terminate(); else w.send(isi);
  }
}

/** Alamat IPv4 di jaringan setempat; Wi-Fi dan kabel lebih dulu daripada jaringan maya. */
export function alamatWifi(antar = networkInterfaces()): string[] {
  const maya = /virtual|vethernet|vmware|vbox|wsl|docker|hyper-v|tailscale|zerotier|vpn|loopback|bluetooth/i, lokal = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
  return Object.entries(antar).flatMap(([nama, a]) => (a ?? []).filter((x) => x.family === 'IPv4' && !x.internal && lokal.test(x.address)).map((x) => ({ a: x.address, n: Number(maya.test(nama)) * 2 + Number(!/wi-?fi|wlan/i.test(nama)) })))
    .sort((a, b) => a.n - b.n).map((x) => x.a);
}

function pasang(s: Server, port: number, alamat: string): Promise<number> {
  return new Promise((ya, tidak) => {
    const coba = (p: number) => {
      const gagal = (e: NodeJS.ErrnoException) => { if (p && (e.code === 'EADDRINUSE' || e.code === 'EACCES')) coba(0); else tidak(e); };
      s.once('error', gagal);
      s.listen({ port: p, host: alamat, exclusive: true }, () => { s.off('error', gagal); ya((s.address() as { port: number }).port); });
    };
    coba(port);
  });
}
const tutup = (s: Server) => new Promise<void>((r) => { s.close(() => r()); s.closeAllConnections(); });
function akhiri(r: ServerResponse, kode: number, teks: string): void { r.writeHead(kode, { 'Content-Type': 'text/plain; charset=utf-8' }); r.end(teks); }
function json(r: ServerResponse, x: unknown): void { r.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); r.end(JSON.stringify(x)); }
