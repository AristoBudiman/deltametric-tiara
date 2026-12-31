import { expect, it } from 'vitest';
import { klasemenMusim } from '../musim.ts';
import { lawanSetim, profilPembalap, profilTim } from '../profil.ts';
import { bahanMusim } from './bantu.ts';
const m = bahanMusim(2026), k = klasemenMusim(m.putaran);
it('profil pembalap cocok dengan klasemen', () => { for (const x of k.pembalap) { const p = profilPembalap(m, x.kunci)!; expect([p.nama, p.poin, p.posisi]).toEqual([x.nama, x.total, x.posisi]); expect(p.podium).toBeGreaterThanOrEqual(p.menang); } expect(k.pembalap.reduce((n, x) => n + profilPembalap(m, x.kunci)!.menang, 0)).toBe(m.putaran.filter((p) => p.jenis === 'race').length); expect(profilPembalap(m, 'XXX')).toBeNull(); });
it('poin tim adalah jumlah pembalapnya', () => { for (const x of k.tim) { const t = profilTim(m, x.kunci)!; expect(t.poin).toBe(x.total); expect(t.pembalap.reduce((n, p) => n + p.poin, 0)).toBe(x.total); expect(t.pembalap.length).toBeGreaterThanOrEqual(2); } });
it('melawan rekan setim: cermin satu sama lain', () => { const a = k.pembalap[0]!.kunci, l = lawanSetim(m, a)[0]!, z = lawanSetim(m, l.kode).find((x) => x.kode === a)!; expect([l.menang, l.kalah]).toEqual([z.kalah, z.menang]); });
