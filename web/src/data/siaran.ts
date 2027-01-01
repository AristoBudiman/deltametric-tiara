/** Satu sesi yang sedang ditampilkan: jam, keadaan, dan letak mobil. Semua layar membaca dari sini. */
import type { JamAliran } from '../../../inti/arus-live.ts';
import type { JejakGps, JejakTelemetri } from '../../../inti/jejak.ts';
import { klasemen, type Baris } from '../../../inti/klasemen.ts';
import { Lintasan, type BerkasSirkuit } from '../../../inti/lintasan.ts';
import { Gerak, Penaksir, selaraskan, type Jalur } from '../../../inti/penaksir.ts';
import { Pemutar } from '../../../inti/pemutar.ts';
import { uraiBaris, type Pesan } from '../../../inti/pesan.ts';
import type { Kejadian, Sesi } from '../../../inti/sesi.ts';

export interface Letak { x: number; y: number; z: number; arah: number; S: number; jalur: Jalur; yakin: number }
/** Lebih jauh dari ini dari garis mobil berarti GPS-nya cacat; di beberapa balapan memang begitu. */
const GPS_NYASAR = 45;
/** Klasemen cukup diperbarui empat kali sedetik; gerak mobil setiap bingkai. */
const JEDA_KLASEMEN = 250;

export class Siaran {
  readonly pemutar: Pemutar;
  readonly penaksir: Penaksir;
  readonly lintasan: Lintasan;
  baris: Baris[] = [];
  letak = new Map<string, Letak>();
  versi = 0;
  /** Terisi bila sesi ini sedang berlangsung. */
  live: JamAliran | null = null;
  /** GPS dan telemetri asli, hanya untuk sesi lama dan baru ada sesudah diunduh. */
  gps: JejakGps | null = null; telemetri: JejakTelemetri | null = null; jejakGagal = false;
  /** Versi web: detik dari kejadian di lintasan sampai F1 mengirimkannya. */
  jedaSumber: number | null = null;
  /** Tunda siaran, detik. */
  tunda = 0;
  #gerak = new Map<string, Gerak>();
  #dengar = new Set<() => void>(); #kejadian = new Set<(k: Kejadian[]) => void>();
  #lalu = 0; #klasemen = 0; #bingkai = 0;

  constructor(pesan: Pesan[], sirkuit: BerkasSirkuit) {
    this.lintasan = new Lintasan(sirkuit);
    this.penaksir = new Penaksir(this.lintasan);
    this.pemutar = new Pemutar(pesan, this.penaksir);
  }
  static async dari(pesan: Pesan[], sirkuit: (kunci: number, nama: string) => Promise<BerkasSirkuit>): Promise<Siaran> {
    const c = pesan.map((p) => (p.jenis === 'awal' ? p.topik.SessionInfo : p.topik === 'SessionInfo' ? p.data : null)).find((x) => x?.Meeting?.Circuit?.Key)?.Meeting.Circuit;
    if (!c) throw new Error('Datanya tidak menyebut sirkuit.');
    return new Siaran(pesan, await sirkuit(Number(c.Key), String(c.ShortName ?? c.Key)));
  }
  get sesi(): Sesi { return this.pemutar.sesi; }
  get jam(): number { return this.pemutar.posisi; }
  /** Detik sejak pesan live terakhir tiba; 0 untuk rekaman. */
  get diam(): number { return this.live ? this.live.diam(Date.now()) / 1000 : 0; }

  mulai(): () => void {
    this.pemutar.berjalan = true;
    const putar = (t: number) => {
      // Tab yang lama tersembunyi tidak boleh membuat jam meloncat.
      this.maju(Math.min(250, t - (this.#lalu || t)));
      this.#lalu = t;
      this.#bingkai = requestAnimationFrame(putar);
    };
    this.#bingkai = requestAnimationFrame(putar);
    return () => cancelAnimationFrame(this.#bingkai);
  }

  maju(lewat: number): void {
    const lalu = this.jam;
    const k = this.live ? this.pemutar.ikuti(this.live.jam(Date.now()) - this.tunda * 1000, lewat) : this.pemutar.detak(lewat); if (k.length) for (const f of this.#kejadian) f(k);
    if (this.jam < lalu) { this.#gerak.clear(); this.letak.clear(); }
    this.#klasemen -= lewat;
    if (this.#klasemen <= 0) {
      this.#klasemen = JEDA_KLASEMEN;
      this.baris = klasemen(this.sesi);
      this.kabari();
    }
    const S = new Map<string, number>(), asal = new Map<string, ReturnType<Penaksir['taksir']>>();
    for (const b of this.baris) {
      const t = this.penaksir.taksir(b.nomor, this.jam);
      if (!t || t.yakin <= 0) { this.letak.delete(b.nomor); continue; }
      let g = this.#gerak.get(b.nomor);
      if (!g) this.#gerak.set(b.nomor, (g = new Gerak(this.lintasan)));
      S.set(b.nomor, t.jalur === 'lintasan' ? g.maju(t.S, this.jam) : t.S);
      asal.set(b.nomor, t);
    }
    if (this.sesi.topik.LapCount) selaraskan(this.baris.filter((b) => b.status === 'lintasan').map((b) => b.nomor), S);
    for (const [m, s] of S) { const t = asal.get(m)!; this.letak.set(m, (this.gps && this.#asli(m, s, t)) || this.#di(m, s, t)); }
  }
  pasangJejak(x: { gps?: JejakGps; telemetri?: JejakTelemetri; gagal?: boolean }): void { if (x.gps) this.gps = x.gps; if (x.telemetri) this.telemetri = x.telemetri; if (x.gagal) this.jejakGagal = true; this.kabari(); }

  /** Letak menurut GPS. Tingginya diambil dari jalan di bawahnya supaya mobil tidak melayang; arahnya juga, karena GPS terlalu kasar untuk itu. */
  #asli(m: string, S: number, t: NonNullable<ReturnType<Penaksir['taksir']>>): Letak | null {
    const p = this.gps!.titik(m, this.jam); if (!p) return null;
    if (t.jalur === 'pit') return { ...p, z: this.#di(m, S, t).z, arah: this.#di(m, S, t).arah, S, jalur: 'pit', yakin: 1 };
    const q = this.lintasan.proyeksi(p.x, p.y, S, 700); if (q.jarak > GPS_NYASAR) return null;
    return { x: p.x, y: p.y, z: this.lintasan.titik(q.s).z, arah: this.lintasan.arah(q.s), S: q.s, jalur: t.jalur, yakin: 1 };
  }

  #di(_m: string, S: number, t: NonNullable<ReturnType<Penaksir['taksir']>>): Letak {
    const p = this.lintasan.berkas.pit;
    if (t.jalur === 'pit' && p) {
      const k = t.pit * (p.x.length - 1), i = Math.min(p.x.length - 2, Math.floor(k)), f = k - i;
      const c = (a: number[]) => a[i]! + (a[i + 1]! - a[i]!) * f;
      return { x: c(p.x), y: c(p.y), z: c(p.z), arah: Math.atan2(p.y[i + 1]! - p.y[i]!, p.x[i + 1]! - p.x[i]!), S, jalur: 'pit', yakin: 1 };
    }
    return { ...this.lintasan.titik(S), arah: this.lintasan.arah(S), S, jalur: t.jalur, yakin: t.yakin };
  }

  /** Riwayat lengkap menyusul sesudah layar terisi dari keadaan terkini. */
  lengkapi(pesan: Pesan[]): void { this.pemutar.ganti(pesan); this.#gerak.clear(); this.#klasemen = 0; this.maju(0); }
  lompat(ke: number): void { this.pemutar.lompat(ke); this.#gerak.clear(); this.letak.clear(); this.#klasemen = 0; this.maju(0); }
  protected kabari(): void { this.versi++; for (const f of this.#dengar) f(); }
  /** Kejadian yang baru lewat saat jam berjalan; lompatan tidak memanggilnya. */
  dengarKejadian(f: (k: Kejadian[]) => void): () => void { this.#kejadian.add(f); return () => { this.#kejadian.delete(f); }; }
  langganan = (f: () => void) => { this.#dengar.add(f); return () => { this.#dengar.delete(f); }; };
}

/** ?sirkuit= hanya untuk melihat maket lain saat pengembangan. */
export async function muatSirkuit(kunci: number, nama: string): Promise<BerkasSirkuit> {
  const s = await fetch(`${import.meta.env.BASE_URL}sirkuit/${Number(new URLSearchParams(location.search).get('sirkuit') ?? kunci)}.json`);
  if (!s.ok || !/json/.test(s.headers.get('content-type') ?? '')) throw new Error(`Bentuk sirkuit ${nama} belum ada.`);
  return await s.json() as BerkasSirkuit;
}
/** Rekaman dari server. `uji`: bahan pengembangan dari server dev; kosong berarti balapan São Paulo 2026. */
export async function muatRekaman(o: { nama: string } | { uji: string }): Promise<Siaran> {
  const r = await fetch('nama' in o ? `${import.meta.env.BASE_URL}api/rekaman/${encodeURIComponent(o.nama)}` : o.uji ? `/uji/sesi/${o.uji}` : '/uji/rekaman');
  if (!r.ok) throw new Error(`Server menjawab ${r.status}.`);
  const teks = 'nama' in o || o.uji ? await r.text() : await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).text();
  return Siaran.dari(teks.split('\n').flatMap((l) => uraiBaris(l) ?? []), muatSirkuit);
}
