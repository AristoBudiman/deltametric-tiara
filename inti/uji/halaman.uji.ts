import { expect, it } from 'vitest';
import { barisHasil, berkasHalaman, kalimatMenang, namaAcara, namaGP, namaPekan, setempat, siput, susunBalapan, tanggalSaja, wib } from '../halaman.ts';
import { keKalender } from '../jadwal.ts';
import { penghitung, susunHalaman } from '../../alat/web/halaman.ts';
import { bahanMusim } from './bantu.ts';

const sesi = (o: object = {}) => keKalender({ session_key: 1, meeting_key: 9, session_type: 'Race', session_name: 'Race', date_start: '2027-03-07T14:00:00+00:00', date_end: '2027-03-07T16:00:00+00:00', circuit_key: 70, circuit_short_name: 'Yas Marina', location: 'Yas Marina', gmt_offset: '04:00:00', ...o });
const baris = (n: number, kode: string, o: object = {}) => ({ position: String(n), points: String(30 - n), laps: '58', grid: String(n), status: 'Finished', Driver: { code: kode, givenName: 'A', familyName: kode }, Constructor: { constructorId: 'mclaren' }, Time: { time: n === 1 ? '1:23:06.801' : `+${n}.500` }, ...o });

it('nama dan alamat balapan', () => {
  expect(['Japanese Grand Prix', 'São Paulo Grand Prix', 'Las Vegas Grand Prix'].map(namaGP)).toEqual(['GP Jepang', 'GP São Paulo', 'GP Las Vegas']);
  expect(['GP Abu Dhabi', 'GP São Paulo', 'GP Amerika Serikat'].map(siput)).toEqual(['abu-dhabi', 'sao-paulo', 'amerika-serikat']);
  expect(namaPekan('Yas Marina')).toBe('GP Abu Dhabi'); expect(namaPekan('Kota Baru')).toBe('GP Kota Baru'); expect(namaAcara(sesi({ session_name: 'Day 2', location: 'Sakhir' }))).toBe('Tes Sakhir');
  expect(berkasHalaman('/')).toBe('hal-beranda'); expect(berkasHalaman('/balapan/2026/abu-dhabi')).toBe('hal-balapan-2026-abu-dhabi');
});
it('jam ditulis dalam WIB dan waktu setempat, termasuk bila harinya berbeda', () => {
  const s = sesi(); expect(wib(s.mulai)).toBe('Min, 7 Mar 21.00'); expect(setempat(s)).toBe('18.00');
  const v = sesi({ date_start: '2027-11-21T04:00:00+00:00', gmt_offset: '-08:00:00' }); expect(wib(v.mulai)).toBe('Min, 21 Nov 11.00'); expect(setempat(v)).toBe('Sab, 20 Nov 20.00');
  expect(setempat(sesi({ gmt_offset: '05:30:00' }))).toBe('19.30'); expect(setempat(sesi({ gmt_offset: undefined }))).toBe(''); expect(tanggalSaja('2026-12-06')).toBe('6 Desember 2026');
});
it('hasil: tertinggal putaran, tidak finis, dan pit lane', () => {
  expect(barisHasil(baris(2, 'PIA'), 58)).toMatchObject({ posisi: 2, waktu: '+2.500', grid: 2 });
  expect(barisHasil(baris(9, 'GAS', { status: 'Lapped', laps: '57', grid: '0' }), 58)).toMatchObject({ waktu: '+1 lap', grid: null });
  expect(barisHasil(baris(20, 'STR', { status: 'Retired', laps: '12', Time: undefined }), 58).waktu).toBe('Tidak finis'); expect(barisHasil(baris(21, 'BOT', { status: 'Did not start', laps: '0' }), 58).waktu).toBe('Tidak start'); expect(barisHasil(baris(22, 'PER', { status: 'Disqualified' }), 58).waktu).toBe('Didiskualifikasi');
  expect(kalimatMenang([barisHasil(baris(1, 'VER'), 58), barisHasil(baris(2, 'PIA'), 58)])).toBe('A VER menang, 2.500 detik di depan A PIA.'); expect(kalimatMenang([])).toBe('');
});
it('balapan yang terpotong di batas halaman Jolpica disatukan lagi', () => {
  const r = { round: '3', raceName: 'Japanese Grand Prix', date: '2026-03-29', Circuit: { circuitName: 'Suzuka' } }, b = susunBalapan(2026, [{ ...r, Results: [baris(2, 'PIA')] }, { ...r, Results: [baris(1, 'VER')] }, { ...r, round: '4', Results: [] }], [{ ...r, SprintResults: [baris(1, 'NOR')] }]);
  expect(b).toHaveLength(1); expect(b[0]!.hasil.map((x) => x.kode)).toEqual(['VER', 'PIA']); expect(b[0]!.sprint).toHaveLength(1); expect(b[0]!.siput).toBe('jepang');
});
it('halaman hanya dibuat untuk balapan yang sudah punya hasil, dan semuanya berbeda', () => {
  const m = bahanMusim(2026), b = susunBalapan(2026, [{ round: '1', raceName: 'Australian Grand Prix', date: '2026-03-08', Circuit: {}, Results: [baris(1, 'VER'), baris(2, 'PIA')] }], []), depan = sesi(), h = susunHalaman({ kini: Date.parse('2027-01-01'), jadwal: [depan], musim: [m], balapan: b, replay: [] }, 'https://contoh.test'), buka = h.filter((x) => x.terbuka);
  expect(buka.map((x) => x.h.jalur)).toEqual(['/', '/live', '/jadwal', '/klasemen', '/balapan/2026/australia']); expect(new Set(h.map((x) => x.h.jalur)).size).toBe(h.length); expect(new Set(buka.map((x) => x.h.judul)).size).toBe(buka.length);
  expect(buka[2]!.h.judul).toContain('Jadwal F1 2027'); expect(buka[4]!.ubah).toBe('2026-03-08'); expect(buka[2]!.ubah).toBeUndefined();
});
it('penghitung kunjungan memakai alamat dari Vercel, dan hanya yang dari situs sendiri', () => {
  const umum = { skrip: '/_vercel/insights/script.js' }, isi = (analytics: object) => ({ VITE_VERCEL_OBSERVABILITY_CLIENT_CONFIG: JSON.stringify({ analytics }) });
  expect(penghitung({})).toEqual(umum); expect(penghitung({ VERCEL_OBSERVABILITY_CLIENT_CONFIG: 'rusak' })).toEqual(umum); expect(penghitung({ VERCEL_OBSERVABILITY_CLIENT_CONFIG: 'null' })).toEqual(umum);
  expect(penghitung(isi({ scriptSrc: 'a1b2/script.js', viewEndpoint: '/a1b2/view', eventEndpoint: 'a1b2/event' }))).toEqual({ skrip: '/a1b2/script.js', 'view-endpoint': '/a1b2/view', 'event-endpoint': '/a1b2/event' });
  expect(penghitung(isi({ scriptSrc: 'https://lain.example/s.js', viewEndpoint: 'https://lain.example/view' }))).toEqual(umum); expect(penghitung(isi({ scriptSrc: '//lain.example/s.js' }))).toEqual(umum);
});
