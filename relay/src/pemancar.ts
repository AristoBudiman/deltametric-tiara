/**
 * Satu objek untuk semua penonton. Ia menyambung sekali ke F1, menggabung keadaannya, lalu membagikan aliran yang sama ke semua soket.
 * Saat tidak ada sesi, tidak ada sambungan keluar dan tidak ada pewaktu, jadi objek ini tertidur dan tidak memakai jatah harian.
 */
import { DurableObject } from 'cloudflare:workers';
import { sesiSekitar, type SesiKalender } from '../../inti/jadwal.ts';
import { uraiBaris, type Pesan } from '../../inti/pesan.ts';
import { Pengumpul, type IsiRiwayat } from '../../inti/potret.ts';
import { SambunganF1, type StatusSambungan } from '../../inti/sumber/f1.ts';
import { lingkunganCloudflare } from './f1.ts';
import { asalWeb, type Env } from './env.ts';

/** Pesan dikelompokkan paling lama selama ini sebelum dikirim. */
const KELOMPOK = 200;
/** Potongan riwayat ditutup tiap semenit; sisanya disimpan tiap sepuluh detik, supaya mulai ulang hanya kehilangan sedikit. */
const POTONG = 60_000, SIMPAN = 10_000;
/** Jadwal bisa berubah, jadi sambungan dibuka lebih awal dan ditutup lebih lambat daripada di aplikasi Windows. */
export const SEBELUM = 60 * 60_000, SESUDAH = 120 * 60_000;
/** Sesudah selama ini tanpa pesan, keadaan lama tidak lagi dikirim ke penonton baru. */
const BASI = 6 * 3_600_000;
const MAKS_PER_ALAMAT = 12;

const padat = async (teks: string) => new Uint8Array(await new Response(new Blob([teks]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const buka = (b: ArrayBuffer) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();

export class Pemancar extends DurableObject<Env> {
  readonly #k = new Pengumpul();
  readonly #sql: SqlStorage;
  #status: StatusSambungan = { keadaan: 'putus', alasan: null };
  #f1: SambunganF1;
  #antre: { rangkaian: number; dari: number; baris: string[] }[] = [];
  #kirimNanti = false;
  #potretGz: { jumlah: number; rangkaian: number; di: number; isi: Promise<Uint8Array> } | null = null;
  #potongTerakhir = 0; #simpanTerakhir = 0; #tulis: Promise<void> = Promise.resolve();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env); this.#sql = ctx.storage.sql;
    this.#sql.exec('CREATE TABLE IF NOT EXISTS potongan (rangkaian INTEGER, dari INTEGER, jumlah INTEGER, isi BLOB, PRIMARY KEY (rangkaian, dari)) WITHOUT ROWID');
    this.#sql.exec('CREATE TABLE IF NOT EXISTS ekor (id INTEGER PRIMARY KEY, rangkaian INTEGER, kunci TEXT, dari INTEGER, jumlah INTEGER, tiba INTEGER, isi BLOB)');
    this.#sql.exec('CREATE TABLE IF NOT EXISTS jadwal (id INTEGER PRIMARY KEY, diambil INTEGER, isi TEXT)');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'p'));
    this.#f1 = new SambunganF1(lingkunganCloudflare(env.F1_TIRUAN), (p) => this.#terima(p), (s) => { this.#status = s; this.#siarkan(this.#kabar()); });
    void ctx.blockConcurrencyWhile(() => this.#pulihkan());
  }

  /** Objek bisa dimulai ulang kapan saja, juga di tengah balapan. Keadaannya dibangun lagi dari potongan yang tersimpan. */
  async #pulihkan(): Promise<void> {
    const e = this.#sql.exec<{ rangkaian: number; kunci: string; dari: number; jumlah: number; tiba: number; isi: ArrayBuffer }>('SELECT * FROM ekor WHERE id = 1').toArray()[0]; if (!e) return;
    const k = this.#k; k.rangkaian = e.rangkaian; k.kunci = e.kunci; k.tiba = e.tiba;
    for (const p of this.#sql.exec<{ isi: ArrayBuffer }>('SELECT isi FROM potongan WHERE rangkaian = ? AND dari < ? ORDER BY dari', e.rangkaian, e.dari).toArray()) k.pulihkan((await buka(p.isi)).split('\n').flatMap((b) => uraiBaris(b) ?? []));
    k.ekor = e.jumlah ? (await buka(e.isi)).split('\n') : []; k.pulihkan(k.ekor.flatMap((b) => uraiBaris(b) ?? [])); k.jumlah = e.dari + e.jumlah;
  }

  #terima(pesan: Pesan[]): void {
    const kini = Date.now();
    for (const g of this.#k.tambah(pesan, kini)) {
      const a = this.#antre.at(-1); if (a && a.rangkaian === g.rangkaian) a.baris.push(...g.baris); else this.#antre.push(g);
    }
    if (!this.#kirimNanti) { this.#kirimNanti = true; setTimeout(() => this.#kirimAntre(), KELOMPOK); }
    if (kini - this.#potongTerakhir > POTONG) { this.#potongTerakhir = this.#simpanTerakhir = kini; this.#jadwalkanTulis(true); }
    else if (kini - this.#simpanTerakhir > SIMPAN) { this.#simpanTerakhir = kini; this.#jadwalkanTulis(false); }
  }
  #kirimAntre(): void { this.#kirimNanti = false; const a = this.#antre; this.#antre = []; for (const g of a) this.#siarkan(JSON.stringify({ jenis: 'pesan', ...g })); }

  /** Menulis berurutan. Yang dipadatkan dulu, baru semua barisnya ditulis sekaligus. */
  #jadwalkanTulis(tutup: boolean): void { this.#tulis = this.#tulis.then(() => this.#simpan(tutup)).catch((e) => console.error('simpan:', String(e))); this.ctx.waitUntil(this.#tulis); }
  async #simpan(tutup: boolean): Promise<void> {
    const k = this.#k, n = k.ekor.length, { rangkaian, kunci, tiba } = k, dari = k.jumlah - n; if (!n) return;
    const isi = await padat(k.ekor.join('\n')); if (k.rangkaian !== rangkaian) return;
    const kosong = new Uint8Array(0), ekor = (d: number, j: number, x: Uint8Array) => this.#sql.exec('INSERT OR REPLACE INTO ekor VALUES (1, ?, ?, ?, ?, ?, ?)', rangkaian, kunci, d, j, tiba, x);
    if (!tutup) { ekor(dari, n, isi); return; }
    this.ctx.storage.transactionSync(() => { this.#sql.exec('INSERT OR REPLACE INTO potongan VALUES (?, ?, ?, ?)', rangkaian, dari, n, isi); ekor(dari + n, 0, kosong); this.#sql.exec('DELETE FROM potongan WHERE rangkaian < ?', rangkaian); });
    k.ekor.splice(0, n);
  }

  #siarkan(isi: string): void { for (const w of this.ctx.getWebSockets()) try { w.send(isi); } catch { /* penonton yang baru pergi */ } }
  #kabar(): string { return JSON.stringify({ jenis: 'status', aktif: true, status: this.#status, rangkaian: this.#k.rangkaian, jumlah: this.#k.jumlah }); }

  /** Potret yang sama dipakai semua penonton yang datang berdekatan, jadi pemadatannya paling banyak sekali sedetik. */
  async #potret(): Promise<{ jumlah: number; rangkaian: number; isi: Uint8Array } | null> {
    const k = this.#k, kini = Date.now(), p = this.#potretGz; if (!k.jumlah || kini - k.tiba > BASI) return null;
    if (p && p.rangkaian === k.rangkaian && (p.jumlah === k.jumlah || kini - p.di < 1000)) return { ...p, isi: await p.isi };
    const b = this.#potretGz = { jumlah: k.jumlah, rangkaian: k.rangkaian, di: kini, isi: padat(JSON.stringify(k.potret(kini))) }; return { ...b, isi: await b.isi };
  }

  override async fetch(q: Request): Promise<Response> {
    const u = new URL(q.url);
    if (u.pathname === '/ws') return this.#penonton(q);
    const m = /^\/riwayat\/(\d+)\/(\d+|ekor)$/.exec(u.pathname);
    if (u.pathname === '/riwayat') {
      const r = this.#k.rangkaian, potongan = this.#sql.exec<{ dari: number; jumlah: number }>('SELECT dari, jumlah FROM potongan WHERE rangkaian = ? ORDER BY dari', r).toArray();
      return Response.json({ rangkaian: r, jumlah: this.#k.jumlah, potongan } satisfies IsiRiwayat);
    }
    if (m && Number(m[1]) === this.#k.rangkaian) {
      // Isinya sudah gzip, tetapi baru diberi label di utama.ts; label di sini membuat Worker mengurainya di tengah jalan.
      const GZ = { 'Content-Type': 'application/octet-stream' };
      if (m[2] === 'ekor') { const k = this.#k, dari = k.jumlah - k.ekor.length; return new Response(await padat(k.ekor.join('\n')), { headers: { ...GZ, 'X-Dari': String(dari) } }); }
      const b = this.#sql.exec<{ isi: ArrayBuffer }>('SELECT isi FROM potongan WHERE rangkaian = ? AND dari = ?', Number(m[1]), Number(m[2])).toArray()[0];
      if (b) return new Response(b.isi, { headers: GZ });
    }
    return new Response('Tidak ada', { status: 404 });
  }

  async #penonton(q: Request): Promise<Response> {
    const alamat = (q.headers.get('CF-Connecting-IP') ?? '-').slice(0, 64), maks = Number(this.env.MAKS_PENONTON) || 1000;
    if (this.ctx.getWebSockets().length >= maks) return new Response('Penuh', { status: 503 });
    if (this.ctx.getWebSockets(alamat).length >= (this.env.F1_TIRUAN ? maks : MAKS_PER_ALAMAT)) return new Response('Terlalu banyak sambungan', { status: 429 });
    const potret = await this.#potret(), k = this.#k, lewat = potret ? k.jumlah - potret.jumlah : 0;
    // Dari sini tidak ada lagi jeda. Potret bisa berumur sampai sedetik, jadi pesan yang terlanjur dibagikan di sela itu dikirim menyusul.
    const { 0: luar, 1: dalam } = new WebSocketPair(); this.ctx.acceptWebSocket(dalam, [alamat]);
    dalam.send(this.#kabar()); if (potret && potret.rangkaian === k.rangkaian) { dalam.send(potret.isi); if (lewat > 0 && lewat <= k.ekor.length) dalam.send(JSON.stringify({ jenis: 'pesan', rangkaian: k.rangkaian, dari: potret.jumlah, baris: k.ekor.slice(-lewat) })); }
    return new Response(null, { status: 101, webSocket: luar });
  }
  /** Soket ini satu arah. Yang mengirim sesuatu diputus supaya tidak menghabiskan jatah. */
  override webSocketMessage(w: WebSocket): void { w.close(1008, 'hanya baca'); }
  override webSocketClose(w: WebSocket, kode: number): void { try { w.close(kode === 1005 || kode === 1006 ? 1000 : kode); } catch { /* sudah tertutup */ } }

  /** Dibangunkan cron. Menyambung hanya di sekitar jadwal sesi. */
  async periksa(): Promise<{ keadaan: string; penonton: number; jumlah: number; potongan: number }> {
    const j = await this.#jadwal(), perlu = !!sesiSekitar(j.filter((s) => !s.batal), Date.now(), SEBELUM, SESUDAH);
    if (perlu) { this.#f1.mulai(); await this.#bangunkan(); }
    else if (this.#status.keadaan !== 'putus') { this.#f1.berhenti(); this.#jadwalkanTulis(true); await this.#tulis; }
    return { keadaan: this.#status.keadaan, penonton: this.ctx.getWebSockets().length, jumlah: this.#k.jumlah, potongan: this.#sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM potongan').one().n };
  }
  /** Selama sesi, objek yang dimulai ulang menyambung lagi sendiri paling lama semenit kemudian, tanpa menunggu cron. */
  async #bangunkan(): Promise<void> { if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now() + 30_000); }
  override async alarm(): Promise<void> { if (this.env.LIVE_AKTIF === '1') await this.periksa(); else if (this.#status.keadaan !== 'putus') this.#f1.berhenti(); }

  async #jadwal(): Promise<SesiKalender[]> {
    const t = this.#sql.exec<{ diambil: number; isi: string }>('SELECT diambil, isi FROM jadwal WHERE id = 1').toArray()[0], lama = t ? JSON.parse(t.isi) as SesiKalender[] : [];
    if (t && Date.now() - t.diambil < 3 * 3_600_000) return lama;
    try {
      const th = new Date().getUTCFullYear(), r = await fetch(`${asalWeb(this.env)[0]}/data/jadwal-${th}.json`, { signal: AbortSignal.timeout(15_000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const isi = await r.json() as SesiKalender[]; this.#sql.exec('INSERT OR REPLACE INTO jadwal VALUES (1, ?, ?)', Date.now(), JSON.stringify(isi)); return isi;
    } catch (e) { console.error('jadwal:', String(e)); return lama; }
  }
}
