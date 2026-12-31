/**
 * Seluruh balapan di satu jalan tegak: letak mobil adalah detik di belakang pemimpin, tanpa meratakan jarak seperti sebuah daftar.
 * Mobil yang rapat pindah lajur. Tingginya mengikuti lebar rombongan, jadi satu detik selalu terlihat, dan sisanya digulir.
 */
import { useEffect, useRef, useState } from 'react';
import { jarakPenuh } from '../../../inti/cerita.ts';
import { keluarPit, pitLoss } from '../../../inti/hitungan.ts';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { pembuatSprite, SPRITE } from '../bersama/sprite.ts';
import { useTema } from '../bersama/tema.ts';
import { gapDetik, suasana, tulisGap } from '../bersama/tulis.ts';
import { KOMPON, warnaTim } from '../bersama/warna.ts';

type Sprite = Awaited<ReturnType<typeof pembuatSprite>>;
const PJ = 36, LB = (PJ * SPRITE.t) / SPRITE.l, ATAS = 30, BAWAH = 52, PER_DETIK = 11;
export function Jalan() {
  const s = useSiaran(), t = useTema(), { pilih, ubah } = usePilihan(), k = useRef<HTMLCanvasElement>(null), kena = useRef<{ x: number; y: number; m: string }[]>([]), [sprite, set] = useState<Sprite | null>(null), p = useRef(pilih); p.current = pilih;
  useEffect(() => { void pembuatSprite().then((f) => set(() => f)); }, []);
  const x = jarakPenuh(s.sesi, s.baris), dipilih = s.baris.find((b) => b.nomor === pilih), g = dipilih && gapDetik(dipilih), rugi = dipilih?.status === 'lintasan' && suasana(s.sesi).kunci !== 'selesai' ? pitLoss(s.sesi)?.detik ?? null : null;
  const box = rugi !== null && g != null ? { x: g + rugi, posisi: keluarPit(s.sesi, pilih, rugi)?.posisi } : null, seputaran = s.baris.flatMap((b) => gapDetik(b) ?? []), jauh = s.baris.filter((b) => b.gap.jenis === 'putaran' && b.status !== 'tersingkir'), maks = Math.max(30, ...seputaran, box?.x ?? 0);
  const tinggi = Math.round((ATAS + BAWAH + maks * PER_DETIK) / 20) * 20 + (jauh.length ? 60 : 0), isi = useRef({ x, box, jauh }); isi.current = { x, box, jauh };
  // Yang diikuti langsung terlihat.
  useEffect(() => { const e = k.current?.closest('.gulir'); if (e && g != null) e.scrollTop = ATAS + g * PER_DETIK - e.clientHeight / 2; }, [pilih]);
  useEffect(() => {
    if (!sprite) return; const el = k.current!, c = el.getContext('2d')!, halus = new Map<string, { g: number; l: number }>(); let id = 0;
    const gambar = () => {
      id = requestAnimationFrame(gambar); const L = el.clientWidth, T = el.clientHeight, r = Math.min(2, devicePixelRatio); if (!L) return;
      if (el.width !== Math.round(L * r) || el.height !== Math.round(T * r)) { el.width = Math.round(L * r); el.height = Math.round(T * r); }
      const { box, jauh } = isi.current, nl = Math.max(3, Math.min(8, Math.floor((L - 30) / 90))), lj = (L - 30) / nl, Y = (g: number) => ATAS + g * PER_DETIK, X = (l: number) => 44 + l * lj, akhir = new Array<number>(nl).fill(-99), di = new Map<string, [number, number]>(), kode = p.current;
      c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = t.aspal; c.fillRect(0, 0, L, T); c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = "600 14px 'Titillium Web'";
      c.fillStyle = t.cat; c.fillRect(0, ATAS - 5, L, 3); const bawah = jauh.length ? T - 74 : T;
      for (let g = 5; Y(g) < bawah - 8; g += 5) { c.fillStyle = 'rgba(242,244,246,0.18)'; c.fillRect(0, Y(g), L, 1); c.fillStyle = t.catRedup; c.fillText(String(g), 6, Y(g) + 11); }
      if (jauh.length) { c.fillStyle = 'rgba(242,244,246,0.09)'; c.fillRect(0, bawah, L, 74); c.fillStyle = t.catRedup; c.fillText('Tertinggal putaran', 8, bawah + 14); }
      const hidup = s.baris.filter((b) => b.status !== 'tersingkir');
      for (const b of hidup) {
        const g = gapDetik(b); if (g === null) continue;
        let l = akhir.findIndex((a) => (g - a) * PER_DETIK >= PJ + 4); if (l < 0) l = akhir.indexOf(Math.min(...akhir)); akhir[l] = g;
        const h = halus.get(b.nomor) ?? { g, l }; h.g += (g - h.g) * 0.08; h.l += (l - h.l) * 0.08; halus.set(b.nomor, h); di.set(b.nomor, [X(h.l), Y(h.g) + PJ / 2]);
      }
      jauh.forEach((b, i) => di.set(b.nomor, [44 + i * Math.min(lj, (L - 60) / jauh.length), bawah + 46]));
      const mobil = (x: number, y: number, w: string, ban: string | null) => { c.save(); c.translate(x, y); c.rotate(-Math.PI / 2); c.drawImage(sprite(w, KOMPON[ban ?? '']?.warna ?? '#8b9194'), -PJ / 2, -LB / 2, PJ, LB); c.restore(); };
      const m = s.baris.find((b) => b.nomor === kode);
      if (box && m) { const x = X(nl - 1), y = Y(box.x) + PJ / 2; c.globalAlpha = 0.45; mobil(x, y, warnaTim(m.warna, t.aspal), m.ban); c.globalAlpha = 1; c.strokeStyle = t.cat; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.strokeRect(x - LB / 2 - 3, y - PJ / 2 - 3, LB + 6, PJ + 6); c.setLineDash([]); c.font = "700 14px 'Titillium Web'"; c.fillStyle = t.cat; c.fillText(box.posisi ? `Box: P${box.posisi}` : 'Box', x + LB / 2 + 7, y); }
      kena.current = [];
      for (const b of [...hidup].reverse()) {
        const q = di.get(b.nomor); if (!q) continue; const [x, y] = q, d = b.nomor === kode, teks = `${b.posisi} ${b.kode}`, dekat = b.interval.jenis === 'detik' && b.interval.nilai < 1; c.font = "700 14px 'Titillium Web'"; const w = c.measureText(teks).width, tx = x + LB / 2 + 5;
        mobil(x, y, warnaTim(b.warna, t.aspal, 1.8), b.ban); if (d) { c.fillStyle = t.pelat; c.fillRect(tx - 3, y - 10, w + 8, 20); } c.fillStyle = d ? t.diPelat : t.cat; c.fillText(teks, tx + 1, y - (dekat && !d ? 8 : 0) + 0.5);
        // Jarak yang di bawah satu detik ditulis, karena di situlah pertarungannya.
        if (dekat && !d && b.gap.jenis === 'detik') { c.font = "600 14px 'Titillium Web'"; c.fillStyle = t.catRedup; c.fillText(tulisGap(b.interval).slice(0, 3), tx + 1, y + 9); } kena.current.push({ x: x + 20, y, m: b.nomor });
      }
    };
    gambar(); return () => cancelAnimationFrame(id);
  }, [s, sprite, t]);
  return <canvas className="jalan" ref={k} style={{ height: tinggi }} role="img" aria-label="Jarak antar mobil dalam detik di belakang pemimpin" onClick={(e) => { const q = e.currentTarget.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top, d = (z: { x: number; y: number }) => Math.hypot(x - z.x, y - z.y), h = [...kena.current].sort((a, b) => d(a) - d(b))[0]; if (h && d(h) < 44) ubah(h.m); }} />;
}
