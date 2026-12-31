/** Susunan yang sedang dipakai, terpisah untuk tiap kelompok sesi dan untuk PC atau HP. Semuanya tersimpan di layar ini saja. */
import { NAMA } from '../bersama/Merek.tsx';
import { jenisSesi } from '../../../inti/klasemen.ts';
import type { Sesi } from '../../../inti/sesi.ts';
import { BUKAN_RACE, bacaBerkas, bacaPohon, KHUSUS_RACE, PANEL, susunanJadi, type BerkasSusunan, type Jadi, type Kelompok, type Panel, type Simpul } from '../../../inti/susunan.ts';
import { baca, tulis, useSetelan } from './setelan.ts';

export const NAMA_KELOMPOK: Record<Kelompok, string> = { practice: 'Practice', qualifying: 'Qualifying', race: 'Race', sprint: 'Sprint', 'sprint-qualifying': 'Sprint Qualifying' };
export const kelompokAsli = (s: Sesi): Kelompok => { const j = jenisSesi(s) ?? 'practice', sprint = /sprint|shootout/i.test(String(s.topik.SessionInfo?.Name)); return j === 'practice' || !sprint ? j : j === 'race' ? 'sprint' : 'sprint-qualifying'; };
const INDUK: Partial<Record<Kelompok, Kelompok>> = { sprint: 'race', 'sprint-qualifying': 'qualifying' };

interface Pakai { /** Kunci susunan jadi atau susunan sendiri. */ dari: string; /** Ada bila sudah diubah. */ pc?: Simpul; hp?: Panel[] }
export interface Sendiri { id: string; nama: string; kelompok: Kelompok; pc?: Simpul; hp?: Panel[] }
export interface Susunan {
  kelompok: Kelompok; /** Sprint atau Sprint Qualifying yang bisa dipisah. */ asli: Kelompok; pisah: boolean; setPisah: (x: boolean) => void;
  jadi: Jadi[]; sendiri: Sendiri[]; dari: string; nama: string; berubah: boolean; pc: Simpul; hp: Panel[]; tersedia: Panel[];
  pilih: (kunci: string) => void; ubah: (x: { pc?: Simpul; hp?: Panel[] }) => void; kembalikan: () => void; simpan: (nama: string) => void; hapus: (id: string) => void; berkas: () => BerkasSusunan; impor: (teks: string) => string;
}
export function useSusunan(s: Sesi, layar: 'pc' | 'hp', besar: boolean): Susunan {
  const asli = kelompokAsli(s), [pisahan, setPisahan] = useSetelan<Kelompok[]>('susunan-pisah', []), pisah = pisahan.includes(asli), kelompok = INDUK[asli] && !pisah ? INDUK[asli]! : asli;
  const kunci = `susunan:${layar}:${kelompok}`, [p, setP] = useSetelan<Pakai>(kunci, { dari: 'bawaan' }), [semua, setSemua] = useSetelan<Sendiri[]>(`susunan-saya:${layar}`, []);
  const jadi = susunanJadi(kelompok, besar), sendiri = semua.filter((x) => (INDUK[x.kelompok] ?? x.kelompok) === (INDUK[kelompok] ?? kelompok)), milik = sendiri.find((x) => x.id === p.dari), j = jadi.find((x) => x.kunci === p.dari) ?? jadi[0]!, race = kelompok === 'race' || kelompok === 'sprint';
  // Simpanan lama atau rusak tidak boleh membuat layar kosong.
  const pc = bacaPohon(p.pc) ?? bacaPohon(milik?.pc) ?? j.pc, sah = (x?: Panel[]) => { const a = x?.filter((y) => Object.hasOwn(PANEL, y)); return a?.length ? a : null; }, hp = sah(p.hp) ?? sah(milik?.hp) ?? j.hp;
  return {
    kelompok, asli, pisah, setPisah: (x) => { if (x) { const induk = baca<Pakai>(`susunan:${layar}:${INDUK[asli]}`, { dari: 'bawaan' }); tulis(`susunan:${layar}:${asli}`, induk); } setPisahan(x ? [...pisahan, asli] : pisahan.filter((y) => y !== asli)); },
    jadi, sendiri, dari: milik ? milik.id : j.kunci, nama: milik?.nama ?? j.nama, berubah: !!(layar === 'pc' ? p.pc : p.hp), pc, hp, tersedia: (Object.keys(PANEL) as Panel[]).filter((x) => (race ? !BUKAN_RACE.includes(x) : !KHUSUS_RACE.includes(x))),
    pilih: (k) => setP({ dari: k }), ubah: (x) => setP({ dari: p.dari, pc, hp, ...x }), kembalikan: () => setP({ dari: p.dari }),
    simpan: (nama) => { const id = `saya-${Date.now().toString(36)}`; setSemua([...semua, { id, nama: nama.trim().slice(0, 40) || 'Susunanku', kelompok, ...(layar === 'pc' ? { pc } : { hp }) }]); setP({ dari: id }); },
    hapus: (id) => { setSemua(semua.filter((x) => x.id !== id)); if (p.dari === id) setP({ dari: 'bawaan' }); },
    berkas: () => ({ sektor: 'susunan', versi: 1, nama: milik?.nama ?? j.nama, kelompok, ...(layar === 'pc' ? { pc } : { hp }) }),
    impor: (teks) => { const b = bacaBerkas(teks); if (!b) return `Berkas ini bukan susunan ${NAMA}.`; if (!b[layar]) return `Susunan ini dibuat untuk ${layar === 'pc' ? 'HP' : 'PC'}.`; const id = `saya-${Date.now().toString(36)}`, sama = (INDUK[b.kelompok] ?? b.kelompok) === (INDUK[kelompok] ?? kelompok); setSemua([...semua, { id, nama: b.nama, kelompok: b.kelompok, [layar]: b[layar] }]); if (sama) setP({ dari: id }); return sama ? `"${b.nama}" dipasang.` : `"${b.nama}" disimpan untuk ${NAMA_KELOMPOK[b.kelompok]}.`; },
  };
}
