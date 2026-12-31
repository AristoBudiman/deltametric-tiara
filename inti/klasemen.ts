/** Baris klasemen siap tampil, dari keadaan sesi. */
import { daftar } from './gabung.ts';
import type { Sesi } from './sesi.ts';
import { detik, uraiGap, type Gap } from './waktu.ts';

export type JenisSesi = 'practice' | 'qualifying' | 'race';
export type StatusMobil = 'lintasan' | 'pit' | 'out-lap' | 'berhenti' | 'tersingkir' | 'gugur';
export interface Nilai { waktu: number | null; tercepat: boolean; terbaikPribadi: boolean }

export interface Baris {
  nomor: string; kode: string; nama: string; tim: string; warna: string | null;
  posisi: number | null; gap: Gap; interval: Gap; mengejar: boolean;
  lap: number; lapTerakhir: Nilai; lapTerbaik: number | null;
  sektor: Nilai[]; mini: number[][];
  ban: string | null; umurBan: number | null; banBaru: boolean | null; jumlahStop: number;
  status: StatusMobil;
}

export function jenisSesi(s: Sesi): JenisSesi | null {
  const i = s.topik.SessionInfo;
  const t = `${i?.Type ?? ''} ${i?.Name ?? ''}`.toLowerCase();
  if (/quali|shootout/.test(t)) return 'qualifying';
  if (/race|sprint/.test(t)) return 'race';
  return /practice|test|day \d/.test(t) ? 'practice' : null;
}

const nilai = (x: any): Nilai => ({ waktu: detik(x?.Value), tercepat: !!x?.OverallFastest, terbaikPribadi: !!x?.PersonalFastest });

const GAP_KOSONG: Gap = { jenis: 'tidak-ada' };

function statusMobil(t: any): StatusMobil {
  if (t.Retired) return 'tersingkir';
  if (t.KnockedOut) return 'gugur';
  if (t.Stopped) return 'berhenti';
  if (t.InPit) return 'pit';
  return t.PitOut ? 'out-lap' : 'lintasan';
}

export function klasemen(s: Sesi): Baris[] {
  const jenis = jenisSesi(s);
  const bagian = s.bagian;
  const hasil = s.mobil.map((nomor): Baris => {
    const t = s.baris[nomor] ?? {};
    const d = s.topik.DriverList?.[nomor] ?? {};
    const stint = s.stint(nomor).at(-1);
    // Qualifying menaruh selisih per bagian di `Stats`, practice di baris mobil, race di GapToLeader.
    const stat = jenis === 'qualifying' && bagian ? daftar(t.Stats).find(([i]) => i === bagian - 1)?.[1] : undefined;
    const posisi = Number(t.Position ?? t.Line ?? d.Line) || null;
    return {
      nomor, kode: d.Tla ?? nomor, nama: d.FullName ?? d.BroadcastName ?? nomor, tim: d.TeamName ?? '',
      warna: /^[0-9a-f]{6}$/i.test(d.TeamColour ?? '') ? `#${d.TeamColour}` : null,
      posisi,
      gap: jenis === 'race' && posisi === 1 ? { jenis: 'pemimpin' } : uraiGap(jenis === 'race' ? t.GapToLeader : stat?.TimeDiffToFastest || t.TimeDiffToFastest),
      interval: posisi === 1 ? GAP_KOSONG : uraiGap(jenis === 'race' ? t.IntervalToPositionAhead?.Value : stat?.TimeDifftoPositionAhead || t.TimeDiffToPositionAhead),
      mengejar: !!t.IntervalToPositionAhead?.Catching,
      lap: Number(t.NumberOfLaps) || 0,
      lapTerakhir: nilai(t.LastLapTime), lapTerbaik: detik(t.BestLapTime?.Value),
      sektor: [0, 1, 2].map((i) => nilai(daftar(t.Sectors).find(([j]) => j === i)?.[1])),
      mini: daftar(t.Sectors).map(([, x]) => daftar(x?.Segments).map(([, g]) => Number(g?.Status) || 0)),
      ban: stint?.Compound && !/UNKNOWN/.test(stint.Compound) ? String(stint.Compound) : null,
      umurBan: stint?.TotalLaps != null ? Number(stint.TotalLaps) : null,
      banBaru: stint?.New != null ? String(stint.New) === 'true' : null,
      jumlahStop: Number(t.NumberOfPitStops) || 0,
      status: statusMobil(t),
    };
  });
  return hasil.sort((a, b) => (a.posisi ?? 999) - (b.posisi ?? 999) || Number(a.nomor) - Number(b.nomor));
}
