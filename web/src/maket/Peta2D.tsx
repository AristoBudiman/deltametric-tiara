/** Lintasan dua dimensi: pilihan yang ringan, dan pengganti bila kartu grafis tidak bisa menggambar maket. */
import { useEffect, useRef } from 'react';
import { usePilihan, useSiaran, useTitik } from '../bersama/pakai.ts';
import { useTema } from '../bersama/tema.ts';
import { warnaTim } from '../bersama/warna.ts';
import type { Tepi } from './Kamera.tsx';

export function bisaWebgl(): boolean { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } }
export function Peta2D({ tepi, nama, tikungan }: { tepi: Tepi; nama: boolean; tikungan: boolean }) {
  const s = useSiaran(), t = useTema(), { pilih, ubah } = usePilihan(), titik = useTitik(), k = useRef<HTMLCanvasElement>(null), kini = useRef({ pilih, titik, nama, tikungan }), kena = useRef<{ x: number; y: number; m: string }[]>([]); kini.current = { pilih, titik, nama, tikungan };
  useEffect(() => {
    const el = k.current!, c = el.getContext('2d')!, l = s.lintasan, { x, y } = l.berkas; let id = 0, lalu = 0;
    // Diputar ke arah yang paling mengisi layar; utara tidak harus di atas.
    let sudut = 0, simpan = '', sk = 1, cx = 0, cy = 0;
    const gambar = (w: number) => {
      id = requestAnimationFrame(gambar); if (w - lalu < 30) return; lalu = w; // 30 gambar per detik cukup untuk titik, dan menghemat baterai
      const L = el.clientWidth, T = el.clientHeight, r = Math.min(2, devicePixelRatio); if (!L || !T) return; if (el.width !== Math.round(L * r) || el.height !== Math.round(T * r)) { el.width = Math.round(L * r); el.height = Math.round(T * r); }
      const LL = L - tepi.kiri - tepi.kanan - 40, TT = T - tepi.atas - tepi.bawah - 40;
      if (simpan !== `${L}x${T}`) { simpan = `${L}x${T}`; sk = 0; for (let a = 0; a < Math.PI; a += Math.PI / 36) { const u = x.map((p, i) => p * Math.cos(a) - y[i]! * Math.sin(a)), v = x.map((p, i) => p * Math.sin(a) + y[i]! * Math.cos(a)), u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v), q = Math.min(LL / (u1 - u0), TT / (v1 - v0)); if (q > sk) { sk = q; sudut = a; cx = (u0 + u1) / 2; cy = (v0 + v1) / 2; } } }
      const co = Math.cos(sudut), si = Math.sin(sudut), ke = (px: number, py: number): [number, number] => [tepi.kiri + 20 + LL / 2 + (px * co - py * si - cx) * sk, tepi.atas + 20 + TT / 2 - (px * si + py * co - cy) * sk];
      c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = t.kertas; c.fillRect(0, 0, L, T); c.lineJoin = c.lineCap = 'round';
      const garis = (a: number[], b: number[], tebal: number, w: string, tutup: boolean) => { c.strokeStyle = w; c.lineWidth = tebal; c.beginPath(); a.forEach((p, i) => { const [u, v] = ke(p, b[i]!); if (i) c.lineTo(u, v); else c.moveTo(u, v); }); if (tutup) c.closePath(); c.stroke(); };
      if (l.berkas.pit) garis(l.berkas.pit.x, l.berkas.pit.y, 4, t.garis, false); garis(x, y, 11, t.jalan, true);
      const melintang = (S: number, w: string, p: number) => { const q = l.titik(S), a = l.arah(S), [u, v] = ke(q.x, q.y), dx = -Math.sin(a) * co - Math.cos(a) * si, dy = -(-Math.sin(a) * si + Math.cos(a) * co); c.strokeStyle = w; c.lineWidth = 3; c.lineCap = 'butt'; c.beginPath(); c.moveTo(u - dx * p, v - dy * p); c.lineTo(u + dx * p, v + dy * p); c.stroke(); };
      melintang(0, t.tinta, 10); for (const S of l.berkas.sektor ?? []) melintang(S, t.redup, 8);
      const q = kini.current; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (q.tikungan) { c.font = "600 13px 'Titillium Web'"; c.fillStyle = t.redup; for (const n of l.berkas.tikungan ?? []) { const p = l.titik(n.s), a = l.arah(n.s), d = l.arah(n.s + 25) - l.arah(n.s - 25), g = (Math.sin(d) > 0 ? -1 : 1) * 19 / sk, [u, v] = ke(p.x - Math.sin(a) * g, p.y + Math.cos(a) * g); c.fillText(String(n.no), u, v); } }
      if (q.titik !== null) { const p = l.titik(q.titik), [u, v] = ke(p.x, p.y); c.strokeStyle = t.tinta; c.lineWidth = 2.5; c.beginPath(); c.arc(u, v, 13, 0, 7); c.stroke(); }
      kena.current = []; const taruh: [number, number][] = [];
      for (const b of [...s.baris].sort((m, n) => Number(m.nomor === q.pilih) - Number(n.nomor === q.pilih) || (n.posisi ?? 99) - (m.posisi ?? 99))) { const p = s.letak.get(b.nomor); if (!p || p.yakin < 0.05) continue; const [u, v] = ke(p.x, p.y), d = b.nomor === q.pilih; c.globalAlpha = 0.4 + 0.6 * p.yakin; c.fillStyle = warnaTim(b.warna, t.jalan, 1.8); c.strokeStyle = t.kertas; c.lineWidth = 1.5; c.beginPath(); c.arc(u, v, d ? 8 : 6, 0, 7); c.fill(); c.stroke(); c.globalAlpha = 1; kena.current.push({ x: u, y: v, m: b.nomor }); }
      if (kena.current.length) for (const b of [...s.baris].sort((m, n) => Number(n.nomor === q.pilih) - Number(m.nomor === q.pilih))) { const d = b.nomor === q.pilih; if (!q.nama && !d) continue; const p = kena.current.find((z) => z.m === b.nomor); if (!p) continue; const [mx, my] = [L / 2, T / 2], j = Math.hypot(p.x - mx, p.y - my) || 1, u = Math.min(L - 22, Math.max(22, p.x + ((p.x - mx) / j) * 25)), v = Math.min(T - tepi.bawah, Math.max(tepi.atas, p.y + ((p.y - my) / j) * 20)); if (taruh.some(([a, z]) => Math.abs(a - u) < 38 && Math.abs(z - v) < 19)) continue; taruh.push([u, v]); c.font = "700 13px 'Titillium Web'"; if (d) { c.fillStyle = t.pelat; c.fillRect(u - 18, v - 9, 36, 18); } c.fillStyle = d ? t.diPelat : t.tinta; c.fillText(b.kode, u, v + 0.5); }
    };
    id = requestAnimationFrame(gambar); return () => cancelAnimationFrame(id);
  }, [s, t, tepi]);
  return <canvas ref={k} className="peta2d" role="img" aria-label="Lintasan dua dimensi dengan letak semua mobil" onClick={(e) => { const q = e.currentTarget.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top, d = (z: { x: number; y: number }) => Math.hypot(x - z.x, y - z.y), h = [...kena.current].sort((a, b) => d(a) - d(b))[0]; if (h && d(h) < 34) ubah(h.m); }} />;
}
