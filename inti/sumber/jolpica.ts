/** Jolpica-F1 (penerus Ergast): kalender, hasil, klasemen musim, dan letak sirkuit. */
import type { HasilMusim, Musim, Putaran } from '../musim.ts';
import { HARI, JAM, type Ambil } from './ambil.ts';

const DASAR = 'https://api.jolpi.ca/ergast/f1';

export interface SirkuitJ { circuitId: string; circuitName: string; Location: { lat: string; long: string; locality: string; country: string } }
export interface BalapanJ { season: string; round: string; raceName: string; date: string; time?: string; Circuit: SirkuitJ; [sesi: string]: unknown }
export interface KlasemenPembalap { posisi: number; poin: number; menang: number; kode: string; nama: string; tim: string }
export interface KlasemenTim { posisi: number; poin: number; menang: number; tim: string }

export class Jolpica {
  readonly #ambil: Ambil;
  constructor(ambil: Ambil) { this.#ambil = ambil; }

  async #minta(jalur: string, segar: number): Promise<any> {
    return (await this.#ambil<any>(`${DASAR}/${jalur}`, { segar })).isi?.MRData ?? {};
  }
  /** Bisa kosong untuk musim yang belum dimasukkan. */
  async kalender(tahun: number): Promise<BalapanJ[]> { return (await this.#minta(`${tahun}.json?limit=100`, 12 * JAM)).RaceTable?.Races ?? []; }
  async sirkuit(): Promise<SirkuitJ[]> { return (await this.#minta('circuits.json?limit=100', 30 * HARI)).CircuitTable?.Circuits ?? []; }
  async hasil(tahun: number, putaran: number): Promise<any[]> {
    return (await this.#minta(`${tahun}/${putaran}/results.json?limit=100`, 6 * JAM)).RaceTable?.Races?.[0]?.Results ?? [];
  }
  /** Semua hasil race dan Sprint satu musim. Jolpica memberi paling banyak 100 baris sekali minta. */
  async musim(tahun: number): Promise<Musim> {
    const kalender = await this.kalender(tahun), putaran = new Map<string, Putaran>();
    for (const [jalur, kunci, jenis] of [['results', 'Results', 'race'], ['sprint', 'SprintResults', 'sprint']] as const) {
      for (let mulai = 0, total = 1; mulai < total; mulai += 100) {
        const m = await this.#minta(`${tahun}/${jalur}.json?limit=100&offset=${mulai}`, JAM);
        total = Number(m.total) || 0;
        for (const r of m.RaceTable?.Races ?? []) {
          const k = `${r.round}${jenis}`;
          let p = putaran.get(k);
          if (!p) putaran.set(k, (p = { putaran: Number(r.round), jenis, nama: r.raceName, tanggal: r.date, hasil: [] }));
          for (const x of r[kunci] ?? []) p.hasil.push({ kode: x.Driver.code ?? x.Driver.driverId, nama: `${x.Driver.givenName} ${x.Driver.familyName}`, tim: x.Constructor.constructorId, posisi: Number(x.position), poin: Number(x.points) } satisfies HasilMusim);
        }
      }
    }
    // Musim yang sudah lewat: urutan dan poin resminya. Bila tidak bisa diambil, jumlahan sendiri tetap dipakai.
    const resmi = tahun < new Date().getUTCFullYear() || (kalender.length > 0 && kalender.every((r) => putaran.has(`${r.round}race`))) ? await Promise.all([this.klasemenPembalap(tahun), this.klasemenTim(tahun)]).then(([p, t]) => ({ pembalap: p.map(({ nama, posisi, poin }) => ({ nama, posisi, poin })), tim: t.map((x) => ({ nama: x.tim, posisi: x.posisi, poin: x.poin })) }), () => undefined) : undefined;
    return {
      ...(resmi?.pembalap.length ? { resmi } : {}), tahun, sumber: 'Jolpica-F1', kalender: kalender.map((r) => ({ putaran: Number(r.round), nama: r.raceName, tanggal: r.date, sprint: 'Sprint' in r })),
      // Sprint berlangsung sebelum balapan utama di akhir pekan yang sama.
      putaran: [...putaran.values()].sort((a, b) => a.putaran - b.putaran || Number(a.jenis === 'race') - Number(b.jenis === 'race')),
    };
  }
  async klasemenPembalap(tahun: number): Promise<KlasemenPembalap[]> {
    const l = (await this.#minta(`${tahun}/driverstandings.json?limit=100`, 6 * JAM)).StandingsTable?.StandingsLists?.[0]?.DriverStandings ?? [];
    return l.map((x: any) => ({
      posisi: Number(x.position ?? x.positionText) || 0, poin: Number(x.points), menang: Number(x.wins),
      kode: x.Driver?.code ?? x.Driver?.familyName ?? '', nama: `${x.Driver?.givenName ?? ''} ${x.Driver?.familyName ?? ''}`.trim(),
      tim: x.Constructors?.at(-1)?.name ?? '',
    }));
  }
  async klasemenTim(tahun: number): Promise<KlasemenTim[]> {
    const l = (await this.#minta(`${tahun}/constructorstandings.json?limit=100`, 6 * JAM)).StandingsTable?.StandingsLists?.[0]?.ConstructorStandings ?? [];
    return l.map((x: any) => ({ posisi: Number(x.position ?? x.positionText) || 0, poin: Number(x.points), menang: Number(x.wins), tim: x.Constructor?.name ?? '' }));
  }
}
