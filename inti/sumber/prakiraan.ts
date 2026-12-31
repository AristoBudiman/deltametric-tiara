/** Prakiraan hujan dari Open-Meteo. Selalu ditampilkan sebagai prakiraan, terpisah dari cuaca terukur. */
import { MENIT, type Ambil } from './ambil.ts';

export interface JamPrakiraan { waktu: number; peluangHujan: number | null; hujanMm: number | null; suhu: number | null; angin: number | null }
export interface Prakiraan { jam: JamPrakiraan[]; diambil: number; basi: boolean }

export async function prakiraan(ambil: Ambil, lintang: number, bujur: number): Promise<Prakiraan> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lintang.toFixed(3)}&longitude=${bujur.toFixed(3)}`
    + '&hourly=precipitation_probability,precipitation,temperature_2m,wind_speed_10m&wind_speed_unit=ms&timeformat=unixtime&timezone=UTC&forecast_days=7';
  const { isi, diambil, basi } = await ambil<any>(url, { segar: 30 * MENIT });
  const h = isi?.hourly ?? {};
  return {
    diambil, basi,
    jam: (h.time ?? []).map((t: number, i: number) => ({
      waktu: t * 1000, peluangHujan: h.precipitation_probability?.[i] ?? null, hujanMm: h.precipitation?.[i] ?? null,
      suhu: h.temperature_2m?.[i] ?? null, angin: h.wind_speed_10m?.[i] ?? null,
    })),
  };
}
