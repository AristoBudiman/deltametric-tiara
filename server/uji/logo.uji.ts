import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Jolpica } from '../../inti/sumber/jolpica.ts';
import { bahanMusim } from '../../inti/uji/bantu.ts';
import { RiwayatLive, ServerLayar } from '../layar.ts';
import { bersihkanSvg, LogoTim } from '../logo.ts';
import { Perekam } from '../rekaman.ts';

const d = mkdtempSync(join(tmpdir(), 'sektor-logo-')), kepala = { 'X-Sektor': '1' }, musim = bahanMusim(2026);
const s = new ServerLayar({ web: d, riwayat: new RiwayatLive(), perekam: new Perekam(join(d, 'r')), logo: new LogoTim(join(d, 'logo-tim')), musim: async (t) => { if (t !== 2026) throw new Error('uji'); return musim; } });
let L = '', H = '';
beforeAll(async () => { L = `http://127.0.0.1:${await s.mulai()}`; const hp = await s.bukaHp(); H = `http://127.0.0.1:${hp.port}/${hp.kode}`; });
afterAll(() => s.tutup());
const UJI = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 2"><rect width="4" height="2" fill="#123"/></svg>', pasang = (n: string, body: string | Buffer, a = L, h: Record<string, string> = kepala) => fetch(`${a}/api/logo-tim/${n}`, { method: 'PUT', body: body as string, headers: h });

describe('logo tim', () => {
  it('SVG dibersihkan dari skrip dan alamat luar', () => {
    const k = bersihkanSvg(`<?xml version="1.0"?><!-- x --><svg onload="a()" xmlns:xlink="x"><script>alert(1)</script><a href="http://x"><g/></a><image href="http://x/y.png"/><use xlink:href="#a"/><script/><rect onclick='b()' style="fill:url(http://x)"/><foreignObject><p/></foreignObject></svg>`)!;
    expect(k).not.toMatch(/script|onload|onclick|http:|foreignObject/); expect(k).toContain('xlink:href="#a"'); expect(k).toContain('<rect'); expect(k).toContain('<g/>'); expect(k).not.toContain('</a>');
    expect(bersihkanSvg('<html></html>')).toBeNull(); expect(bersihkanSvg(UJI)).toBe(UJI);
  });
  it('dipasang dari laptop, dibaca dari HP, dengan nama dan isi yang diperiksa', async () => {
    expect(await (await fetch(`${L}/api/logo-tim`)).json()).toEqual({});
    expect((await pasang('ferrari.svg', UJI)).status).toBe(200);
    expect(await (await fetch(`${H}/api/logo-tim`)).json()).toEqual({ ferrari: 'api/logo-tim/ferrari.svg' });
    const r = await fetch(`${H}/api/logo-tim/ferrari.svg`); expect(await r.text()).toBe(UJI); expect(r.headers.get('content-security-policy')).toContain('sandbox');
    expect((await pasang('haas.svg', UJI, H)).status).toBe(403); expect((await pasang('haas.svg', UJI, L, {})).status).toBe(403);
    expect((await pasang('haas.png', 'bukan png')).status).toBe(422); expect((await pasang('lain.svg', UJI)).status).toBe(422);
    expect((await pasang('haas.png', Buffer.alloc(3 * 1024 * 1024))).status).toBe(413);
    expect((await fetch(`${L}/api/logo-tim/ferrari.svg`, { method: 'DELETE', headers: kepala })).status).toBe(200); expect(await (await fetch(`${L}/api/logo-tim`)).json()).toEqual({});
  });
});
describe('hasil musim', () => {
  it('disajikan server, dan kegagalan sumber terlihat sebagai 503', async () => {
    expect((await (await fetch(`${H}/api/musim/2026`)).json() as any).putaran).toHaveLength(29); expect((await fetch(`${L}/api/musim/2025`)).status).toBe(503);
  });
  it('disusun dari halaman-halaman Jolpica, Sprint sebelum balapan utama', async () => {
    const baris = (n: number, p = 0) => Array.from({ length: n }, (_, i) => ({ position: String(p + i + 1), points: '1', Driver: { code: `D${p + i}`, givenName: 'A', familyName: 'B' }, Constructor: { constructorId: 'rb' } }));
    const jawab: Record<string, unknown> = { '2026.json?limit=100': { RaceTable: { Races: [{ round: '1', raceName: 'X', date: '2026-01-01', Sprint: {} }] } }, '2026/results.json?limit=100&offset=0': { total: '120', RaceTable: { Races: [{ round: '1', raceName: 'X', date: '2026-01-01', Results: baris(100) }] } },
      '2026/results.json?limit=100&offset=100': { total: '120', RaceTable: { Races: [{ round: '1', raceName: 'X', date: '2026-01-01', Results: baris(20, 100) }] } }, '2026/sprint.json?limit=100&offset=0': { total: '3', RaceTable: { Races: [{ round: '1', raceName: 'X', date: '2026-01-01', SprintResults: baris(3) }] } } };
    const m = await new Jolpica(async (u) => ({ isi: { MRData: jawab[u.split('/f1/')[1]!] }, diambil: 0, basi: false }) as any).musim(2026);
    expect(m.putaran.map((p) => [p.jenis, p.hasil.length])).toEqual([['sprint', 3], ['race', 120]]); expect(m.kalender[0]!.sprint).toBe(true);
  });
});
