/** OpenF1: data sesi yang sudah selesai, sejak 2023. CC BY-NC-SA 4.0. */
import { HARI, JAM, MENIT, type Ambil } from './ambil.ts';

const DASAR = 'https://api.openf1.org/v1';

export interface SesiOF1 {
  session_key: number; meeting_key: number; session_type: string; session_name: string;
  date_start: string; date_end: string; gmt_offset: string; year: number; is_cancelled?: boolean;
  circuit_key: number; circuit_short_name: string; location: string;
  country_key?: number; country_code?: string; country_name?: string;
}
export interface PertemuanOF1 { meeting_key: number; meeting_name: string; meeting_official_name?: string }
export interface PembalapOF1 {
  driver_number: number; broadcast_name?: string; full_name?: string; name_acronym?: string;
  team_name?: string; team_colour?: string; first_name?: string; last_name?: string;
}
type N = number | null | undefined;
export interface LapOF1 {
  driver_number: number; lap_number: number; date_start: string | null; lap_duration: N; is_pit_out_lap?: boolean;
  duration_sector_1: N; duration_sector_2: N; duration_sector_3: N;
  segments_sector_1?: N[] | null; segments_sector_2?: N[] | null; segments_sector_3?: N[] | null;
  i1_speed?: N; i2_speed?: N; st_speed?: N;
}
export interface PitOF1 { driver_number: number; date: string; lap_number: number; lane_duration?: N; pit_duration?: N; stop_duration?: N }
export interface StintOF1 { driver_number: number; stint_number: number; lap_start: number; lap_end: number; compound: string | null; tyre_age_at_start: N }
export interface PosisiOF1 { driver_number: number; date: string; position: number }
export interface SelangOF1 { driver_number: number; date: string; gap_to_leader: number | string | null; interval: number | string | null }
export interface RaceControlOF1 {
  date: string; message: string; category?: string | null; flag?: string | null; scope?: string | null;
  sector?: N; lap_number?: N; driver_number?: N; qualifying_phase?: N;
}
export interface CuacaOF1 {
  date: string; air_temperature: N; track_temperature: N; humidity: N; pressure: N; wind_speed: N; wind_direction: N; rainfall: N;
}
export interface HasilOF1 {
  driver_number: number; position: number | null; points?: N; number_of_laps: N; dnf?: boolean; dns?: boolean; dsq?: boolean;
  duration?: N | N[]; gap_to_leader?: N | string | (N | string)[];
}
export interface GridOF1 { driver_number: number; position: number; session_key: number }
export interface LokasiOF1 { driver_number: number; date: string; x: N; y: N; z: N }
export interface RadioOF1 { driver_number: number; date: string; recording_url: string }
export interface TelemetriOF1 { driver_number: number; date: string; speed: N; n_gear: N; throttle: N; brake: N; rpm: N; drs?: N }

export interface BahanSesi {
  sesi: SesiOF1; pertemuan: PertemuanOF1 | null; pembalap: PembalapOF1[]; lap: LapOF1[]; pit: PitOF1[]; stint: StintOF1[];
  posisi: PosisiOF1[]; selang: SelangOF1[]; raceControl: RaceControlOF1[]; cuaca: CuacaOF1[]; hasil: HasilOF1[]; grid: GridOF1[]; radio?: RadioOF1[];
}

export class OpenF1 {
  readonly #ambil: Ambil;
  readonly #sekarang: () => number;
  constructor(ambil: Ambil, sekarang: () => number = Date.now) { this.#ambil = ambil; this.#sekarang = sekarang; }

  async #minta<T>(jalur: string, segar: number): Promise<T[]> {
    const { isi } = await this.#ambil<unknown>(`${DASAR}/${jalur}`, { segar });
    return Array.isArray(isi) ? isi as T[] : []; // "No results found" datang sebagai objek
  }

  /** Data berubah beberapa jam setelah sesi (penalti, koreksi), sesudah itu tetap. */
  #segar(s: SesiOF1): number {
    const umur = this.#sekarang() - Date.parse(s.date_end);
    return umur > 3 * HARI ? Infinity : umur > 0 ? 6 * JAM : 10 * MENIT;
  }

  daftarSesi(tahun: number): Promise<SesiOF1[]> {
    return this.#minta(`sessions?year=${tahun}`, tahun < new Date(this.#sekarang()).getUTCFullYear() ? 30 * HARI : 6 * JAM);
  }
  async sesi(kunci: number): Promise<SesiOF1 | null> { return (await this.#minta<SesiOF1>(`sessions?session_key=${kunci}`, HARI))[0] ?? null; }

  /** Seluruh bahan replay kecuali GPS dan telemetri. */
  async bahan(sesi: SesiOF1): Promise<BahanSesi> {
    const segar = this.#segar(sesi);
    const q = <T>(nama: string) => this.#minta<T>(`${nama}?session_key=${sesi.session_key}`, segar);
    const balapan = sesi.session_type === 'Race';
    const [pertemuan, pembalap, lap, pit, stint, posisi, selang, raceControl, cuaca, hasil, grid, radio] = await Promise.all([
      this.#minta<PertemuanOF1>(`meetings?meeting_key=${sesi.meeting_key}`, segar),
      q<PembalapOF1>('drivers'), q<LapOF1>('laps'), q<PitOF1>('pit'), q<StintOF1>('stints'), q<PosisiOF1>('position'),
      balapan ? q<SelangOF1>('intervals') : [], q<RaceControlOF1>('race_control'), q<CuacaOF1>('weather'), q<HasilOF1>('session_result'),
      balapan ? this.#gridUntuk(sesi, segar) : [], q<RadioOF1>('team_radio'),
    ]);
    return { sesi, pertemuan: pertemuan[0] ?? null, pembalap, lap, pit, stint, posisi, selang, raceControl, cuaca, hasil, grid, radio };
  }

  /** Hanya lap dan pit: cukup untuk membangun bentuk sirkuit. */
  async lapDanPit(sesi: SesiOF1): Promise<Pick<BahanSesi, 'lap' | 'pit'>> {
    const segar = this.#segar(sesi);
    const [lap, pit] = await Promise.all([this.#minta<LapOF1>(`laps?session_key=${sesi.session_key}`, segar), this.#minta<PitOF1>(`pit?session_key=${sesi.session_key}`, segar)]);
    return { lap, pit };
  }

  /** Grid dicatat di bawah kunci sesi qualifying-nya; akhir pekan sprint punya dua. */
  async #gridUntuk(sesi: SesiOF1, segar: number): Promise<GridOF1[]> {
    const [grid, sesiPekan] = await Promise.all([
      this.#minta<GridOF1>(`starting_grid?meeting_key=${sesi.meeting_key}`, segar),
      this.#minta<SesiOF1>(`sessions?meeting_key=${sesi.meeting_key}`, segar),
    ]);
    const quali = sesiPekan
      .filter((s) => s.session_type === 'Qualifying' && s.date_start < sesi.date_start)
      .sort((a, b) => a.date_start.localeCompare(b.date_start)).at(-1);
    return grid.filter((g) => g.session_key === quali?.session_key);
  }

  lokasi(sesi: SesiOF1, dari: number, sampai: number) { return this.#potong<LokasiOF1>('location', sesi, dari, sampai); }
  telemetri(sesi: SesiOF1, dari: number, sampai: number) { return this.#potong<TelemetriOF1>('car_data', sesi, dari, sampai); }

  /** Dipotong per 10 menit untuk semua mobil: jauh lebih sedikit permintaan daripada per mobil. */
  async *#potong<T>(nama: string, sesi: SesiOF1, dari: number, sampai: number): AsyncGenerator<T[]> {
    const langkah = 10 * MENIT;
    const iso = (t: number) => new Date(t).toISOString().slice(0, 19);
    for (let t = Math.floor(dari / langkah) * langkah; t < sampai; t += langkah) {
      yield await this.#minta<T>(`${nama}?session_key=${sesi.session_key}&date>=${iso(t)}&date<${iso(t + langkah)}`, this.#segar(sesi));
    }
  }
}
