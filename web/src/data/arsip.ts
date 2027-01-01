/** Kalender dan sesi lama, lewat server sendiri. */
import { useEffect, useState } from 'react';
import { JejakGps, JejakTelemetri } from '../../../inti/jejak.ts';
import { JejakLap } from '../../../inti/jejak-lap.ts';
import type { SesiKalender } from '../../../inti/jadwal.ts';
import { klasemen, type Baris } from '../../../inti/klasemen.ts';
import { laporan, type Laporan } from '../../../inti/laporan.ts';
import { linimasa, type Linimasa } from '../../../inti/linimasa.ts';
import type { BerkasSirkuit } from '../../../inti/lintasan.ts';
import type { Musim } from '../../../inti/musim.ts';
import { narasi, type Babak } from '../../../inti/narasi.ts';
import { uraiBaris, type Pesan } from '../../../inti/pesan.ts';
import { hasilResmi, muatMusim } from './musim.ts';
import { muatSirkuit, Siaran } from './siaran.ts';
import { alamat, buka, WEB } from './web.ts';

const jadwal = new Map<number, Promise<SesiKalender[]>>();
export function muatJadwal(tahun: number): Promise<SesiKalender[]> {
  let p = jadwal.get(tahun);
  if (!p) { p = fetch(alamat(`jadwal/${tahun}`)).then((r) => { if (!r.ok) throw new Error('Jadwal belum bisa diambil.'); return r.json() as Promise<SesiKalender[]>; }); p.catch(() => jadwal.delete(tahun)); jadwal.set(tahun, p); }
  return p;
}
/** Musim lalu, musim ini, dan berikutnya. `null` selama dimuat. */
export function useJadwal(): { sesi: SesiKalender[] | null; galat: boolean; ulang: () => void } {
  const [x, set] = useState<{ sesi: SesiKalender[] | null; galat: boolean }>({ sesi: null, galat: false }), [n, setN] = useState(0);
  useEffect(() => { let hidup = true; const t = new Date().getFullYear(); void Promise.allSettled([t - 1, t, t + 1].map(muatJadwal)).then((h) => { if (!hidup) return; const s = h.flatMap((y) => (y.status === 'fulfilled' ? y.value : [])); set({ sesi: s.length ? s : null, galat: !s.length }); }); return () => { hidup = false; }; }, [n]);
  return { ...x, ulang: () => { set({ sesi: null, galat: false }); setN(n + 1); } };
}
const pesanSesi = new Map<number, Promise<Pesan[]>>();
export function muatPesan(kunci: number): Promise<Pesan[]> {
  let p = pesanSesi.get(kunci);
  if (!p) { p = fetch(alamat(`replay/${kunci}`)).then(async (r) => { if (WEB && !r.ok) throw new Error('Versi web menyimpan beberapa balapan terakhir saja. Sesi lain bisa diputar di aplikasi Windows.'); if (!r.ok) throw new Error(r.status === 404 ? 'OpenF1 belum punya data sesi ini. Biasanya terisi beberapa jam sesudah sesi selesai.' : 'OpenF1 tidak bisa dihubungi, dan sesi ini belum tersimpan di laptop.'); return new TextDecoder().decode(await buka(r)).split('\n').flatMap((l) => uraiBaris(l) ?? []); }); p.catch(() => pesanSesi.delete(kunci)); if (pesanSesi.size > 2) pesanSesi.delete(pesanSesi.keys().next().value!); pesanSesi.set(kunci, p); }
  return p;
}
export const muatReplay = async (kunci: number): Promise<Siaran> => { const s = await Siaran.dari(await muatPesan(kunci), muatSirkuit); void susulkanJejak(kunci, s); return s; };
/** Klasemen diputar lebih dulu; GPS menyusul, lalu telemetri. Unduhan pertamanya bisa sampai satu menit. */
async function susulkanJejak(kunci: number, s: Siaran): Promise<void> {
  const ambil = async (j: string) => { const r = await fetch(alamat(`jejak/${kunci}/${j}`)); if (!r.ok) throw new Error(String(r.status)); return buka(r); };
  try { s.pasangJejak({ gps: JejakGps.buka(await ambil('gps')) }); s.pasangJejak({ telemetri: JejakTelemetri.buka(await ambil('telemetri')) }); } catch { s.pasangJejak({ gagal: true }); }
}

/** Balapan yang sudah selesai: keadaannya tetap di akhir, tetapi letak mobilnya bisa diminta pada saat mana pun. */
export class SiaranCerita extends Siaran {
  readonly akhir: Baris[]; readonly linimasa: Linimasa; readonly laporan: Laporan; readonly babak: Babak[]; readonly jejak: JejakLap; readonly musim: Musim | null;
  waktu = 0;
  constructor(pesan: Pesan[], sirkuit: BerkasSirkuit, musim: Musim | null) {
    super(pesan, sirkuit); this.pemutar.lompat(this.pemutar.akhir); this.musim = musim; this.akhir = klasemen(this.sesi); this.linimasa = linimasa(pesan);
    this.laporan = laporan(this.sesi, this.akhir, musim ? hasilResmi(musim, this.sesi)?.hasil ?? null : null); this.babak = narasi(this.linimasa, this.laporan);
    this.jejak = new JejakLap(this.sesi, this.lintasan, this.linimasa.momen.find((m) => m.jenis === 'mulai')?.waktu ?? this.linimasa.mulai); this.setel(this.jejak.akhir);
  }
  setel(t: number): void {
    this.waktu = t; const P = this.lintasan.panjang, u = this.jejak.urutan(t); this.letak.clear();
    for (const { mobil, letak } of u) if (letak.yakin > 0) this.letak.set(mobil, { ...this.lintasan.titik(letak.S), arah: this.lintasan.arah(letak.S), S: ((letak.S % P) + P) % P, jalur: 'lintasan', yakin: letak.yakin });
    const urut = u.map((x) => x.mobil).join(); if (urut !== this.#urut) { this.#urut = urut; this.baris = u.flatMap(({ mobil }, i) => { const b = this.akhir.find((x) => x.nomor === mobil); return b ? [{ ...b, posisi: i + 1 }] : []; }); this.kabari(); }
  }
  #urut = '';
}
const cerita = new Map<number, Promise<SiaranCerita>>();
export function muatCerita(kunci: number): Promise<SiaranCerita> {
  let p = cerita.get(kunci);
  if (!p) {
    p = muatPesan(kunci).then(async (pesan) => { const i = pesan.map((x) => (x.jenis === 'awal' ? x.topik.SessionInfo : null)).find(Boolean), c = i?.Meeting?.Circuit; if (!c) throw new Error('Datanya tidak menyebut sirkuit.'); const [b, m] = await Promise.all([muatSirkuit(Number(c.Key), String(c.ShortName)), muatMusim(Number(String(i.StartDate).slice(0, 4)))]); return new SiaranCerita(pesan, b, m); });
    p.catch(() => cerita.delete(kunci)); if (cerita.size > 2) cerita.delete(cerita.keys().next().value!); cerita.set(kunci, p);
  }
  return p;
}
