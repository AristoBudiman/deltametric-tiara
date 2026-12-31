/** Seluruh sesi sebagai satu garis waktu: lap, bendera, pergantian pemimpin, dan pit. Untuk melompat di replay dan menyamakan dengan siaran TV. */
import { jenisSesi, klasemen } from './klasemen.ts';
import { Pemutar } from './pemutar.ts';
import type { Pesan } from './pesan.ts';
import type { Sesi } from './sesi.ts';

export type JenisBabak = 'kuning' | 'sc' | 'vsc' | 'merah';
export interface Momen { waktu: number; jenis: 'mulai' | 'finis' | 'bagian' | 'pemimpin' | 'pit' | 'tersingkir'; teks: string; mobil?: string }
export interface Linimasa { mulai: number; akhir: number; /** Saat pemimpin menyelesaikan tiap lap; hanya race. */ lap: { no: number; waktu: number }[]; babak: { jenis: JenisBabak; dari: number; sampai: number }[]; momen: Momen[] }

const BABAK: Record<string, JenisBabak> = { '2': 'kuning', '4': 'sc', '5': 'merah', '6': 'vsc', '7': 'vsc' };

export function linimasa(pesan: readonly Pesan[]): Linimasa {
  const h: Linimasa = { mulai: 0, akhir: 0, lap: [], babak: [], momen: [] }; let pemimpin = '', status = '1', bagian: number | null = null;
  // Rekaman bisa dimulai di tengah sesi: status awalnya ada di keadaan awal, bukan sebagai kejadian.
  const a = pesan[0]; let sesiLalu = a?.jenis === 'awal' ? String(a.topik.SessionStatus?.Status ?? '') : '';
  const kode = (s: Sesi, m: string) => String(s.topik.DriverList?.[m]?.Tla ?? m);
  const p = new Pemutar(pesan, {
    ulang() {},
    kejadian(k, s) {
      if (!k.length) return; const balap = jenisSesi(s) === 'race';
      for (const x of k) {
        if (x.jenis === 'status-lintasan' && x.nilai !== status) {
          const lama = h.babak.at(-1), jenis = BABAK[x.nilai]; if (lama && lama.sampai === Infinity && lama.jenis !== jenis) lama.sampai = x.waktu;
          if (jenis && (lama?.sampai !== Infinity)) h.babak.push({ jenis, dari: x.waktu, sampai: Infinity }); status = x.nilai;
        } else if (x.jenis === 'status-sesi') {
          if (x.nilai === 'Started') {
            const b = s.bagian; if ((b ?? 1) === 1 && sesiLalu !== 'Aborted' && !h.momen.some((m) => m.jenis === 'mulai')) h.momen.push({ waktu: x.waktu, jenis: 'mulai', teks: balap ? 'Lampu padam' : 'Sesi dimulai' });
            else if (b !== null && b !== bagian) h.momen.push({ waktu: x.waktu, jenis: 'bagian', teks: `Bagian ${b} dimulai` }); bagian = b;
          } else if (x.nilai === 'Finished' && (balap || (s.bagian ?? 3) === 3)) h.momen.push({ waktu: x.waktu, jenis: 'finis', teks: 'Bendera finis' });
          sesiLalu = x.nilai;
        } else if (balap && x.jenis === 'lap') {
          const n = h.lap.at(-1)?.no ?? 0; if (x.no > n) h.lap.push({ no: x.no, waktu: x.waktu });
          // Pemimpin dibaca di garis finis; di antaranya urutan bisa bolak-balik.
          if (x.no >= n) { const d = klasemen(s)[0]; if (d && d.nomor !== pemimpin) { if (pemimpin) h.momen.push({ waktu: x.waktu, jenis: 'pemimpin', teks: `${d.kode} memimpin`, mobil: d.nomor }); pemimpin = d.nomor; } }
        } else if (balap && x.jenis === 'pit-masuk') h.momen.push({ waktu: x.waktu, jenis: 'pit', teks: `${kode(s, x.mobil)} masuk box`, mobil: x.mobil });
        else if (balap && x.jenis === 'tersingkir') h.momen.push({ waktu: x.waktu, jenis: 'tersingkir', teks: `${kode(s, x.mobil)} keluar`, mobil: x.mobil });
      }
    },
  });
  p.lompat(p.akhir); h.mulai = p.mulai; h.akhir = p.akhir; for (const b of h.babak) if (b.sampai === Infinity) b.sampai = p.akhir;
  return h;
}

/** Lap yang sedang dijalani pemimpin pada saat itu. */
export const lapPada = (l: Linimasa, waktu: number): number | null => { if (!l.lap.length) return null; const i = l.lap.findIndex((x) => x.waktu > waktu); return i < 0 ? l.lap.at(-1)!.no : l.lap[i]!.no; };

/** Momen yang mudah dikenali di TV, untuk menyamakan tunda siaran. */
export function momenTv(sesi: Sesi, pesan: readonly Pesan[]): { lampu: number | null; putaran: { waktu: number; lap: number } | null } {
  let lampu: number | null = null, putaran: { waktu: number; lap: number } | null = null; const balap = jenisSesi(sesi) === 'race';
  for (let i = pesan.length - 1; i >= 0; i--) {
    const p = pesan[i]!; if (p.jenis !== 'ubah') continue;
    if (!putaran && p.topik === 'LapCount' && p.data?.CurrentLap > 1) putaran = { waktu: p.waktu, lap: Number(p.data.CurrentLap) };
    if (p.topik === 'SessionStatus' && p.data?.Status === 'Started') { lampu = p.waktu; if (!balap) break; }
  }
  return { lampu, putaran };
}
