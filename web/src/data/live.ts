/** Sambungan ke server sendiri untuk sesi live: riwayat lebih dulu, lalu soket. Putus disambung lagi, dan layar tidak pernah kosong karenanya. */
import { JamAliran, PenjahitLive } from '../../../inti/arus-live.ts';
import type { StatusSambungan } from '../../../inti/sumber/f1.ts';
import { muatSirkuit, Siaran } from './siaran.ts';

export interface Kabar { siaran: Siaran | null; /** Sambungan layar ini ke server. */ server: boolean; /** Sambungan server ke F1. */ f1: StatusSambungan | null; /** Versi web: live dinyalakan pemiliknya? Null selama belum tahu. */ aktif?: boolean | null }
const JEDA = [500, 1000, 2000, 4000, 8000];

/** Mulai mengikuti. `kabar` dipanggil saat sesi baru siap atau sambungan berubah. Mengembalikan penghenti. */
export function ikutiLive(kabar: (k: Kabar) => void): () => void {
  const jahit = new PenjahitLive(), jam = new JamAliran(), k: Kabar = { siaran: null, server: false, f1: null };
  let ws: WebSocket | null = null, mati = false, coba = 0, minta = false, pewaktu = 0;
  const kirim = () => { if (!mati) kabar({ ...k }); };
  const ambil = async () => {
    if (minta || mati) return; minta = true;
    try {
      const r = await fetch('api/live', { cache: 'no-store' }); if (!r.ok) throw new Error(String(r.status));
      const teks = await r.text(), rangkaian = Number(r.headers.get('X-Rangkaian'));
      const pesan = jahit.riwayat(rangkaian, teks ? teks.split('\n') : []); if (mati || !pesan.length) return;
      jam.mulai(Math.max(...pesan.slice(-50).map((p) => (p.jenis === 'awal' ? p.terima : p.waktu))), Date.now());
      const s = await Siaran.dari(pesan, muatSirkuit), dulu = k.siaran; if (mati) return;
      s.live = jam; s.tunda = dulu?.tunda ?? 0; k.siaran = s; kirim();
    } catch { pewaktu = window.setTimeout(ambil, 3000); } finally { minta = false; }
  };
  const sambung = () => {
    const u = new URL('ws', document.baseURI); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.search = '';
    ws = new WebSocket(u);
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data)) as { jenis: string; status: StatusSambungan; rangkaian: number; jumlah: number; dari: number; baris: string[] }, kini = Date.now();
      if (m.jenis === 'status') { coba = 0; k.server = true; k.f1 = m.status; kirim(); if (m.jumlah && !jahit.cocok(m.rangkaian, m.jumlah)) { jahit.rangkaian = null; void ambil(); } return; }
      const p = jahit.soket(m.rangkaian, m.dari, m.baris); if (!p) { void ambil(); return; }
      for (const x of p) if (x.jenis === 'ubah') jam.catat(x.waktu, kini);
      k.siaran?.pemutar.tambah(p);
    };
    ws.onclose = () => { if (mati) return; jahit.putus(); if (k.server) { k.server = false; kirim(); } pewaktu = window.setTimeout(sambung, JEDA[Math.min(coba++, JEDA.length - 1)]); };
  };
  sambung();
  return () => { mati = true; clearTimeout(pewaktu); ws?.close(); };
}
