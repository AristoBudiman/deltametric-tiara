/** Sesi mana yang sedang atau akan berlangsung, untuk memutuskan kapan menyambung ke F1. */
export interface SesiJadwal { mulai: number; akhir: number }
/** Data biasanya mulai mengalir sekitar setengah jam sebelumnya, dan sesi bisa molor jauh karena red flag. */
const SEBELUM = 30 * 60_000, SESUDAH = 90 * 60_000;

export function sesiSekitar<T extends SesiJadwal>(jadwal: readonly T[], kini: number, sebelum = SEBELUM, sesudah = SESUDAH): T | null {
  return [...jadwal].sort((a, b) => a.mulai - b.mulai).findLast((s) => kini >= s.mulai - sebelum && kini <= s.akhir + sesudah) ?? null;
}
export function sesiBerikut<T extends SesiJadwal>(jadwal: readonly T[], kini: number): T | null {
  return [...jadwal].sort((a, b) => a.mulai - b.mulai).find((s) => s.mulai > kini) ?? null;
}

/** Satu sesi di kalender, sejauh yang dibutuhkan layar. */
export interface SesiKalender extends SesiJadwal { kunci: number; pertemuan: number; jenis: string; nama: string; tempat: string; negara: string; sirkuit: number; namaSirkuit: string; batal: boolean; /** Waktu setempat dikurangi UTC, menit. */ selisih?: number }
interface SesiMentah { session_key: number; meeting_key: number; session_type: string; session_name: string; date_start: string; date_end: string; circuit_key: number; circuit_short_name: string; location: string; country_name?: string; gmt_offset?: string; is_cancelled?: boolean }
const menit = (x: string | undefined): number | undefined => { const m = /^([+-])?(\d+):(\d+)/.exec(x ?? ''); return m ? (Number(m[2]) * 60 + Number(m[3])) * (m[1] === '-' ? -1 : 1) : undefined; };
export const keKalender = (s: SesiMentah): SesiKalender => ({ kunci: s.session_key, pertemuan: s.meeting_key, mulai: Date.parse(s.date_start), akhir: Date.parse(s.date_end), jenis: s.session_type, nama: s.session_name, tempat: s.location, negara: s.country_name ?? '', sirkuit: s.circuit_key, namaSirkuit: s.circuit_short_name, batal: !!s.is_cancelled, ...(menit(s.gmt_offset) === undefined ? {} : { selisih: menit(s.gmt_offset)! }) });

export const raceUtama = (s: SesiKalender) => s.jenis === 'Race' && !/sprint/i.test(s.nama);
/** Balapan utama terakhir yang sudah selesai. */
export function balapanTerakhir(j: readonly SesiKalender[], kini: number): SesiKalender | null {
  return [...j].filter((s) => !s.batal && raceUtama(s) && s.akhir < kini).sort((a, b) => a.mulai - b.mulai).at(-1) ?? null;
}
export interface Pekan { pertemuan: number; tempat: string; negara: string; sirkuit: number; namaSirkuit: string; sesi: SesiKalender[]; sprint: boolean; tes: boolean; batal: boolean }
export function pekan(j: readonly SesiKalender[]): Pekan[] {
  const m = new Map<number, SesiKalender[]>(); for (const s of [...j].sort((a, b) => a.mulai - b.mulai)) m.set(s.pertemuan, [...(m.get(s.pertemuan) ?? []), s]);
  return [...m.values()].map((sesi) => { const s = sesi[0]!; return { pertemuan: s.pertemuan, tempat: s.tempat, negara: s.negara, sirkuit: s.sirkuit, namaSirkuit: s.namaSirkuit, sesi, sprint: sesi.some((x) => /sprint/i.test(x.nama)), tes: !sesi.some((x) => x.jenis === 'Race'), batal: sesi.every((x) => x.batal) }; });
}
/** "55 hari 16 jam", "3 jam 5 menit", "4 menit 9 detik": dua satuan terbesar saja. */
export function lamaTeks(ms: number): string {
  const d = Math.max(0, Math.floor(ms / 1000)), S: [number, string][] = [[Math.floor(d / 86400), 'hari'], [Math.floor(d / 3600) % 24, 'jam'], [Math.floor(d / 60) % 60, 'menit'], [d % 60, 'detik']], i = Math.min(2, Math.max(0, S.findIndex(([n]) => n > 0) < 0 ? 2 : S.findIndex(([n]) => n > 0)));
  return S.slice(i, i + 2).filter(([n], k) => n > 0 || k > 0).map(([n, x]) => `${n} ${x}`).join(' ');
}
