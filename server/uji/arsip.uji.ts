import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { Pemutar } from '../../inti/pemutar.ts';
import { uraiBaris } from '../../inti/pesan.ts';
import type { OpenF1 } from '../../inti/sumber/openf1.ts';
import type { Ambil } from '../../inti/sumber/ambil.ts';
import { Arsip, prakiraanSirkuit } from '../arsip.ts';
import { RiwayatLive, ServerLayar } from '../layar.ts';
import { Perekam } from '../rekaman.ts';

const b = JSON.parse(gunzipSync(readFileSync('uji/bahan/race-sao-paulo.json.gz')).toString('utf8')), folder = mkdtempSync(join(tmpdir(), 'sektor-'));
const api = { daftarSesi: async (t: number) => { if (t === 2025) throw new Error('putus'); return [b.sesi]; }, sesi: async (k: number) => (k === 11412 ? b.sesi : null), bahan: async () => b } as unknown as OpenF1;
const s = new ServerLayar({ web: folder, riwayat: new RiwayatLive(), perekam: new Perekam(folder), arsip: new Arsip(api, 'aset/sirkuit') }); let L = '';
beforeAll(async () => { L = `http://127.0.0.1:${await s.mulai()}/api`; }); afterAll(() => s.tutup());
it('jadwal dan replay disajikan sebagai pesan yang bisa diputar', async () => {
  expect(await (await fetch(`${L}/jadwal/2026`)).json()).toMatchObject([{ kunci: 11412, tempat: 'São Paulo', sirkuit: 14, batal: false }]);
  const p = new Pemutar((await (await fetch(`${L}/replay/11412`)).text()).split('\n').flatMap((x) => uraiBaris(x) ?? [])); p.lompat(p.akhir);
  expect(Number(p.sesi.topik.LapCount.CurrentLap)).toBe(71);
});
it('yang tidak ada dan yang gagal dibedakan', async () => { expect((await fetch(`${L}/replay/5`)).status).toBe(404); expect((await fetch(`${L}/jadwal/2025`)).status).toBe(503); expect((await fetch(`${L}/replay/x`)).status).toBe(404); });
it('prakiraan memakai letak sirkuitnya sendiri', async () => {
  const minta: string[] = [], ambil = (async (url: string) => { minta.push(url); return { isi: { hourly: { time: [1803380400, 1803384000], precipitation_probability: [40, null], precipitation: [0.6, 0] } }, diambil: 1, basi: false }; }) as Ambil, f = prakiraanSirkuit(ambil, 'aset/sirkuit');
  const x = await f(14); expect(minta[0]).toMatch(/latitude=-23\.70\d&longitude=-46\.6/); expect(x!.jam[0]).toMatchObject({ waktu: 1803380400000, peluangHujan: 40, hujanMm: 0.6 }); expect(x!.jam[1]!.peluangHujan).toBeNull(); expect(await f(999999)).toBeNull();
});
