/** Memilih lap dan pit dari data OpenF1 yang layak dijadikan bahan bentuk lintasan. */
import type { LapBersih, LewatPit } from './lintasan.ts';
import type { BahanSesi, LapOF1 } from './sumber/openf1.ts';
import { median } from './waktu.ts';

const ada = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Lap tanpa pit, bukan lap pertama, dan paling jauh 4% di atas median yang cepat. */
export function lapBersih(b: Pick<BahanSesi, 'lap' | 'pit'>): LapBersih[] {
  const pit = new Set(b.pit.flatMap((p) => [`${p.driver_number}.${p.lap_number}`, `${p.driver_number}.${p.lap_number + 1}`]));
  const layak = b.lap.filter((l): l is LapOF1 & { date_start: string; lap_duration: number } =>
    !!l.date_start && ada(l.lap_duration) && l.lap_number > 1 && !l.is_pit_out_lap && !pit.has(`${l.driver_number}.${l.lap_number}`));
  const lama = layak.map((l) => l.lap_duration).sort((x, y) => x - y);
  const batas = (median(lama.slice(0, Math.ceil(lama.length / 2))) ?? 0) * 1.04;
  return layak.filter((l) => l.lap_duration <= batas).map((l) => {
    const mulai = Date.parse(l.date_start);
    return {
      mobil: String(l.driver_number), mulai, selesai: mulai + l.lap_duration * 1000,
      ...(ada(l.duration_sector_1) && ada(l.duration_sector_2) ? { sektor: [l.duration_sector_1, l.duration_sector_2] as [number, number] } : {}),
    };
  });
}

/** `pit.date` adalah saat keluar pit lane. */
export function lewatPit(b: Pick<BahanSesi, 'pit'>): LewatPit[] {
  return b.pit.flatMap((p) => {
    const lama = p.lane_duration ?? p.pit_duration, keluar = Date.parse(p.date);
    return ada(lama) && lama < 60 ? [{ mobil: String(p.driver_number), masuk: keluar - lama * 1000, keluar }] : [];
  });
}
