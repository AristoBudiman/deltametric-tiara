/**
 * Membangun ulang pesan berformat live dari tabel OpenF1, sehingga replay melewati jalur yang sama dengan live.
 * Gagasan awal: `openf1_replay.py` milik proyek f1-live-tracker (MIT, Shiva-prasad9; docs/LISENSI.md). Ditulis ulang, ditambah
 * mini-sektor, practice, qualifying, lap dihapus, dan sisa waktu.
 *
 * Yang tidak ada di OpenF1 dan karenanya ditaksir di sini: saat tiap mini-sektor dilewati (menurut letaknya di
 * berkas sirkuit, atau dibagi rata di dalam sektornya), sisa waktu sesi, dan saat mobil dinyatakan tersingkir. Waktu sektor dan lap asli.
 */
import type { Objek } from '../gabung.ts';
import { Lintasan, type BerkasSirkuit } from '../lintasan.ts';
import type { Pesan } from '../pesan.ts';
import { uraiLapDihapus } from '../sesi.ts';
import { median, tulisWaktu } from '../waktu.ts';
import type { BahanSesi, LapOF1, PitOF1 } from './openf1.ts';

const ms = (s: string) => Date.parse(s);
const ada = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const selisih = (d: number) => `+${tulisWaktu(d)}`;
/** Jeda dari akhir lap terakhir sampai mobil yang tidak lanjut dinyatakan tersingkir. */
const JEDA_TERSINGKIR = 90_000;

export function keJenisSesi(jenis: string): string {
  if (jenis === 'Race') return 'Race';
  return jenis === 'Qualifying' ? 'Qualifying' : 'Practice';
}

/** Jumlah peserta tiap bagian qualifying: 10 di bagian akhir, sisanya gugur sama banyak di dua bagian pertama. */
export function pesertaQualifying(mobil: number): number[] {
  return mobil <= 10 ? [mobil, mobil, mobil] : [mobil, 10 + Math.floor((mobil - 10) / 2), 10];
}

/** Rentang waktu tiap sektor sejauh bisa diketahui dari awal lap, akhir lap, dan waktu sektor. */
function rentang(l: LapOF1, mulai: number, akhir: number | null): [number, number][] {
  const s = [l.duration_sector_1, l.duration_sector_2, l.duration_sector_3].map((x) => (ada(x) ? x * 1000 : null));
  let b1 = s[0] !== null ? mulai + s[0]! : null;
  let b2 = b1 !== null && s[1] !== null ? b1 + s[1]! : null;
  if (akhir !== null) {
    b2 ??= s[2] !== null ? akhir - s[2]! : null;
    b1 ??= b2 !== null && s[1] !== null ? b2 - s[1]! : null;
  }
  const hasil: [number, number][] = [];
  if (b1 !== null && b1 > mulai) hasil[0] = [mulai, b1];
  if (b1 !== null && b2 !== null && b2 > b1) hasil[1] = [b1, b2];
  if (b2 !== null && akhir !== null && akhir > b2) hasil[2] = [b2, akhir];
  return hasil;
}

/** Kapan tiap mini-sektor lazim dilewati, sebagai bagian 0 sampai 1 dari lamanya sektor. Null bila letaknya belum diketahui. */
export function bagianMini(sirkuit: BerkasSirkuit | null | undefined, jumlah: number[]): number[][] | null {
  if (!sirkuit?.mini || !sirkuit.sektor || !sirkuit.waktu || !jumlah.every((n, i) => sirkuit.mini![i]?.length === n)) return null;
  const l = new Lintasan(sirkuit), b = [0, l.waktuDi(sirkuit.sektor[0]), l.waktuDi(sirkuit.sektor[1]), sirkuit.lap!];
  return sirkuit.mini.map((s, i) => s.map((v, j) => (j === s.length - 1 ? 1 : Math.min(1, Math.max(0, (l.waktuDi(v) - b[i]!) / (b[i + 1]! - b[i]!))))));
}

/** `sirkuit` memperhalus saat tiap mini-sektor dilewati; tanpa itu dibagi rata di dalam sektornya. */
export function pesanDariOpenF1(b: BahanSesi, sirkuit?: BerkasSirkuit | null): Pesan[] {
  const jenis = keJenisSesi(b.sesi.session_type);
  const balapan = jenis === 'Race', kuali = jenis === 'Qualifying';
  const keluar: Extract<Pesan, { jenis: 'ubah' }>[] = [];
  const kirim = (waktu: number, topik: string, data: any) => {
    if (Number.isFinite(waktu)) keluar.push({ jenis: 'ubah', terima: waktu, waktu, topik, data });
  };
  const td = (waktu: number, mobil: number | string, d: Objek) => kirim(waktu, 'TimingData', { Lines: { [mobil]: d } });

  const lap = new Map<number, LapOF1[]>();
  for (const l of [...b.lap].sort((x, y) => x.lap_number - y.lap_number)) lap.set(l.driver_number, [...(lap.get(l.driver_number) ?? []), l]);
  const rc = [...b.raceControl].sort((x, y) => x.date.localeCompare(y.date));
  const hasil = new Map(b.hasil.map((h) => [h.driver_number, h]));

  // Start race: awal lap 2 dikurangi lama lap 1. Sesi lain: jadwal, lalu dikoreksi Race Control.
  const start = [...lap.values()].flatMap((ls) => {
    const l1 = ls.find((l) => l.lap_number === 1), l2 = ls.find((l) => l.lap_number === 2);
    return l1 && l2?.date_start && ada(l1.lap_duration) ? [ms(l2.date_start) - l1.lap_duration * 1000] : [];
  });
  const mulai = balapan && start.length ? Math.min(...start) : ms(b.sesi.date_start);
  const awal = mulai - 10 * 60_000;

  // --- keadaan awal ---
  const posisi = [...b.posisi].sort((x, y) => x.date.localeCompare(y.date));
  const posisiAwal = new Map<number, number>();
  for (const g of b.grid) posisiAwal.set(g.driver_number, g.position);
  for (const p of posisi) if (!posisiAwal.has(p.driver_number)) posisiAwal.set(p.driver_number, p.position);
  const urut = [...b.pembalap].sort((x, y) => (posisiAwal.get(x.driver_number) ?? 99) - (posisiAwal.get(y.driver_number) ?? 99));
  const DriverList: Objek = {}, baris: Objek = {}, app: Objek = {};
  const mini = [1, 2, 3].map((i) => Math.max(0, ...b.lap.map((l) => (l as any)[`segments_sector_${i}`]?.length ?? 0)));
  const bagianWaktu = bagianMini(sirkuit, mini);
  urut.forEach((d, i) => {
    const n = String(d.driver_number), pos = i + 1;
    DriverList[n] = {
      RacingNumber: n, BroadcastName: d.broadcast_name ?? '', FullName: d.full_name ?? '', Tla: d.name_acronym ?? n, Line: pos,
      TeamName: d.team_name ?? '', TeamColour: d.team_colour ?? '', FirstName: d.first_name ?? '', LastName: d.last_name ?? '',
    };
    baris[n] = {
      Line: pos, Position: String(pos), RacingNumber: n, Retired: false, InPit: !balapan, PitOut: false, Stopped: false,
      Sectors: mini.map((k) => ({ Value: '', Segments: Array.from({ length: k }, () => ({ Status: 0 })) })),
      Speeds: { I1: { Value: '' }, I2: { Value: '' }, FL: { Value: '' }, ST: { Value: '' } },
      BestLapTime: { Value: '' }, LastLapTime: { Value: '', OverallFastest: false, PersonalFastest: false },
      ...(balapan ? { GapToLeader: '', IntervalToPositionAhead: { Value: '', Catching: false } } : {}),
      ...(kuali ? { KnockedOut: false, Cutoff: false, BestLapTimes: [{ Value: '' }, { Value: '' }, { Value: '' }],
        Stats: [0, 1, 2].map(() => ({ TimeDiffToFastest: '', TimeDifftoPositionAhead: '' })) } : {}),
      ...(jenis === 'Practice' ? { TimeDiffToFastest: '', TimeDiffToPositionAhead: '' } : {}),
    };
    app[n] = { RacingNumber: n, Line: pos, Stints: [], ...(balapan ? { GridPos: String(pos) } : {}) };
  });
  const lapTotal = Math.max(0, ...b.hasil.map((h) => h.number_of_laps ?? 0), ...b.lap.map((l) => l.lap_number));
  const s = b.sesi;
  const lokal = (t: string) => {
    const m = /^([+-])?(\d+):(\d+)/.exec(s.gmt_offset ?? '');
    const geser = m ? (Number(m[2]) * 60 + Number(m[3])) * (m[1] === '-' ? -60_000 : 60_000) : 0;
    return new Date(ms(t) + geser).toISOString().slice(0, 19);
  };
  const peserta = pesertaQualifying(b.pembalap.length);
  const topik: Objek = {
    SessionInfo: {
      Meeting: {
        Key: s.meeting_key, Name: b.pertemuan?.meeting_name ?? s.location, OfficialName: b.pertemuan?.meeting_official_name ?? '',
        Location: s.location, Country: { Key: s.country_key, Code: s.country_code, Name: s.country_name },
        Circuit: { Key: s.circuit_key, ShortName: s.circuit_short_name },
      },
      Key: s.session_key, Type: jenis, Name: s.session_name, StartDate: lokal(s.date_start), EndDate: lokal(s.date_end), GmtOffset: s.gmt_offset,
    },
    SessionStatus: { Status: 'Inactive' }, TrackStatus: { Status: '1', Message: 'AllClear' },
    DriverList, TimingData: { Lines: baris, ...(kuali ? { SessionPart: 1, NoEntries: peserta } : {}) }, TimingAppData: { Lines: app },
    RaceControlMessages: { Messages: [] }, SessionData: { Series: [], StatusSeries: [] },
    ...(balapan && lapTotal ? { LapCount: { CurrentLap: 1, TotalLaps: lapTotal } } : {}),
  };

  // --- lap, sektor, mini-sektor ---
  const lapSelesai: { waktu: number; mobil: number; lap: LapOF1 }[] = [];
  const akhirLap = new Map<number, number>();
  const akhirSetiapLap = new Map<LapOF1, number>();
  const pertamaSelesai = new Map<number, number>();
  for (const [mobil, ls] of lap) {
    ls.forEach((l, i) => {
      const t0 = l.date_start ? ms(l.date_start) : balapan && l.lap_number === 1 ? mulai : NaN;
      if (Number.isNaN(t0)) return;
      const lanjut = ls[i + 1];
      const berikut = lanjut?.date_start && lanjut.lap_number === l.lap_number + 1 ? ms(lanjut.date_start) : null;
      const hitung = ada(l.lap_duration) ? t0 + l.lap_duration * 1000 : null;
      // Lama out lap bisa memuat waktu di garasi, padahal `date_start`-nya saat keluar pit: awal lap berikutnya yang benar.
      const akhir = hitung !== null ? (berikut !== null && hitung > berikut + 1000 ? berikut : hitung) : balapan || !lanjut?.is_pit_out_lap ? berikut : null;

      const r = rentang(l, t0, akhir);
      let pertama = true;
      [l.segments_sector_1, l.segments_sector_2, l.segments_sector_3].forEach((seg, i) => {
        const rg = r[i];
        // Lap yang tidak selesai: sektornya tak punya waktu, jadi mini-sektornya tidak ditaruh di mana pun.
        if (rg && seg) seg.forEach((st, j) => {
          if (!ada(st) || st === 0) return;
          const d: Objek = { Sectors: { [i]: { Segments: { [j]: { Status: st } } } } };
          if (pertama) { // seperti aliran asli: mini-sektor pertama mengosongkan sisanya
            for (let a = 0; a < 3; a++) for (let c = 0; c < mini[a]!; c++) {
              if (a !== i || c !== j) ((d.Sectors[a] ??= { Segments: {} }).Segments)[c] = { Status: 0 };
            }
            pertama = false;
          }
          td(rg[0] + (rg[1] - rg[0]) * (bagianWaktu?.[i]?.[j] ?? (j + 1) / seg.length), mobil, d);
        });
        const nilai = (l as any)[`duration_sector_${i + 1}`];
        if (rg && ada(nilai) && i < 2) td(rg[1], mobil, {
          Sectors: { [i]: { Value: tulisWaktu(nilai) }, ...(i === 0 ? { 1: { Value: '' }, 2: { Value: '' } } : {}) },
          Speeds: { [i === 0 ? 'I1' : 'I2']: { Value: String((i === 0 ? l.i1_speed : l.i2_speed) ?? '') } },
        });
      });
      if (akhir === null) return;
      const d: Objek = { NumberOfLaps: l.lap_number };
      if (ada(l.duration_sector_3)) d.Sectors = { 2: { Value: tulisWaktu(l.duration_sector_3) } };
      if (ada(l.lap_duration)) { d.LastLapTime = { Value: tulisWaktu(l.lap_duration) }; lapSelesai.push({ waktu: akhir, mobil, lap: l }); }
      if (ada(l.st_speed)) d.Speeds = { ST: { Value: String(l.st_speed) } };
      td(akhir, mobil, d);
      akhirLap.set(mobil, akhir);
      akhirSetiapLap.set(l, akhir);
      pertamaSelesai.set(l.lap_number, Math.min(pertamaSelesai.get(l.lap_number) ?? Infinity, akhir));
    });
  }
  if (balapan) for (const [n, t] of pertamaSelesai) if (n < lapTotal) kirim(t, 'LapCount', { CurrentLap: n + 1 });

  // --- pit ---
  // `pit.date` adalah saat KELUAR pit lane (diukur terhadap rekaman asli: selisih median 0,09 detik).
  // Di luar race tabel itu hanya menandai awal out lap tanpa lamanya, jadi yang dipakai tanda out lap pada lapnya.
  const jumlahPit = new Map<number, number>();
  const masukPit = (t: number, mobil: number, lain: Objek = {}) => {
    const n = (jumlahPit.get(mobil) ?? 0) + 1;
    jumlahPit.set(mobil, n);
    td(t, mobil, { InPit: true, PitOut: false, NumberOfPitStops: n, ...lain });
  };
  const garisSetelah = (p: PitOF1) => {
    const t = lap.get(p.driver_number)?.find((l) => l.lap_number === p.lap_number + 1)?.date_start;
    return t ? ms(t) : null;
  };
  /** Lazimnya selama ini dari garis finis sampai keluar pit lane, untuk memperbaiki baris yang waktunya keliru. */
  const lazim = median(b.pit.flatMap((p) => { const g = garisSetelah(p); return g === null ? [] : [ms(p.date) - g]; })) ?? 0;
  if (balapan) for (const p of [...b.pit].sort((x, y) => x.date.localeCompare(y.date))) {
    const lama = p.lane_duration ?? p.pit_duration;
    const garis = garisSetelah(p);
    let keluarPit = ms(p.date);
    // Garis finis selalu dilewati di antara masuk dan keluar. Bila tidak, `date`-nya yang salah.
    if (garis !== null && ada(lama) && (keluarPit < garis || keluarPit - lama * 1000 > garis)) keluarPit = garis + lazim;
    // Tanpa lamanya, hanya garis finis yang pasti dilewati saat mobil sudah di pit lane.
    const masuk = ada(lama) ? keluarPit - lama * 1000 : garis !== null ? garis - 1 : keluarPit - 20_000;
    masukPit(masuk, p.driver_number);
    td(keluarPit, p.driver_number, { InPit: false, PitOut: true });
    td(keluarPit + 25_000, p.driver_number, { PitOut: false });
  }
  else for (const [mobil, ls] of lap) ls.forEach((l, i) => {
    if (!l.is_pit_out_lap || !l.date_start) return;
    const lalu = ls[i - 1];
    if (lalu?.date_start) {
      const s = [lalu.duration_sector_1, lalu.duration_sector_2, lalu.duration_sector_3].reduce<number>((n, x) => n + (x ?? 0), 0);
      const masuk = Math.min(ms(l.date_start) - 1000, ms(lalu.date_start) + (s > 0 ? s : 90) * 1000);
      masukPit(masuk, mobil, ada(lalu.lap_duration) ? {} : { NumberOfLaps: lalu.lap_number });
    }
    td(ms(l.date_start), mobil, { InPit: false, PitOut: true });
    const selesai = ls[i + 1]?.date_start;
    if (selesai) td(ms(selesai), mobil, { PitOut: false });
  });

  // --- ban ---
  const urutanStint = new Map<number, number>();
  for (const st of [...b.stint].sort((x, y) => x.driver_number - y.driver_number || x.stint_number - y.stint_number)) {
    const i = urutanStint.get(st.driver_number) ?? 0;
    urutanStint.set(st.driver_number, i + 1);
    const ls = lap.get(st.driver_number) ?? [];
    const l = ls.find((x) => x.lap_number >= st.lap_start && x.date_start);
    const umur = st.tyre_age_at_start ?? 0;
    const app = (t: number, d: Objek) => kirim(t, 'TimingAppData', { Lines: { [st.driver_number]: { Stints: { [i]: d } } } });
    app(st.lap_start <= 1 || !l?.date_start ? awal + 1 : ms(l.date_start) + 1,
      { Compound: st.compound ?? 'UNKNOWN', New: String(umur === 0), TotalLaps: umur, StartLaps: umur });
    for (const x of ls) if (x.lap_number >= st.lap_start && x.lap_number <= st.lap_end && x.date_start && ada(x.lap_duration)) {
      app((akhirSetiapLap.get(x) ?? ms(x.date_start)) + 2, { TotalLaps: umur + x.lap_number - st.lap_start + 1 });
    }
  }

  // --- posisi dan gap ---
  for (const p of posisi) if (ms(p.date) > awal) td(ms(p.date), p.driver_number, { Position: String(p.position), Line: p.position });
  const teksGap = (x: number | string | null) => (ada(x) ? selisih(x) : String(x ?? ''));
  for (const v of b.selang) if (ms(v.date) >= mulai) {
    td(ms(v.date), v.driver_number, { GapToLeader: teksGap(v.gap_to_leader), IntervalToPositionAhead: { Value: teksGap(v.interval) } });
  }

  // --- Race Control, status lintasan, bagian sesi, sisa waktu ---
  let nomorRc = 0, nomorBagian = 0;
  const jalan: { dari: number; sampai: number; bagian: number }[] = [];
  const hapus: { waktu: number; r: NonNullable<ReturnType<typeof uraiLapDihapus>> }[] = [];
  const mulaiBagian: number[] = [];
  let adaStart = false;
  for (const m of rc) {
    const t = ms(m.date), teks = m.message ?? '', atas = teks.toUpperCase();
    kirim(t, 'RaceControlMessages', { Messages: { [nomorRc++]: {
      Utc: m.date.slice(0, 19), ...(m.lap_number ? { Lap: m.lap_number } : {}), Category: m.category ?? 'Other', Message: teks,
      ...(m.flag ? { Flag: m.flag } : {}), ...(m.scope ? { Scope: m.scope } : {}), ...(ada(m.sector) ? { Sector: m.sector } : {}),
      ...(ada(m.driver_number) ? { RacingNumber: String(m.driver_number) } : {}),
    } } });
    const sc = /^(VSC|VIRTUAL SAFETY CAR) (DEPLOYED|ENDING)/.exec(atas);
    const status = sc ? (sc[2] === 'DEPLOYED' ? ['6', 'VSCDeployed'] : ['7', 'VSCEnding'])
      : /^SAFETY CAR DEPLOYED/.test(atas) ? ['4', 'SCDeployed']
      : m.flag === 'RED' ? ['5', 'Red']
      : (m.flag === 'CLEAR' || m.flag === 'GREEN') && m.scope === 'Track' ? ['1', 'AllClear'] : null;
    if (status) kirim(t, 'TrackStatus', { Status: status[0], Message: status[1] });
    const h = uraiLapDihapus(teks);
    if (h) hapus.push({ waktu: t, r: h });

    const ss = /^SESSION (STARTED|RESUMED|ABORTED|FINISHED)/.exec(atas)?.[1];
    if (!ss) continue;
    const bagian = m.qualifying_phase ?? 1;
    if (ss === 'STARTED' || ss === 'RESUMED') {
      adaStart = true;
      if (kuali && bagian !== nomorBagian) {
        kirim(t, 'SessionData', { Series: { [bagian - 1]: { Utc: m.date, QualifyingPart: bagian } } });
        kirim(t, 'TimingData', { SessionPart: bagian, Lines: bagian > 1 ? Object.fromEntries(b.hasil
          .filter((x) => (x.position ?? 99) > peserta[bagian - 1]!).map((x) => [x.driver_number, { KnockedOut: true }])) : {} });
        nomorBagian = bagian;
        mulaiBagian[bagian - 1] = t;
      }
      jalan.push({ dari: t, sampai: NaN, bagian });
      kirim(t, 'SessionStatus', { Status: 'Started' });
    } else {
      const j = jalan.at(-1);
      if (j && Number.isNaN(j.sampai)) j.sampai = t;
      kirim(t, 'SessionStatus', { Status: ss === 'ABORTED' ? 'Aborted' : 'Finished' });
    }
  }
  if (!adaStart) kirim(mulai, 'SessionStatus', { Status: 'Started' });
  // Sisa waktu dihitung dari lamanya sesi benar-benar berjalan. Tidak dipakai untuk race: batas 2 jamnya lain aturan.
  if (!balapan) jalan.forEach((j, i) => {
    if (Number.isNaN(j.sampai)) return;
    const sisa = jalan.slice(i).filter((x) => x.bagian === j.bagian && !Number.isNaN(x.sampai)).reduce((n, x) => n + x.sampai - x.dari, 0);
    const jam = (d: number) => new Date(Math.max(0, Math.round(d / 1000)) * 1000).toISOString().slice(11, 19);
    kirim(j.dari, 'ExtrapolatedClock', { Utc: new Date(j.dari).toISOString(), Remaining: jam(sisa), Extrapolating: true });
    kirim(j.sampai, 'ExtrapolatedClock', { Utc: new Date(j.sampai).toISOString(), Remaining: jam(sisa - (j.sampai - j.dari)), Extrapolating: false });
  });

  terbaik(lapSelesai, hapus, jenis, mulaiBagian, td);

  // --- cuaca ---
  for (const c of b.cuaca) {
    const teks = (x: unknown) => (x == null ? '' : String(x));
    kirim(ms(c.date), 'WeatherData', {
      AirTemp: teks(c.air_temperature), TrackTemp: teks(c.track_temperature), Humidity: teks(c.humidity), Pressure: teks(c.pressure),
      WindSpeed: teks(c.wind_speed), WindDirection: teks(c.wind_direction), Rainfall: teks(c.rainfall),
    });
  }

  // --- team radio: alamat rekaman penuh, bukan jalur relatif seperti di aliran live ---
  (b.radio ?? []).filter((x) => /^https:\/\/livetiming\.formula1\.com\//.test(x.recording_url ?? '')).sort((x, y) => x.date.localeCompare(y.date)).forEach((x, i) => kirim(ms(x.date), 'TeamRadio', { Captures: { [i]: { Utc: x.date, RacingNumber: String(x.driver_number), Path: x.recording_url } } }));

  // --- mobil yang tidak menyelesaikan race ---
  if (balapan) for (const d of b.pembalap) {
    const h = hasil.get(d.driver_number);
    if (!h?.dnf && !h?.dns) continue;
    const terakhir = lap.get(d.driver_number)?.findLast((l) => l.date_start)?.date_start;
    const t = h.dns ? mulai : Math.max(akhirLap.get(d.driver_number) ?? mulai, terakhir ? ms(terakhir) : mulai) + JEDA_TERSINGKIR;
    td(t, d.driver_number, { Retired: true, Stopped: true });
  }

  keluar.sort((x, y) => x.waktu - y.waktu); // stabil: urutan pembuatan dipertahankan pada waktu yang sama
  return [{ jenis: 'awal', terima: awal, topik }, ...keluar.filter((p) => p.waktu >= awal)];
}

/** Lap terbaik, tanda ungu/hijau, dan selisih, dihitung ulang setiap ada lap selesai atau dihapus. */
function terbaik(
  selesai: { waktu: number; mobil: number; lap: LapOF1 }[],
  hapus: { waktu: number; r: NonNullable<ReturnType<typeof uraiLapDihapus>> }[],
  jenis: string, mulaiBagian: number[], td: (t: number, m: number, d: Objek) => void,
) {
  const kuali = jenis === 'Qualifying', balapan = jenis === 'Race';
  type C = { waktu: number; lap: number; dihapus: boolean };
  const catatan = new Map<number, C[][]>();
  const acara = [...selesai.map((x) => ({ t: x.waktu, x, h: null })), ...hapus.map((h) => ({ t: h.waktu, x: null, h: h.r }))].sort((a, b) => a.t - b.t);
  /** Lap yang dimulai di suatu bagian tetap milik bagian itu walau selesai setelah bendera. */
  const bagianPada = (t: number) => (kuali ? Math.max(0, mulaiBagian.findLastIndex((m) => m !== undefined && t >= m)) : 0);
  const min = (c: C[] | undefined) => c?.reduce<C | null>((a, x) => (!x.dihapus && (!a || x.waktu < a.waktu) ? x : a), null) ?? null;
  for (const a of acara) {
    let bagian: number;
    if (a.x) {
      const { mobil, lap } = a.x;
      bagian = bagianPada(ms(lap.date_start!));
      const per = catatan.get(mobil) ?? [[], [], []];
      catatan.set(mobil, per);
      const c: C = { waktu: lap.lap_duration!, lap: lap.lap_number, dihapus: false };
      per[bagian]!.push(c);
      const pribadi = min(per[bagian]) === c;
      const semua = Math.min(...[...catatan.values()].map((p) => min(p[bagian])?.waktu ?? Infinity));
      td(a.t, mobil, { LastLapTime: { OverallFastest: pribadi && c.waktu <= semua, PersonalFastest: pribadi } });
    } else {
      const c = catatan.get(Number(a.h.mobil))?.flat().findLast((x) => (a.h.waktu !== null ? Math.abs(x.waktu - a.h.waktu) < 0.0005 : x.lap === a.h.lap));
      if (!c) continue;
      c.dihapus = a.h.dihapus;
      bagian = catatan.get(Number(a.h.mobil))!.findIndex((p) => p.includes(c));
    }
    const urut = [...catatan].flatMap(([mobil, p]) => { const m = min(p[bagian]); return m ? [{ mobil, m }] : []; }).sort((x, y) => x.m.waktu - y.m.waktu);
    const mobil = a.x ? a.x.mobil : Number(a.h.mobil);
    if (!urut.some((u) => u.mobil === mobil)) {
      const kosong = { Value: '' };
      td(a.t, mobil, kuali
        ? { BestLapTime: kosong, BestLapTimes: { [bagian]: kosong }, Stats: { [bagian]: { TimeDiffToFastest: '', TimeDifftoPositionAhead: '' } } }
        : balapan ? { BestLapTime: kosong } : { BestLapTime: kosong, TimeDiffToFastest: '', TimeDiffToPositionAhead: '' });
    }
    if (balapan) { // di race hanya baris mobil itu sendiri yang berubah
      const m = urut.find((u) => u.mobil === mobil)?.m;
      if (m) td(a.t, mobil, { BestLapTime: { Value: tulisWaktu(m.waktu), Lap: m.lap } });
    } else urut.forEach((u, i) => {
      const best = { Value: tulisWaktu(u.m.waktu), Lap: u.m.lap };
      const kePertama = i ? selisih(u.m.waktu - urut[0]!.m.waktu) : '', keDepan = i ? selisih(u.m.waktu - urut[i - 1]!.m.waktu) : '';
      td(a.t, u.mobil, kuali
        ? { BestLapTime: best, BestLapTimes: { [bagian]: best }, Stats: { [bagian]: { TimeDiffToFastest: kePertama, TimeDifftoPositionAhead: keDepan } } }
        : { BestLapTime: best, TimeDiffToFastest: kePertama, TimeDiffToPositionAhead: keDepan });
    });
  }
}
