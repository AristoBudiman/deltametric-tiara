/**
 * Live di versi web, lewat relay. Keadaan terkini datang lebih dulu dan langsung tampil; riwayat lengkapnya diambil di latar, lalu menggantikan isinya tanpa layar berkedip.
 * Hanya menyambung di sekitar jadwal sesi, supaya penonton di hari biasa tidak memakai jatah relay.
 */
import { JamAliran, PenjahitLive } from '../../../inti/arus-live.ts';
import { sesiSekitar, type SesiKalender } from '../../../inti/jadwal.ts';
import { uraiBaris, type Pesan } from '../../../inti/pesan.ts';
import type { IsiRiwayat, Potret } from '../../../inti/potret.ts';
import type { StatusSambungan } from '../../../inti/sumber/f1.ts';
import type { Kabar } from './live.ts';
import { muatSirkuit, Siaran } from './siaran.ts';
import { RELAY } from './web.ts';

const JEDA = [1000, 2000, 5000, 15_000, 30_000, 60_000], SEBELUM = 60 * 60_000, SESUDAH = 120 * 60_000, SUNYI = 60_000;
const urai = (b: string[]) => b.flatMap((x) => uraiBaris(x) ?? []);
/** Sesi sekitar hari ini ditulis di halamannya saat membangun, jadi tidak perlu menunggu kalender. */
const tertanam = (): SesiKalender[] => { try { return JSON.parse(document.getElementById('sesi')?.textContent || '[]') as SesiKalender[]; } catch { return []; } };

export function ikutiLiveWeb(kabar: (k: Kabar) => void, kalender: () => Promise<SesiKalender[]>): () => void {
  const jahit = new PenjahitLive(), jam = new JamAliran(), k: Kabar = { siaran: null, server: false, f1: null, aktif: null };
  let ws: WebSocket | null = null, mati = false, coba = 0, pewaktu = 0, jadwal = tertanam(), ekor: string[] = [], awal = 0, rangkaian = -1, terakhir = 0, ambil = 0;
  const jeda: number[] = [], kirim = () => { if (!mati) kabar({ ...k }); };
  const catat = (p: readonly Pesan[], kini: number) => { for (const x of p) if (x.jenis === 'ubah') { jam.catat(x.waktu, kini); jeda.push(x.terima - x.waktu); } if (jeda.length > 150) jeda.splice(0, jeda.length - 150); if (k.siaran && jeda.length > 20) k.siaran.jedaSumber = [...jeda].sort((a, b) => a - b)[jeda.length >> 1]! / 1000; };

  const potret = async (x: Potret) => {
    const baru = x.rangkaian !== rangkaian, p = urai([x.baris]); if (!p.length) return; const t = p[0]!.jenis === 'awal' ? p[0]!.terima : 0;
    jahit.potret(x.rangkaian, x.jumlah); rangkaian = x.rangkaian; awal = x.jumlah; ekor = []; jam.mulai(t, Date.now() - x.umur);
    if (!baru && k.siaran) k.siaran.pemutar.tambah(p);
    else {
      const s = await Siaran.dari(p, muatSirkuit); if (mati || rangkaian !== x.rangkaian) return;
      s.live = jam; s.tunda = k.siaran?.tunda ?? 0; if (ekor.length) s.pemutar.tambah(urai(ekor)); k.siaran = s; kirim();
    }
    const g = ++ambil; setTimeout(() => void riwayat(g, 0), 1200);
  };
  /** Riwayat diambil sesudah layarnya tampil. Gagal tidak apa-apa: layar tetap jalan dari keadaan terkini. */
  const riwayat = async (g: number, ke: number): Promise<void> => {
    try {
      const minta = async (j: string) => { const r = await fetch(RELAY + j); if (!r.ok) throw new Error(String(r.status)); return r; };
      const r = await (await minta('/riwayat')).json() as IsiRiwayat; if (mati || g !== ambil || r.rangkaian !== rangkaian) return;
      const e = await minta(`/riwayat/${r.rangkaian}/ekor`), dariEkor = Number(e.headers.get('X-Dari')), isiEkor = await e.text(), isi: string[] = [];
      const daftar = r.potongan.filter((p) => p.dari < dariEkor);
      for (let i = 0; i < daftar.length; i += 8) for (const t of await Promise.all(daftar.slice(i, i + 8).map((p) => minta(`/riwayat/${r.rangkaian}/${p.dari}`).then((y) => y.text())))) isi.push(...t.split('\n'));
      if (isi.length !== dariEkor) throw new Error('riwayat belum utuh'); if (isiEkor) isi.push(...isiEkor.split('\n'));
      if (isi.length < awal || mati || g !== ambil || r.rangkaian !== rangkaian || !k.siaran) throw new Error('riwayat tertinggal');
      k.siaran.lengkapi(urai([...isi.slice(0, awal), ...ekor]));
    } catch { if (!mati && g === ambil && ke < 4) setTimeout(() => void riwayat(g, ke + 1), 4000 * 2 ** ke); }
  };

  const sambung = () => {
    if (mati || ws) return; const s = ws = new WebSocket(`${RELAY.replace(/^http/, 'ws')}/ws`); s.binaryType = 'arraybuffer'; let antre: Promise<void> = Promise.resolve(), ditutup = false; terakhir = Date.now();
    s.onmessage = (e) => {
      const kini = terakhir = Date.now(), d = e.data as string | ArrayBuffer;
      // Potret harus selesai dibuka sebelum pesan sesudahnya dibaca.
      antre = antre.then(async () => {
        if (typeof d !== 'string') return potret(JSON.parse(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('gzip'))).text()) as Potret);
        const m = JSON.parse(d) as { jenis: string; aktif: boolean; status: StatusSambungan; rangkaian: number; dari: number; baris: string[] };
        if (m.jenis === 'status') { coba = 0; k.server = true; k.aktif = m.aktif; k.f1 = m.status; ditutup = !m.aktif; kirim(); return; }
        // Sesi baru yang dimulai selagi tersambung: pesan pertamanya keadaan lengkap, jadi bisa langsung dipakai sebagai potret.
        if (m.rangkaian !== rangkaian) { if (m.dari === 0 && uraiBaris(m.baris[0] ?? '')?.jenis === 'awal') { await potret({ jenis: 'potret', rangkaian: m.rangkaian, jumlah: 1, baris: m.baris[0]!, umur: 0 }); if (m.baris.length > 1) pesan(m.rangkaian, 1, m.baris.slice(1), kini); } else s.close(); return; }
        pesan(m.rangkaian, m.dari, m.baris, kini);
      }).catch(() => s.close());
    };
    const pesan = (r: number, dari: number, baris: string[], kini: number) => { const p = jahit.soket(r, dari, baris); if (!p) { s.close(); return; } ekor.push(...baris.slice(baris.length - p.length)); catat(p, kini); k.siaran?.pemutar.tambah(p); };
    s.onclose = () => { if (ws !== s) return; ws = null; jahit.putus(); if (mati) return; if (k.server) { k.server = false; kirim(); } clearTimeout(pewaktu); pewaktu = window.setTimeout(periksa, ditutup ? 5 * 60_000 : JEDA[Math.min(coba++, JEDA.length - 1)]! * (0.7 + Math.random() * 0.6)); };
  };
  const periksa = () => { if (mati) return; if (sesiSekitar(jadwal.filter((s) => !s.batal), Date.now(), SEBELUM, SESUDAH)) sambung(); else if (!ws) pewaktu = window.setTimeout(periksa, 60_000); };
  /** Sambungan yang mati diam-diam, misalnya sesudah HP terkunci, dikenali dari sunyinya. F1 mengirim tanda hidup tiap 15 detik. */
  const jaga = setInterval(() => { if (ws && k.f1?.keadaan === 'tersambung' && Date.now() - terakhir > SUNYI) ws.close(); }, 10_000), bangun = () => { if (document.visibilityState === 'visible' && !ws) { clearTimeout(pewaktu); coba = 0; periksa(); } };
  document.addEventListener('visibilitychange', bangun); periksa(); void kalender().then((j) => { if (j.length) jadwal = j; if (!ws && !pewaktu) periksa(); }, () => {});
  return () => { mati = true; clearTimeout(pewaktu); clearInterval(jaga); document.removeEventListener('visibilitychange', bangun); ws?.close(); };
}

let terakhir: Kabar | null = null; const pendengar = new Set<(k: Kabar) => void>();
/** Dipanggil sebelum layar pertama digambar, supaya sambungannya terbuka selagi peramban menggambar. */
export function mulaiLiveWeb(kalender: () => Promise<SesiKalender[]>): void { if (RELAY) ikutiLiveWeb((k) => { terakhir = k; for (const f of pendengar) f(k); }, kalender); }
export function dengarLiveWeb(f: (k: Kabar) => void): () => void { pendengar.add(f); if (terakhir) f(terakhir); return () => { pendengar.delete(f); }; }
