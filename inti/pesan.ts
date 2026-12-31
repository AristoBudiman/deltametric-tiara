/**
 * Bentuk pesan tunggal untuk live, rekaman, dan replay, beserta pengurai bingkai SignalR Core.
 * Urutan sambungan dan jenis pesan dipelajari dari `signalr.py` milik proyek pitwall (MIT, Aryan Yadav; docs/LISENSI.md).
 */
import { objek, type Objek } from './gabung.ts';
import { utc } from './waktu.ts';

/** Keadaan lengkap, dikirim saat berlangganan. Menggantikan semua yang ada. */
export interface PesanAwal { jenis: 'awal'; terima: number; topik: Objek }
/** Perubahan satu topik. `terima` dan `waktu` dalam milidetik UTC. */
export interface PesanUbah { jenis: 'ubah'; terima: number; waktu: number; topik: string; data: any }
export type Pesan = PesanAwal | PesanUbah;

/** Topik yang diminta. */
export const TOPIK = [
  'Heartbeat', 'SessionInfo', 'SessionStatus', 'SessionData', 'DriverList', 'TimingData', 'TimingAppData',
  'TimingStats', 'TrackStatus', 'LapCount', 'ExtrapolatedClock', 'RaceControlMessages', 'TopThree',
  'WeatherData', 'LapSeries', 'TyreStintSeries', 'PitLaneTimeCollection', 'TeamRadio',
] as const;

export const PEMISAH = '\x1e';
export const JABAT_TANGAN = `{"protocol":"json","version":1}${PEMISAH}`;
export const LANGGANAN = (topik: readonly string[] = TOPIK) =>
  JSON.stringify({ type: 1, invocationId: '0', target: 'Subscribe', arguments: [topik] }) + PEMISAH;

function pesanUbah(isi: unknown, terima: number): PesanUbah | null {
  if (!Array.isArray(isi) || typeof isi[0] !== 'string' || isi[1] == null) return null;
  return { jenis: 'ubah', terima, waktu: utc(isi[2]) ?? terima, topik: isi[0], data: isi[1] };
}

export interface Bingkai {
  pesan: Pesan[];
  /** Balasan jabat tangan `{}` diterima. */
  siap: boolean;
  /** Alasan bila server menutup atau menolak. */
  galat: string | null;
  /** Bagian terakhir yang belum lengkap; sambungkan di depan bacaan berikutnya. */
  sisa: string;
}

/** Urai satu bacaan soket. Bagian yang rusak dilewati, tidak menggagalkan yang lain. */
export function uraiBingkai(teks: string, terima: number): Bingkai {
  const hasil: Bingkai = { pesan: [], siap: false, galat: null, sisa: '' };
  const bagian = teks.split(PEMISAH);
  hasil.sisa = bagian.pop() ?? '';
  for (const b of bagian) {
    if (!b.trim()) continue;
    let m: any;
    try { m = JSON.parse(b); } catch { continue; }
    if (!objek(m)) continue;
    if (m.type === undefined) {
      if (m.error) hasil.galat = String(m.error);
      else hasil.siap = true;
    } else if (m.type === 1 && m.target === 'feed') {
      const p = pesanUbah(m.arguments, terima);
      if (p) hasil.pesan.push(p);
    } else if (m.type === 3) {
      if (m.error) hasil.galat = String(m.error);
      else if (objek(m.result)) hasil.pesan.push({ jenis: 'awal', terima, topik: m.result });
    } else if (m.type === 7) {
      hasil.galat = m.error ? String(m.error) : 'ditutup server';
    }
  }
  return hasil;
}

/** Satu baris berkas rekaman. Baris rusak (misalnya terpotong saat listrik mati) menjadi null. */
export function uraiBaris(baris: string): Pesan | null {
  if (!baris.trim()) return null;
  let m: any;
  try { m = JSON.parse(baris); } catch { return null; }
  const terima = typeof m?.recv === 'number' ? Math.round(m.recv * 1000) : 0;
  if (objek(m?.init)) return { jenis: 'awal', terima: terima || (utc(m.init.Heartbeat?.Utc) ?? 0), topik: m.init };
  return pesanUbah(m?.feed, terima);
}

export function keBaris(p: Pesan): string {
  const recv = p.terima / 1000;
  return p.jenis === 'awal'
    ? JSON.stringify({ recv, init: p.topik })
    : JSON.stringify({ recv, feed: [p.topik, p.data, new Date(p.waktu).toISOString()] });
}
