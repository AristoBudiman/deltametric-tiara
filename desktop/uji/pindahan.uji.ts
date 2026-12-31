import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { pindahkan } from '../pindahan.ts';

let L = '', B = ''; const isi = (f: string) => readFileSync(f, 'utf8');
beforeEach(() => {
  const d = mkdtempSync(join(tmpdir(), 'pindahan-')); L = join(d, 'Lama'); B = join(d, 'Baru'); for (const x of ['rekaman', 'logo-tim', 'Cache']) mkdirSync(join(L, x), { recursive: true });
  writeFileSync(join(L, 'setelan.json'), '{"malam":"true","setelan:favorit":"[1]"}'); writeFileSync(join(L, 'rekaman', 'a.jsonl.gz'), 'aaa'); writeFileSync(join(L, 'rekaman', 'b.jsonl.gz'), 'bbb'); writeFileSync(join(L, 'logo-tim', 'ferrari.svg'), '<svg/>'); writeFileSync(join(L, 'Cache', 'x'), 'x');
});
const lengkap = () => { expect(isi(join(B, 'rekaman', 'a.jsonl.gz')) + isi(join(B, 'rekaman', 'b.jsonl.gz')) + isi(join(B, 'logo-tim', 'ferrari.svg'))).toBe('aaabbb<svg/>'); expect(JSON.parse(isi(join(B, 'setelan.json')))['setelan:favorit']).toBe('[1]'); expect(existsSync(join(B, 'pindahan.json'))).toBe(true); };
describe('pindahan data', () => {
  it('semua ikut pindah, simpanan peramban tidak', () => { expect(pindahkan([L], B)).toEqual([]); lengkap(); expect(existsSync(join(B, 'Cache'))).toBe(false); expect(existsSync(join(L, 'rekaman'))).toBe(false); });
  it('hanya sekali', () => { pindahkan([L], B); mkdirSync(join(L, 'rekaman')); writeFileSync(join(L, 'rekaman', 'c'), 'c'); pindahkan([L], B); expect(existsSync(join(B, 'rekaman', 'c'))).toBe(false); });
  it('tanpa folder lama tidak terjadi apa-apa', () => { expect(pindahkan([join(L, 'tidak-ada'), B], B)).toEqual([]); expect(existsSync(B)).toBe(false); });
  it('beda drive: disalin utuh, lalu yang lama dihapus', () => { expect(pindahkan([L], B, { ganti: () => { throw new Error('EXDEV'); }, salin: copyFileSync })).toEqual([]); lengkap(); expect(existsSync(join(L, 'setelan.json'))).toBe(false); });
  it('gagal di tengah tidak menghilangkan apa pun dan bisa diulang', () => {
    let n = 0; const g = pindahkan([L], B, { ganti: () => { throw new Error('EBUSY'); }, salin: (a, b) => { if (++n > 2) throw new Error('EBUSY'); copyFileSync(a, b); } });
    expect(g.length).toBeGreaterThan(0); expect(existsSync(join(B, 'pindahan.json'))).toBe(false); for (const x of ['a.jsonl.gz', 'b.jsonl.gz']) expect(existsSync(join(L, 'rekaman', x)) || existsSync(join(B, 'rekaman', x))).toBe(true);
    // Aplikasi sempat dipakai sebelum dicoba lagi: pengaturan barunya menang, yang lama melengkapi.
    if (!existsSync(join(B, 'setelan.json'))) mkdirSync(B, { recursive: true }); const s = existsSync(join(B, 'setelan.json')) ? JSON.parse(isi(join(B, 'setelan.json'))) : {}; writeFileSync(join(B, 'setelan.json'), JSON.stringify({ ...s, malam: 'false' })); if (!existsSync(join(L, 'setelan.json'))) writeFileSync(join(L, 'setelan.json'), '{"malam":"true","setelan:favorit":"[1]"}');
    expect(pindahkan([L], B)).toEqual([]); lengkap(); expect(JSON.parse(isi(join(B, 'setelan.json'))).malam).toBe('false'); expect(readdirSync(B).some((x) => x.endsWith('.pindah'))).toBe(false);
  });
  it('salinan yang terpotong tidak menggantikan yang asli', () => { const g = pindahkan([L], B, { ganti: () => { throw new Error('EXDEV'); }, salin: (_a, b) => writeFileSync(b, 'a') }); expect(g.length).toBeGreaterThan(0); expect(isi(join(L, 'rekaman', 'a.jsonl.gz'))).toBe('aaa'); });
  it('rekaman yang sudah ada di tempat baru tidak ditimpa', () => { mkdirSync(join(B, 'rekaman'), { recursive: true }); writeFileSync(join(B, 'rekaman', 'a.jsonl.gz'), 'baru'); expect(pindahkan([L], B, { ganti: renameSync, salin: copyFileSync })).toEqual([]); expect(isi(join(B, 'rekaman', 'a.jsonl.gz'))).toBe('baru'); expect(isi(join(L, 'rekaman', 'a.jsonl.gz'))).toBe('aaa'); });
});
