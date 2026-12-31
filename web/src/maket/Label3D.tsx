/** Kode pembalap yang menempel pada mobil. Digambar di kanvas 2D di atas adegan, tidak pernah bertumpuk. */
import { useFrame, useThree } from '@react-three/fiber';
import { useContext, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { jenisSesi, type Baris } from '../../../inti/klasemen.ts';
import type { Ruang } from './bentuk3d.ts';
import { IsiSiaran, usePilihan } from '../bersama/pakai.ts';

export interface GayaLabel {
  huruf: number; tinggi: number; bantal: number;
  /** Isi label dan lebarnya dihitung dari teks. */
  teks(b: Baris, pilih: boolean): string;
  gambar(c: CanvasRenderingContext2D, k: { x: number; y: number; w: number; h: number; ax: number; ay: number }, b: Baris, teks: string, pilih: boolean): void;
  /** Panjang mobil di layar, piksel; label tidak pernah menutupinya. */ mobil: number;
  /** Tanpa ini hanya pembalap terpilih yang dinamai. */ nama: boolean;
  naik?: number; /** Warna keterangan tetap dan tepiannya. */ tinta: string; lingkar: string;
}
interface Kotak { x: number; y: number; w: number; h: number }
const kena = (a: Kotak, b: Kotak) => a.x < b.x + b.w + 3 && b.x < a.x + a.w + 3 && a.y < b.y + b.h + 2 && b.y < a.y + a.h + 2;
const V = new THREE.Vector3();
/** Arah yang dicoba, dimulai dari menjauhi pusat sirkuit. */
const PUTAR = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI];

export function Label3D({ r, gaya, larang, tanda = [], tepi, tampil, nomor = [] }: { /** Nomor tikungan, di sisi luar jalan. `luar` arah menjauh dari jalan di adegan. */ nomor?: { x: number; y: number; z: number; naik: number; luar: [number, number]; teks: string }[]; r: Ruang; gaya: GayaLabel; /** Ruang yang tertutup panel. */ tepi: { atas: number; kanan: number; bawah: number; kiri: number }; /** Keterangan tetap pada maket, digambar lebih dulu. */ tanda?: { x: number; y: number; z: number; naik: number; teks: string }[]; /** Kotak antarmuka yang tidak boleh ditimpa, dibaca tiap bingkai. */ larang?: () => Kotak[]; /** Mobil mana yang diberi label. */ tampil?: ((b: Baris, i: number, semua: readonly Baris[]) => boolean) | undefined }) {
  const s = useContext(IsiSiaran), { pilih, ubah } = usePilihan(), { gl, size } = useThree();
  const lama = useRef(new Map<string, number>()), kotak = useRef<(Kotak & { m: string })[]>([]);
  const kanvas = useMemo(() => { const c = document.createElement('canvas'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; return c; }, []);
  useEffect(() => { const p = gl.domElement.parentElement!; p.appendChild(kanvas); return () => { kanvas.remove(); }; }, [gl, kanvas]);
  useEffect(() => {
    const rasio = Math.min(2, devicePixelRatio);
    kanvas.width = size.width * rasio; kanvas.height = size.height * rasio;
    kanvas.getContext('2d')!.setTransform(rasio, 0, 0, rasio, 0, 0);
  }, [kanvas, size]);
  useEffect(() => {
    const el = gl.domElement; let turun = [0, 0];
    const a = (e: PointerEvent) => { turun = [e.clientX, e.clientY]; };
    const b = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - turun[0]!, e.clientY - turun[1]!) > 6) return; // seret kamera, bukan ketuk
      const k = el.getBoundingClientRect(), x = e.clientX - k.left, y = e.clientY - k.top;
      const h = kotak.current.find((q) => x > q.x - 6 && x < q.x + q.w + 6 && y > q.y - 10 && y < q.y + q.h + 10);
      if (h) ubah(h.m);
    };
    el.addEventListener('pointerdown', a); el.addEventListener('pointerup', b);
    return () => { el.removeEventListener('pointerdown', a); el.removeEventListener('pointerup', b); };
  }, [gl, ubah]);

  useFrame(({ camera }) => {
    const c = kanvas.getContext('2d')!, { width: L, height: T } = size;
    c.clearRect(0, 0, L, T);
    c.font = `700 ${gaya.huruf}px 'Titillium Web', sans-serif`; c.textBaseline = 'middle';
    const taruh: Kotak[] = [...(larang?.() ?? [])], titik: { b: Baris; ax: number; ay: number }[] = [];
    r.ke(r.pusat[0], r.pusat[1], r.dasar, V).project(camera);
    const balap = jenisSesi(s.sesi) === 'race';
    const px = ((V.x + 1) / 2) * L, py = ((1 - V.y) / 2) * T;
    for (const b of s.baris) {
      const p = s.letak.get(b.nomor);
      if (!p || p.yakin < 0.05) continue;
      r.ke(p.x, p.y, p.z, V); V.y += Math.min(gaya.naik ?? 0, camera.position.distanceTo(V) * 0.02); V.project(camera);
      if (V.z > 1) continue;
      const ax = ((V.x + 1) / 2) * L, ay = ((1 - V.y) / 2) * T;
      if (ax < -20 || ay < -20 || ax > L + 20 || ay > T + 20) continue;
      titik.push({ b, ax, ay });
    }
    if (nomor.length) {
      c.font = `600 ${gaya.huruf}px 'Titillium Web', sans-serif`; c.textAlign = 'center'; const l = r.besar * 0.034, isi: Kotak[] = [];
      for (const n of nomor) {
        r.ke(n.x, n.y, n.z, V); V.y += n.naik; V.x += n.luar[0] * l; V.z += n.luar[1] * l; V.project(camera); if (V.z > 1) continue;
        const x = ((V.x + 1) / 2) * L, y = ((1 - V.y) / 2) * T, k = { x: x - 10, y: y - 10, w: 20, h: 20 }; if (x < 12 || y < 12 || x > L - 12 || y > T - 12 || taruh.some((q) => kena(q, k)) || isi.some((q) => kena(q, k))) continue;
        c.fillStyle = gaya.lingkar; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); c.strokeStyle = gaya.tinta; c.lineWidth = 1.25; c.stroke(); c.fillStyle = gaya.tinta; c.fillText(n.teks, x, y + 0.5); isi.push(k);
      }
      taruh.push(...isi); c.textAlign = 'left';
    }
    for (const t of tanda) {
      r.ke(t.x, t.y, t.z, V); V.y += t.naik; V.project(camera);
      if (V.z > 1) continue;
      const ax = ((V.x + 1) / 2) * L, ay = ((1 - V.y) / 2) * T; c.font = `600 ${gaya.huruf}px 'Titillium Web', sans-serif`;
      c.lineJoin = 'round'; const w = c.measureText(t.teks).width + 8, h = gaya.huruf + 8, kanan = ax + 26 + w < L, k = { x: kanan ? ax + 22 : ax - 22 - w, y: Math.max(tepi.atas, ay - 38), w, h };
      if (taruh.some((q) => kena(q, k))) continue;
      c.strokeStyle = gaya.tinta; c.lineWidth = 1.25; c.beginPath(); c.moveTo(ax, ay); c.lineTo(kanan ? k.x : k.x + w, k.y + h); c.lineTo(kanan ? k.x + w : k.x, k.y + h); c.stroke();
      c.fillStyle = gaya.tinta; c.beginPath(); c.arc(ax, ay, 3, 0, 7); c.fill(); c.strokeStyle = gaya.lingkar; c.lineWidth = 4; c.strokeText(t.teks, k.x + 4, k.y + h / 2); c.fillText(t.teks, k.x + 4, k.y + h / 2); taruh.push(k, { x: ax - 5, y: ay - 5, w: 10, h: 10 });
    }
    c.font = `700 ${gaya.huruf}px 'Titillium Web', sans-serif`;
    // Mobilnya sendiri juga tidak boleh tertutup label lain.
    const m = Math.max(14, gaya.mobil * 0.92); for (const t of titik) taruh.push({ x: t.ax - m / 2, y: t.ay - m * 0.43, w: m, h: m * 0.86 });
    titik.sort((a, b) => Number(b.b.nomor === pilih) - Number(a.b.nomor === pilih) || (a.b.posisi ?? 99) - (b.b.posisi ?? 99));
    const jadi: typeof kotak.current = [], gambar: (() => void)[] = [];
    for (const { b, ax, ay } of titik) {
      if (!balap && b.status !== 'lintasan' && b.nomor !== pilih) continue; // di garasi
      if (tampil && b.nomor !== pilih && !tampil(b, s.baris.indexOf(b), s.baris)) continue;
      if (!gaya.nama && b.nomor !== pilih) continue;
      const p = b.nomor === pilih, teks = gaya.teks(b, p), w = c.measureText(teks).width + gaya.bantal * 2, h = gaya.tinggi;
      const dasar = Math.atan2(ay - py, ax - px), calon = (i: number): Kotak => {
        const a = dasar + PUTAR[i % PUTAR.length]!, d = 5 + m / 2 + Math.floor(i / PUTAR.length) * (h + 6);
        return { x: Math.min(L - tepi.kanan - w, Math.max(tepi.kiri, ax + Math.cos(a) * (d + w / 2) - w / 2)), y: Math.min(T - tepi.bawah - h, Math.max(tepi.atas, ay + Math.sin(a) * (d + h / 2) - h / 2)), w, h };
      };
      // Tempat yang lama dipertahankan selama masih kosong supaya label tidak berkedip pindah.
      const urut = [lama.current.get(b.nomor) ?? 0, ...Array.from({ length: PUTAR.length * 7 }, (_, i) => i)];
      const i = urut.find((j) => { const k = calon(j); return !taruh.some((q) => kena(q, k)); });
      if (i === undefined) continue;
      const k = calon(i);
      lama.current.set(b.nomor, i); taruh.push(k); jadi.push({ ...k, m: b.nomor });
      gambar.push(() => gaya.gambar(c, { ...k, ax, ay }, b, teks, p));
    }
    for (const g of gambar.reverse()) g();
    kotak.current = jadi;
  });
  return null;
}
