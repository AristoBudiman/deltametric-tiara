import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { request } from 'node:http';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { gzipSync } from 'node:zlib';
import { sesiBerikut, sesiSekitar } from '../../inti/jadwal.ts';
import { Pemutar } from '../../inti/pemutar.ts';
import type { Pesan } from '../../inti/pesan.ts';
import { alamatWifi, RiwayatLive, ServerLayar, type PintuHp } from '../layar.ts';
import { Perekam } from '../rekaman.ts';

const folder = mkdtempSync(join(tmpdir(), 'sektor-')), web = join(folder, 'web');
mkdirSync(join(web, 'assets'), { recursive: true });
writeFileSync(join(web, 'index.html'), '<p>halo</p>'); writeFileSync(join(web, 'assets', 'a.js'), '1'); writeFileSync(join(folder, 'rahasia.txt'), 'rahasia');
const riwayat = new RiwayatLive(), perekam = new Perekam(join(folder, 'rekaman')), s = new ServerLayar({ web, riwayat, perekam });
const T = Date.parse('2027-02-24T07:00:00Z');
const awal = (kunci: number): Pesan => ({ jenis: 'awal', terima: T, topik: { SessionInfo: { Key: kunci, Name: 'Practice 1' } } });
const ubah = (d: number): Pesan => ({ jenis: 'ubah', terima: T + d, waktu: T + d, topik: 'TrackStatus', data: { Status: String(d) } });
let L = '', hp: PintuHp, H = '';
beforeAll(async () => { L = `http://127.0.0.1:${await s.mulai()}`; hp = await s.bukaHp(); H = `http://127.0.0.1:${hp.port}`; });
afterAll(() => s.tutup());
/** Jalur dikirim apa adanya; `fetch` merapikan `..` lebih dulu. */
const mentah = (port: number, path: string, headers = {}) => new Promise<number>((r) => { request({ host: '127.0.0.1', port, path, headers }, (x) => { x.resume(); r(x.statusCode!); }).end(); });
const soket = (alamat: string, opsi = {}) => new Promise<{ w: WebSocket; isi: any[] } | null>((r) => {
  const w = new WebSocket(alamat, opsi), isi: any[] = [];
  w.on('message', (d) => { isi.push(JSON.parse(d.toString())); if (isi.length === 1) r({ w, isi }); });
  w.on('error', () => r(null));
});

describe('berkas dan hak', () => {
  it('menyajikan web dengan jenis yang benar', async () => {
    const r = await fetch(`${L}/`);
    expect(await r.text()).toBe('<p>halo</p>');
    expect(r.headers.get('content-type')).toContain('text/html');
    expect((await fetch(`${L}/assets/a.js`)).headers.get('cache-control')).toContain('immutable');
  });
  it('tidak bisa keluar dari folder web', async () => {
    for (const j of ['/../rahasia.txt', '/%2e%2e/rahasia.txt', '/..%5crahasia.txt', '/assets/../../rahasia.txt', '/%00', '/C:/Windows/win.ini']) expect([j, await mentah(s.port, j)]).toEqual([j, 404]);
  });
  it('nama host asing ditolak', async () => expect(await mentah(s.port, '/', { Host: 'jahat.example' })).toBe(404));
  it('HP butuh kode yang tepat', async () => {
    expect(hp.kode.length).toBeGreaterThanOrEqual(12);
    expect((await fetch(`${H}/${hp.kode}/`)).status).toBe(200);
    for (const j of ['/', '/index.html', '/api/keadaan', '/salah/', `/${hp.kode}x/`]) expect((await fetch(H + j)).status).toBe(404);
  });
  it('HP hanya bisa membaca', async () => {
    const K = `${H}/${hp.kode}`;
    expect((await (await fetch(`${K}/api/keadaan`)).json() as any).hp).toBe(true);
    for (const method of ['GET', 'POST', 'DELETE']) expect((await fetch(`${K}/api/hp`, { method, headers: { 'X-Sektor': '1' } })).status).toBe(403);
    expect((await fetch(`${K}/api/rekaman`, { method: 'DELETE' })).status).toBe(405);
  });
  it('laptop mengatur pintu HP hanya dengan kepala khusus', async () => {
    expect((await fetch(`${L}/api/hp`, { method: 'POST' })).status).toBe(403);
    expect((await (await fetch(`${L}/api/hp`, { method: 'POST', headers: { 'X-Sektor': '1' } })).json() as any).kode).toBe(hp.kode);
  });
});

describe('live', () => {
  it('riwayat lalu lanjutan, tanpa celah, untuk laptop dan beberapa HP', async () => {
    riwayat.tambah([awal(1), ubah(1), ubah(2)]);
    const layar = (await Promise.all([soket(`${L.replace('http', 'ws')}/ws`), ...[1, 2].map(() => soket(`${H.replace('http', 'ws')}/${hp.kode}/ws`))])).map((x) => x!);
    expect(s.jumlahHp).toBe(2);
    expect(layar[0]!.isi[0]).toMatchObject({ jenis: 'status', rangkaian: 1, jumlah: 3 });
    const r = await fetch(`${L}/api/live`);
    expect([r.headers.get('x-rangkaian'), r.headers.get('x-jumlah')]).toEqual(['1', '3']);
    expect((await r.text()).split('\n')).toHaveLength(3);
    riwayat.tambah([ubah(3)]);
    await vi.waitFor(() => { for (const x of layar) expect(x.isi.at(-1)).toMatchObject({ jenis: 'pesan' }); }, 3000);
    for (const x of layar) { expect(x.isi.at(-1)).toMatchObject({ jenis: 'pesan', rangkaian: 1, dari: 3 }); expect(x.isi.at(-1).baris).toHaveLength(1); }
    for (const x of layar) x.w.terminate();
  });
  it('sesi baru memulai rangkaian baru; sambung ulang sesi yang sama tidak', () => {
    riwayat.tambah([awal(1)]); expect(riwayat.rangkaian).toBe(1);
    riwayat.tambah([awal(2)]); expect([riwayat.rangkaian, riwayat.baris.length]).toEqual([2, 1]);
  });
  it('soket dari situs lain atau tanpa kode ditolak', async () => {
    expect(await soket(`${L.replace('http', 'ws')}/ws`, { origin: 'http://jahat.example' })).toBeNull();
    expect(await soket(`${H.replace('http', 'ws')}/ws`)).toBeNull();
  });
  it('menutup pintu HP mematikan alamatnya, dan kode berikutnya berbeda', async () => {
    await s.tutupHp();
    await expect(fetch(`${H}/${hp.kode}/`)).rejects.toThrow();
    const baru = await s.bukaHp(); expect(baru.kode).not.toBe(hp.kode);
  });
  it('rekaman yang disambung dari dua bagian terbaca utuh', async () => {
    mkdirSync(perekam.folder, { recursive: true });
    writeFileSync(join(perekam.folder, 'uji-1.jsonl.gz'), Buffer.concat([gzipSync('satu\n'), gzipSync('dua\n')]));
    expect(await (await fetch(`${L}/api/rekaman/uji-1.jsonl.gz`)).text()).toBe('satu\ndua\n');
    expect((await fetch(`${L}/api/rekaman/tidak-ada.jsonl.gz`)).status).toBe(404);
  });
  it('port terpakai: pindah ke port lain', async () => {
    const lain = new ServerLayar({ web, riwayat, perekam, port: s.port });
    expect(await lain.mulai()).not.toBe(s.port);
    await lain.tutup();
  });
});

it('pemutar menerima pesan live dan menundanya sesuai jam layar', () => {
  const p = new Pemutar([awal(1), ubah(1000)]);
  p.lompat(p.akhir);
  p.tambah([ubah(5000), awal(1), ubah(4000)]);
  expect(p.akhir).toBe(T + 5000);
  p.berjalan = true; p.detak(2000);
  expect(p.sesi.topik.TrackStatus.Status).toBe('1000');
  p.detak(2000);
  expect(p.sesi.topik.TrackStatus.Status).toBe('4000');
});
it('alamat Wi-Fi didahulukan, jaringan maya paling akhir', () => {
  const a = (address: string, internal = false) => [{ address, internal, family: 'IPv4', netmask: '', mac: '', cidr: null }] as any;
  expect(alamatWifi({ 'vEthernet (WSL)': a('172.20.0.1'), Ethernet: a('192.168.1.9'), 'Wi-Fi': a('192.168.1.5'), lo: a('127.0.0.1', true), Umum: a('8.8.8.8') })).toEqual(['192.168.1.5', '192.168.1.9', '172.20.0.1']);
});
it('sesi di sekitar jadwal', () => {
  const j = 3_600_000, d = [{ mulai: 0, akhir: j }, { mulai: 4 * j, akhir: 5 * j }];
  expect([-j, -0.4 * j, 2 * j, 3 * j, 3.6 * j].map((t) => sesiSekitar(d, t)?.mulai ?? null)).toEqual([null, 0, 0, null, 4 * j]);
  expect(sesiBerikut(d, j)?.mulai).toBe(4 * j);
});
