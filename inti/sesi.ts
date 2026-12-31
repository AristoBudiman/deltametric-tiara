/**
 * Keadaan sesi: menyimpan setiap topik, menggabung perubahan, dan mencatat riwayat
 * (lap, pit, mini-sektor) yang tidak disimpan aliran F1 sendiri.
 */
import { daftar, gabung, objek, salin, type Objek } from './gabung.ts';
import type { Pesan } from './pesan.ts';
import { detik } from './waktu.ts';

export interface Lap {
  no: number;
  /** Saat melewati garis, milidetik UTC menurut pesan. */
  selesai: number;
  waktu: number | null;
  sektor: [number | null, number | null, number | null];
  /** Indeks stint yang dipakai pada lap ini, null bila belum diketahui. */
  stint: number | null;
  masukPit: boolean;
  keluarPit: boolean;
  /** Status lintasan selain hijau yang sempat berlaku selama lap ini. */
  terganggu: boolean;
  posisi: number | null;
  /** Bagian qualifying (1, 2, 3), null untuk sesi lain. */
  bagian: number | null;
  dihapus: boolean;
}

export interface Pit { masuk: number; keluar: number | null; lap: number }
export interface Mini { waktu: number; sektor: number; segmen: number; status: number }

export interface Catatan {
  lap: Lap[];
  pit: Pit[];
  mini: Mini | null;
  /** Kecepatan tertinggi di tiap titik ukur, km/jam. */
  laju: Partial<Record<'I1' | 'I2' | 'FL' | 'ST', number>>;
  berjalan: {
    sektor: [number | null, number | null, number | null];
    masukPit: boolean; keluarPit: boolean; terganggu: boolean;
    stintMasuk: number | null;
    /** Waktu lap yang tiba lebih dulu daripada hitungan lapnya. */
    waktuDini: { nilai: number; tiba: number } | null;
  };
}

export interface Cuaca { waktu: number; udara: number; aspal: number; lembap: number; angin: number; /** Derajat, dari mana angin datang. */ arah: number; hujan: boolean }

export type Kejadian =
  | { jenis: 'sesi-baru'; waktu: number }
  | ({ jenis: 'mini'; mobil: string } & Mini)
  | { jenis: 'sektor'; mobil: string; waktu: number; sektor: number; nilai: number }
  | { jenis: 'lap'; mobil: string; waktu: number; no: number }
  | { jenis: 'pit-masuk' | 'pit-keluar' | 'berhenti' | 'tersingkir'; mobil: string; waktu: number }
  | { jenis: 'posisi'; mobil: string; waktu: number; dari: number; ke: number }
  | { jenis: 'status-lintasan' | 'status-sesi'; waktu: number; nilai: string }
  | { jenis: 'race-control'; waktu: number; pesan: Objek };

/** Waktu lap dan hitungan lap bisa tiba di pesan berbeda, tetapi selalu berdekatan. */
const BERDEKATAN = 10_000;

const catatanBaru = (): Catatan => ({ lap: [], pit: [], mini: null, laju: {}, berjalan: berjalanBaru() });
const berjalanBaru = (): Catatan['berjalan'] => ({
  sektor: [null, null, null], masukPit: false, keluarPit: false, terganggu: false, stintMasuk: null, waktuDini: null,
});

export class Sesi {
  topik: Objek = {};
  catatan: Record<string, Catatan> = {};
  /** Cuaca terukur sepanjang sesi, sekitar sekali semenit. */
  cuaca: Cuaca[] = [];
  /** Mobil yang terakhir membuat tiap mini-sektor ungu, menurut "sektor.segmen". */
  miniTercepat: Record<string, string> = {};
  /** Waktu pesan terbaru, milidetik UTC. Tidak pernah mundur selama satu sesi. */
  jam = 0;
  /** Waktu pesan terakhir selain Heartbeat. */
  dataTerakhir = 0;

  get baris(): Objek { return objek(this.topik.TimingData?.Lines) ? this.topik.TimingData.Lines : {}; }
  get kunci(): string { return String(this.topik.SessionInfo?.Key ?? ''); }
  get statusLintasan(): string { return String(this.topik.TrackStatus?.Status ?? '1'); }
  get statusSesi(): string { return String(this.topik.SessionStatus?.Status ?? ''); }

  /** Nomor mobil. `DriverList` juga pernah memuat kunci yang bukan pembalap. */
  get mobil(): string[] {
    const s = new Set<string>();
    for (const k of Object.keys(this.topik.DriverList ?? {})) if (/^\d+$/.test(k) && objek(this.topik.DriverList[k])) s.add(k);
    for (const k of Object.keys(this.baris)) if (/^\d+$/.test(k)) s.add(k);
    return [...s];
  }

  catat(mobil: string): Catatan { return (this.catatan[mobil] ??= catatanBaru()); }

  stint(mobil: string): any[] { return daftar(this.topik.TimingAppData?.Lines?.[mobil]?.Stints).map(([, v]) => v); }

  get bagian(): number | null {
    const b = Number(this.topik.TimingData?.SessionPart);
    if (b >= 1) return b;
    const seri = daftar(this.topik.SessionData?.Series).map(([, v]) => Number(v?.QualifyingPart)).filter((n) => n >= 1);
    return seri.at(-1) ?? null;
  }

  terapkan(p: Pesan): Kejadian[] {
    if (p.jenis === 'awal') return this.#muatAwal(p.topik, p.terima);
    const { topik, data, waktu } = p;
    const kejadian: Kejadian[] = [];
    if (topik === 'SessionInfo' && data?.Key != null && this.kunci && String(data.Key) !== this.kunci) {
      this.#kosongkan();
      kejadian.push({ jenis: 'sesi-baru', waktu });
    }
    this.jam = Math.max(this.jam, waktu);
    if (topik !== 'Heartbeat') this.dataTerakhir = Math.max(this.dataTerakhir, waktu);

    if (topik === 'TimingData' && data?._kf !== true && objek(data?.Lines)) {
      if (data.SessionPart !== undefined) (this.topik.TimingData ??= {}).SessionPart = data.SessionPart;
      for (const m of Object.keys(data.Lines)) if (objek(data.Lines[m])) this.#baris(m, data.Lines[m], waktu, kejadian);
    } else if (topik === 'TrackStatus' && data?.Status != null && String(data.Status) !== this.statusLintasan) {
      const nilai = String(data.Status);
      if (nilai !== '1') for (const c of Object.values(this.catatan)) c.berjalan.terganggu = true;
      kejadian.push({ jenis: 'status-lintasan', waktu, nilai });
    } else if (topik === 'SessionStatus' && data?.Status != null && String(data.Status) !== this.statusSesi) {
      kejadian.push({ jenis: 'status-sesi', waktu, nilai: String(data.Status) });
    } else if (topik === 'RaceControlMessages' && data?._kf !== true) {
      for (const [, r] of daftar(data?.Messages)) if (r?.Message) {
        this.#hapusLap(String(r.Message));
        kejadian.push({ jenis: 'race-control', waktu, pesan: salin(r) });
      }
    }
    this.topik[topik] = gabung(this.topik[topik], data);
    if (topik === 'WeatherData') this.#cuaca(waktu);
    return kejadian;
  }

  #cuaca(waktu: number) {
    const w = this.topik.WeatherData, n = (x: unknown) => Number(x) || 0; if (!w || w.AirTemp == null || w.AirTemp === '' || waktu - (this.cuaca.at(-1)?.waktu ?? 0) < 20_000) return;
    // Sensor aspal kadang mengirim 0 di tengah hari; bacaan itu dibuang, bukan digambar.
    if (n(w.TrackTemp) <= 0 && n(w.AirTemp) > 5) return;
    this.cuaca.push({ waktu, udara: n(w.AirTemp), aspal: n(w.TrackTemp), lembap: n(w.Humidity), angin: n(w.WindSpeed), arah: n(w.WindDirection), hujan: n(w.Rainfall) > 0 });
  }
  #kosongkan() { this.topik = {}; this.catatan = {}; this.cuaca = []; this.miniTercepat = {}; this.jam = 0; this.dataTerakhir = 0; }

  /** Setelah sambung ulang pada sesi yang sama, riwayat yang sudah dicatat dipertahankan. */
  #muatAwal(topik: Objek, terima: number): Kejadian[] {
    const berganti = this.kunci !== '' && String(topik.SessionInfo?.Key ?? '') !== this.kunci;
    if (berganti) this.#kosongkan();
    this.topik = salin(topik);
    this.jam = Math.max(this.jam, terima);
    for (const m of this.mobil) {
      const c = this.catat(m);
      // Pit yang keluarnya terlewat saat terputus ditutup tanpa mengarang lamanya.
      const terakhir = c.pit.at(-1);
      if (terakhir && terakhir.keluar === null && !this.baris[m]?.InPit) c.pit.pop();
      c.berjalan = { ...berjalanBaru(), keluarPit: !!this.baris[m]?.PitOut, terganggu: this.statusLintasan !== '1' };
      if (this.baris[m]?.InPit) c.berjalan.masukPit = true;
      const s = daftar(this.baris[m]?.Sectors);
      for (const [i, v] of s) if (i < 3) c.berjalan.sektor[i as 0] = detik(v?.Value);
    }
    return berganti ? [{ jenis: 'sesi-baru', waktu: terima }] : [];
  }

  #baris(m: string, d: Objek, waktu: number, kejadian: Kejadian[]) {
    const lama: Objek = this.baris[m] ?? {};
    const c = this.catat(m);
    const b = c.berjalan;
    const stintKini = this.stint(m).length - 1;

    if (d.InPit === true && !lama.InPit) {
      b.masukPit = true;
      b.stintMasuk = stintKini >= 0 ? stintKini : null;
      c.pit.push({ masuk: waktu, keluar: null, lap: Number(lama.NumberOfLaps ?? 0) + 1 });
      kejadian.push({ jenis: 'pit-masuk', mobil: m, waktu });
    }

    // Mini-sektor pertama yang statusnya sama dengan putaran lalu tidak dikirim; yang terlihat hanya sisanya dikosongkan.
    const statusLama = (i: number, j: number) => Number(daftar(daftar(lama.Sectors).find(([a]) => a === i)?.[1]?.Segments).find(([a]) => a === j)?.[1]?.Status ?? 0);
    const kosong = daftar(d.Sectors).flatMap(([, x]) => (objek(x) ? daftar(x.Segments) : [])).filter(([, g]) => Number(g?.Status) === 0).length;
    const putaranBaru = kosong >= 5 && statusLama(0, 0) > 0;
    const lewat = (i: number, j: number, status: number) => {
      c.mini = { waktu, sektor: i, segmen: j, status };
      kejadian.push({ jenis: 'mini', mobil: m, ...c.mini });
    };
    if (putaranBaru && daftar(d.Sectors).every(([i, x]) => i !== 0 || daftar(x?.Segments).every(([j]) => j !== 0))) lewat(0, 0, statusLama(0, 0));

    for (const [i, s] of daftar(d.Sectors)) {
      if (i > 2 || !objek(s)) continue;
      for (const [j, g] of daftar(s.Segments)) {
        const status = Number(g?.Status ?? 0);
        if (!status) continue;
        if (status === 2051) this.miniTercepat[`${i}.${j}`] = m;
        // Status yang berganti dari nilai lain adalah koreksi susulan (kuning menjadi hijau), bukan mobil yang lewat.
        if (statusLama(i, j) > 0 && !(putaranBaru && i === 0 && j === 0)) {
          if (c.mini?.sektor === i && c.mini.segmen === j) c.mini.status = status;
        } else lewat(i, j, status);
      }
      const nilai = detik(s.Value);
      if (nilai !== null) {
        const akhir = c.lap.at(-1);
        // Sektor 3 bisa menyusul setelah lapnya ditutup.
        if (i === 2 && akhir && akhir.sektor[2] === null && waktu - akhir.selesai < BERDEKATAN) akhir.sektor[2] = nilai;
        else b.sektor[i as 0] = nilai;
        kejadian.push({ jenis: 'sektor', mobil: m, waktu, sektor: i, nilai });
      }
    }

    for (const k of ['I1', 'I2', 'FL', 'ST'] as const) { const v = Number(d.Speeds?.[k]?.Value); if (v > 0 && v < 420) c.laju[k] = Math.max(v, c.laju[k] ?? 0); }
    const no = Number(d.NumberOfLaps ?? NaN);
    const noLama = Number(lama.NumberOfLaps ?? 0);
    if (no > noLama) this.#tutupLap(m, c, no, waktu, lama, d, kejadian);

    const lap = detik(d.LastLapTime?.Value);
    if (lap !== null) {
      const akhir = c.lap.at(-1);
      if (akhir && akhir.waktu === null && waktu - akhir.selesai < BERDEKATAN) akhir.waktu = lap;
      else if (!akhir || waktu - akhir.selesai >= BERDEKATAN) c.berjalan.waktuDini = { nilai: lap, tiba: waktu };
      else akhir.waktu = lap; // koreksi resmi
    }

    if (d.InPit === false && lama.InPit) {
      const p = c.pit.at(-1);
      if (p && p.keluar === null) p.keluar = waktu;
      c.berjalan.keluarPit = true;
      kejadian.push({ jenis: 'pit-keluar', mobil: m, waktu });
    }
    const ke = Number(d.Position), dari = Number(lama.Position);
    if (ke > 0 && dari > 0 && ke !== dari) kejadian.push({ jenis: 'posisi', mobil: m, waktu, dari, ke });
    if (d.Retired === true && !lama.Retired) kejadian.push({ jenis: 'tersingkir', mobil: m, waktu });
    else if (d.Stopped === true && !lama.Stopped) kejadian.push({ jenis: 'berhenti', mobil: m, waktu });
  }

  #tutupLap(m: string, c: Catatan, no: number, waktu: number, lama: Objek, d: Objek, kejadian: Kejadian[]) {
    const b = c.berjalan;
    const stintKini = this.stint(m).length - 1;
    const pitTerbuka = c.pit.at(-1)?.keluar === null;
    // Hitungan yang sempat mundur tidak boleh menghapus riwayat; lap bernomor sama cukup diganti.
    c.lap = c.lap.filter((l) => l.no !== no);
    c.lap.push({
      no, selesai: waktu,
      waktu: b.waktuDini && waktu - b.waktuDini.tiba < BERDEKATAN ? b.waktuDini.nilai : null,
      sektor: b.sektor,
      // Bila box terletak sebelum garis, stint baru bisa muncul sebelum lap ini ditutup.
      stint: b.masukPit && pitTerbuka && b.stintMasuk !== null ? b.stintMasuk : stintKini >= 0 ? stintKini : null,
      masukPit: b.masukPit, keluarPit: b.keluarPit, terganggu: b.terganggu || this.statusLintasan !== '1',
      posisi: Number(d.Position ?? lama.Position) || null,
      bagian: this.bagian, dihapus: false,
    });
    c.berjalan = { ...berjalanBaru(), terganggu: this.statusLintasan !== '1' };
    // Garis dilewati di dalam pit lane: lap berikutnya adalah out lap.
    if (pitTerbuka) c.berjalan.keluarPit = true;
    kejadian.push({ jenis: 'lap', mobil: m, waktu, no });
  }

  /**
   * "CAR 1 (NOR) TIME 1:12.345 DELETED - ... LAP 8 ..." atau "CAR 5 (BOR) LAP DELETED - ... LAP 6 ...".
   * "REINSTATED" mengembalikan lapnya.
   */
  #hapusLap(teks: string) {
    const r = uraiLapDihapus(teks);
    const lap = r && this.catatan[r.mobil]?.lap.findLast((l) =>
      r.waktu !== null ? l.waktu !== null && Math.abs(l.waktu - r.waktu) < 0.0005 : l.no === r.lap);
    if (lap) lap.dihapus = r!.dihapus;
  }
}

export interface LapDihapus { mobil: string; waktu: number | null; lap: number | null; dihapus: boolean }

export function uraiLapDihapus(teks: string): LapDihapus | null {
  const r = /^CAR (\d+) \([A-Z]+\) (?:LAP )?(?:TIME )?(\d+:\d+\.\d+)? ?(?:WAS |LAP )?(DELETED|REINSTATED)\b(.*)/i.exec(teks);
  if (!r) return null;
  const lap = / LAP (\d+)\b/i.exec(r[4]!);
  return { mobil: r[1]!, waktu: detik(r[2]), lap: lap ? Number(lap[1]) : null, dihapus: r[3]!.toUpperCase() === 'DELETED' };
}
