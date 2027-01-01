/** Isi halaman web yang bisa dibaca tanpa menjalankan aplikasinya: nama balapan, alamat, kalimat, dan bentuk datanya. Dipakai pembangun dan layar yang sama. */
import type { SesiKalender } from './jadwal.ts';

/** Nama balapan dalam bahasa Indonesia, dari nama Jolpica dan dari kota di OpenF1. */
const NAMA: Record<string, string> = { Australian: 'Australia', Chinese: 'China', Japanese: 'Jepang', 'Saudi Arabian': 'Arab Saudi', Canadian: 'Kanada', Monaco: 'Monako', Spanish: 'Spanyol', Austrian: 'Austria', British: 'Inggris', Belgian: 'Belgia', Hungarian: 'Hungaria', Dutch: 'Belanda', Italian: 'Italia', Singapore: 'Singapura', 'United States': 'Amerika Serikat', 'Mexico City': 'Meksiko', Mexican: 'Meksiko', Brazilian: 'Brasil', Portuguese: 'Portugal', Turkish: 'Turki', French: 'Prancis', German: 'Jerman', Malaysian: 'Malaysia', 'Bahrain Grand Prix in Malaysia': 'Bahrain di Malaysia' };
const KOTA: Record<string, string> = { Sakhir: 'Bahrain', Jeddah: 'Arab Saudi', Melbourne: 'Australia', Suzuka: 'Jepang', Shanghai: 'China', 'Miami Gardens': 'Miami', Montréal: 'Kanada', 'Monte Carlo': 'Monako', Portimão: 'Portugal', Silverstone: 'Inggris', Spielberg: 'Austria', 'Spa-Francorchamps': 'Belgia', Budapest: 'Hungaria', Zandvoort: 'Belanda', Monza: 'Italia', Madrid: 'Spanyol', Baku: 'Azerbaijan', Istanbul: 'Turki', 'Marina Bay': 'Singapura', Austin: 'Amerika Serikat', 'Mexico City': 'Meksiko', Lusail: 'Qatar', 'Yas Marina': 'Abu Dhabi', Imola: 'Emilia Romagna', 'São Paulo': 'Brasil', 'Kuala Lumpur': 'Bahrain di Malaysia' };
export const namaGP = (jolpica: string): string => { const n = jolpica.replace(/ Grand Prix$/, ''); return `GP ${NAMA[n] ?? n}`; };
export const namaPekan = (tempat: string): string => `GP ${KOTA[tempat] ?? tempat}`;
/** Nama pekan sebuah sesi. Tes pramusim bukan balapan, walau sirkuitnya sama. */
export const namaAcara = (s: SesiKalender): string => (/^Day \d/.test(s.nama) ? `Tes ${s.tempat}` : namaPekan(s.tempat));
/** "GP São Paulo" menjadi "sao-paulo". Alamat ini tidak boleh berubah lagi sesudah terbit. */
export const siput = (gp: string): string => gp.replace(/^GP /, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export interface BarisHasil { posisi: number; kode: string; nama: string; tim: string; grid: number | null; waktu: string; poin: number }
export interface Balapan { tahun: number; putaran: number; gp: string; siput: string; /** Hari balapan, "2026-12-06". */ tanggal: string; sirkuit: string; hasil: BarisHasil[]; sprint: BarisHasil[] }
const STATUS: [RegExp, string][] = [[/disqualif/i, 'Didiskualifikasi'], [/did not start|withdr/i, 'Tidak start'], [/not classified/i, 'Tidak masuk klasifikasi'], [/./, 'Tidak finis']];
/** Satu baris hasil Jolpica. Yang tertinggal putaran ditulis jumlah lapnya, bukan waktunya. */
export function barisHasil(r: any, lapPemenang: number): BarisHasil {
  const lap = Number(r.laps), finis = /^(finished|lapped|\+\d+ laps?)$/i.test(String(r.status)), selisih = lapPemenang - lap, grid = Number(r.grid);
  return {
    posisi: Number(r.position), kode: r.Driver.code ?? r.Driver.driverId, nama: `${r.Driver.givenName} ${r.Driver.familyName}`, tim: r.Constructor.constructorId, grid: grid > 0 ? grid : null, poin: Number(r.points),
    waktu: !finis ? STATUS.find(([p]) => p.test(String(r.status)))![1] : selisih > 0 ? `+${selisih} lap` : String(r.Time?.time ?? 'Finis'),
  };
}
/** Hasil semua balapan semusim dari halaman-halaman Jolpica, yang bisa memotong satu balapan di tengah. */
export function susunBalapan(tahun: number, race: readonly any[], sprint: readonly any[]): Balapan[] {
  const kumpul = (isi: readonly any[], k: string) => { const m = new Map<number, { r: any; h: any[] }>(); for (const r of isi) { const n = Number(r.round), x = m.get(n) ?? { r, h: [] }; x.h.push(...(r[k] ?? [])); m.set(n, x); } return m; };
  const baris = (h: any[] | undefined) => { const u = [...(h ?? [])].sort((a, b) => Number(a.position) - Number(b.position)); return u.map((x) => barisHasil(x, Number(u[0]?.laps))); }, S = kumpul(sprint, 'SprintResults');
  return [...kumpul(race, 'Results')].filter(([, x]) => x.h.length).sort(([a], [b]) => a - b).map(([putaran, { r, h }]) => { const gp = namaGP(String(r.raceName)); return { tahun, putaran, gp, siput: siput(gp), tanggal: String(r.date), sirkuit: String(r.Circuit?.circuitName ?? ''), hasil: baris(h), sprint: baris(S.get(putaran)?.h) }; });
}
/** "Max Verstappen menang, 12.594 detik di depan Oscar Piastri." */
export function kalimatMenang(h: readonly BarisHasil[]): string {
  const [a, b] = h; if (!a) return ''; const s = b && /^\+[\d.:]+$/.test(b.waktu) ? b.waktu.slice(1) : '';
  return `${a.nama} menang${s ? `, ${s.includes(':') ? s : `${s} detik`} di depan ${b!.nama}` : ''}.`;
}

const WIB = 'Asia/Jakarta', F = (o: Intl.DateTimeFormatOptions, z = WIB) => new Intl.DateTimeFormat('id-ID', { ...o, timeZone: z });
const hariJam = F({ weekday: 'short', day: 'numeric', month: 'short' }), jam = F({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), panjang = F({ day: 'numeric', month: 'long', year: 'numeric' }), utcPanjang = F({ day: 'numeric', month: 'long', year: 'numeric' }, 'UTC'), hariUtc = F({ weekday: 'short', day: 'numeric', month: 'short' }, 'UTC'), jamUtc = F({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, 'UTC');
/** "Min, 7 Mar 21.00", selalu WIB, supaya halaman jadi dan layarnya menulis hal yang sama. */
export const wib = (t: number): string => `${hariJam.format(t)} ${jam.format(t).replace(':', '.')}`;
export const tanggalWib = (t: number): string => panjang.format(t);
/** Tanggal tanpa jam ("2026-12-06") tidak boleh bergeser karena zona waktu. */
export const tanggalSaja = (iso: string): string => utcPanjang.format(Date.parse(`${iso}T00:00:00Z`));
/** Jam di sirkuitnya sendiri, atau teks kosong bila selisihnya tidak diketahui. Harinya disebut hanya kalau berbeda dari WIB. */
export function setempat(s: SesiKalender): string {
  if (s.selisih === undefined) return ''; const t = s.mulai + s.selisih * 60_000, hari = hariUtc.format(t);
  return `${hari === hariJam.format(s.mulai) ? '' : `${hari} `}${jamUtc.format(t).replace(':', '.')}`;
}

export interface BarisKlasemen { posisi: number; kunci: string; nama: string; tim: string; poin: number }
export interface IsiKlasemen { tahun: number; /** Semua balapan sudah selesai. */ akhir: boolean; sesudah: string; pembalap: BarisKlasemen[]; tim: BarisKlasemen[]; balapan: { putaran: number; gp: string; siput: string; tanggal: string; menang: string; tim: string }[] }
export interface IsiBalapan { balapan: Balapan; /** Nomor sirkuit untuk maketnya. */ sirkuit: number | null; /** Nomor sesi bila putar ulangnya ikut tersimpan di web. */ replay: number | null; sebelum: { gp: string; siput: string } | null; sesudah: { gp: string; siput: string } | null }
export interface IsiJadwal { tahun: number; sesi: SesiKalender[]; /** Pertemuan yang sudah punya halaman hasil. */ hasil: Record<number, string> }
export interface IsiBeranda { berikut: SesiKalender[]; terakhir: IsiBalapan | null; klasemen: IsiKlasemen | null }
export type Halaman = { jalur: string; judul: string; /** Sesi berikutnya, untuk kepala halaman. */ berikut: SesiKalender | null } & (
  | { jenis: 'beranda'; isi: IsiBeranda } | { jenis: 'live'; isi: { berikut: SesiKalender[] } } | { jenis: 'jadwal'; isi: IsiJadwal } | { jenis: 'klasemen'; isi: IsiKlasemen } | { jenis: 'balapan'; isi: IsiBalapan }
  /** Layar yang hanya ada di aplikasinya. */ | { jenis: 'layar'; isi: { tempat: string; nama: string } });
/** Nama berkas data sebuah halaman: "/balapan/2026/abu-dhabi" menjadi "hal-balapan-2026-abu-dhabi". */
export const berkasHalaman = (jalur: string): string => `hal${jalur === '/' ? '-beranda' : jalur.replaceAll('/', '-')}`;
