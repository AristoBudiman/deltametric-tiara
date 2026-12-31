/** Kejadian yang layak diberitahukan, menurut pilihan penonton. Murni: layar yang memutuskan bagaimana menampilkan dan membunyikannya. */
import { jenisSesi } from './klasemen.ts';
import { uraiRC } from './pelanggaran.ts';
import type { Kejadian, Sesi } from './sesi.ts';
import { terjemahRC } from './terjemah.ts';

export const PILIHAN = {
  bendera: ['Bendera', 'Kuning, red flag, dan saat lintasan bersih lagi'],
  sc: ['Safety Car', 'Safety Car dan Virtual Safety Car, keluar dan berakhir'],
  mulai: ['Mulai dan selesai', 'Start, tiap bagian qualifying, dan bendera finis'],
  favorit: ['Pembalap favorit', 'Masuk pit, naik atau turun posisi, penalti, dan berhenti'],
} as const;
export type Pilihan = keyof typeof PILIHAN;
export type Nada = 'bahaya' | 'waspada' | 'hijau' | 'mulai' | 'favorit';
export interface Pemberitahuan { waktu: number; teks: string; nada: Nada; mobil?: string }

/** Jeda antar pemberitahuan yang sama, supaya kuning yang berkedip atau saling salip tidak menjadi rentetan. */
const JEDA: Partial<Record<Nada, number>> = { waspada: 20_000, hijau: 20_000, favorit: 0 }, JEDA_POSISI = 12_000;

export class Pemberi {
  #lalu = new Map<string, number>(); #lintasan = '1';
  /** `favorit` berisi kode pembalap. Kejadian harus diberikan berurutan, sesudah diterapkan ke `s`. */
  olah(K: readonly Kejadian[], s: Sesi, aktif: ReadonlySet<Pilihan>, favorit: ReadonlySet<string>): Pemberitahuan[] {
    const h: Pemberitahuan[] = [], kode = (m: string) => String(s.topik.DriverList?.[m]?.Tla ?? m), balap = jenisSesi(s) === 'race', posisi = new Map<string, { dari: number; ke: number; waktu: number }>();
    const beri = (kunci: string, jeda: number, p: Pemberitahuan) => { if (p.waktu - (this.#lalu.get(kunci) ?? -Infinity) < jeda) return; this.#lalu.set(kunci, p.waktu); h.push(p); };
    for (const k of K) {
      if (k.jenis === 'sesi-baru') { this.#lalu.clear(); this.#lintasan = '1'; }
      else if (k.jenis === 'status-lintasan') {
        const dulu = this.#lintasan; this.#lintasan = k.nilai; const sc = (x: string) => x === '4' || x === '6' || x === '7';
        const isi = ({ '2': ['bendera', 'waspada', 'Bendera kuning'], '5': ['bendera', 'bahaya', 'Red flag, sesi dihentikan'], '4': ['sc', 'bahaya', 'Safety Car keluar'], '6': ['sc', 'bahaya', 'Virtual Safety Car'], '7': ['sc', 'hijau', 'VSC segera berakhir'], '1': [sc(dulu) ? 'sc' : 'bendera', 'hijau', sc(dulu) ? 'Lintasan hijau, balapan lanjut' : 'Lintasan bersih'] } as const)[k.nilai as '1'];
        if (isi && aktif.has(isi[0]) && dulu !== k.nilai) beri(`lintasan${isi[2]}`, JEDA[isi[1]] ?? 0, { waktu: k.waktu, nada: isi[1], teks: isi[2] });
      } else if (k.jenis === 'status-sesi' && aktif.has('mulai')) {
        const q = jenisSesi(s) === 'qualifying' && s.bagian ? `${/sprint|shootout/i.test(String(s.topik.SessionInfo?.Name)) ? 'SQ' : 'Q'}${s.bagian}` : null, nama = balap ? 'Balapan' : q ?? 'Sesi';
        if (k.nilai === 'Started') beri('mulai', 5000, { waktu: k.waktu, nada: 'mulai', teks: `${nama} dimulai` }); else if (k.nilai === 'Finished') beri('selesai', 5000, { waktu: k.waktu, nada: 'mulai', teks: `${nama} selesai` });
      } else if (aktif.has('favorit') && 'mobil' in k && favorit.has(kode(k.mobil))) {
        const f = (kunci: string, teks: string) => beri(`${kunci}${k.mobil}`, 5000, { waktu: k.waktu, nada: 'favorit', teks: `${kode(k.mobil)} ${teks}`, mobil: k.mobil });
        if (k.jenis === 'pit-masuk' && balap) f('masuk', 'masuk pit'); else if (k.jenis === 'pit-keluar' && balap) f('keluar', `keluar pit di P${s.baris[k.mobil]?.Position ?? '?'}`);
        else if (k.jenis === 'berhenti' || k.jenis === 'tersingkir') beri(`henti${k.mobil}`, 600_000, { waktu: k.waktu, nada: 'favorit', teks: `${kode(k.mobil)} ${k.jenis === 'berhenti' ? 'berhenti di lintasan' : 'keluar dari sesi'}`, mobil: k.mobil });
        // Beberapa perpindahan dalam satu pesan dijadikan satu kalimat.
        else if (k.jenis === 'posisi') posisi.set(k.mobil, { dari: posisi.get(k.mobil)?.dari ?? k.dari, ke: k.ke, waktu: k.waktu });
      } else if (k.jenis === 'race-control' && aktif.has('favorit')) {
        const p = uraiRC(k.pesan), m = p.mobil.find((x) => favorit.has(kode(x))); if (m && /PENALTY|INVESTIGATION|BLACK AND WHITE|DELETED|DISQUALIF/.test(p.teks) && !/PENALTY SERVED/.test(p.teks)) beri(`rc${p.teks}`, 60_000, { waktu: k.waktu, nada: 'favorit', teks: terjemahRC(p.teks).teks, mobil: m });
      }
    }
    for (const [m, p] of posisi) if (p.dari !== p.ke && s.baris[m]?.InPit !== true) beri(`posisi${m}`, JEDA_POSISI, { waktu: p.waktu, nada: 'favorit', teks: `${kode(m)} ${p.ke < p.dari ? 'naik' : 'turun'} ke P${p.ke}`, mobil: m });
    return h;
  }
}
