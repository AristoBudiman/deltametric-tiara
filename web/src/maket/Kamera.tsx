/** Kamera: seluruh sirkuit atau mengikuti mobil. Begitu digeser, penonton memegang kendali sampai menekan kembali. */
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useContext, useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as Kendali } from 'three-stdlib';
import type { Ruang } from './bentuk3d.ts';
import { IsiSiaran } from '../bersama/pakai.ts';

export type Pandangan = { jenis: 'seluruh' } | { jenis: 'ikuti'; mobil: string } | { jenis: 'titik'; S: number } | { jenis: 'bebas' } | /** Sasarannya dipilih panel, bukan kamera. */ { jenis: 'pertarungan' | 'sutradara' };
export interface Tepi { atas: number; kanan: number; bawah: number; kiri: number }
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();

/** Letak kamera dari sudut `a` supaya semua titik lintasan masuk, dengan pusat pandang digeser sampai seimbang. */
function muat(r: Ruang, a: number, tunduk: number, th: number, tv: number) {
  const maju = new THREE.Vector3(-Math.sin(a) * Math.cos(tunduk), -Math.sin(tunduk), -Math.cos(a) * Math.cos(tunduk)), kanan = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), atas = new THREE.Vector3().crossVectors(kanan, maju);
  const { x, y, z } = r.l.berkas, titik: [number, number, number][] = [], v = new THREE.Vector3(), ke = new THREE.Vector3();
  for (let i = 0; i < x.length; i += 6) { r.ke(x[i]!, y[i]!, z[i]!, v); titik.push([v.dot(kanan), v.dot(atas), v.dot(maju)]); }
  let u = 0, w = 0, d = 0;
  for (let k = 0; k < 12; k++) {
    d = 0;
    for (const [p, q, m] of titik) d = Math.max(d, Math.abs(p - u) / th - m, Math.abs(q - w) / tv - m);
    const X = titik.map(([p, , m]) => (p - u) / (m + d)), Y = titik.map(([, q, m]) => (q - w) / (m + d));
    u += ((Math.max(...X) + Math.min(...X)) / 2) * d; w += ((Math.max(...Y) + Math.min(...Y)) / 2) * d;
  }
  ke.addScaledVector(kanan, u).addScaledVector(atas, w);
  return { d, ke, dari: ke.clone().addScaledVector(maju, -d * 1.07) };
}

export function Kamera({ r, pandangan, lepas, tepi, tunduk = 0.95, putar, jauh = 34, naik = 0, sudut, tanpaPutar }: {
  r: Ruang; pandangan: Pandangan; lepas: () => void; /** Ruang yang dipakai panel, piksel. */ tepi: Tepi; /** Sudut dari mendatar, radian. */ tunduk?: number; putar?: number; /** Jarak kamera saat mengikuti mobil, meter. */ jauh?: number; /** Tinggi jalan di atas medan, meter. */ naik?: number; /** Diberi tahu dari arah mana sirkuit dilihat. */ sudut?: (a: number) => void; /** Satu jari dipakai untuk hal lain. */ tanpaPutar?: boolean;
}) {
  // Kamera tidak pernah meluncur bila penonton meminta gerak dikurangi.
  const diam = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s = useContext(IsiSiaran), kendali = useRef<Kendali>(null), { camera, size } = useThree(), arah = useRef<number | null>(null), pas = useRef<{ kunci: string; dari: THREE.Vector3; ke: THREE.Vector3 } | null>(null), awal = useRef(true), terbang = useRef<{ kunci: string; t: number; lama: number; dari: THREE.Vector3; ke: THREE.Vector3; tinggi: number } | null>(null);
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera;
    // Geser pusat gambar ke tengah ruang yang tidak tertutup panel.
    c.setViewOffset(size.width, size.height, (tepi.kanan - tepi.kiri) / 2, (tepi.bawah - tepi.atas) / 2, size.width, size.height);
    awal.current = true;
    return () => c.clearViewOffset();
  }, [camera, size, tepi.atas, tepi.kanan, tepi.bawah, tepi.kiri]);

  useFrame((_, dt) => {
    const k = kendali.current, c = camera as THREE.PerspectiveCamera;
    if (!k || pandangan.jenis === 'bebas' || pandangan.jenis === 'pertarungan' || pandangan.jenis === 'sutradara') return;
    if (pandangan.jenis === 'seluruh') {
      arah.current = null;
      const L = Math.max(80, size.width - tepi.kiri - tepi.kanan), T = Math.max(80, size.height - tepi.atas - tepi.bawah);
      const kunci = `${L}x${T}`;
      if (pas.current?.kunci !== kunci) {
        const tan = Math.tan((c.fov * Math.PI) / 360), tv = (tan * T) / size.height, th = (tan * L) / size.height;
        // Jarak terdekat yang memuat seluruh garis, dicoba dari segala arah bila sudutnya tidak ditentukan.
        const coba = putar === undefined ? Array.from({ length: 36 }, (_, i) => (i * Math.PI) / 18) : [putar];
        const semua = coba.map((a) => ({ a, ...muat(r, a, tunduk, th, tv) }));
        const baik = semua.reduce((a, b) => (b.d < a.d * 0.995 ? b : a));
        pas.current = { kunci, dari: baik.dari, ke: baik.ke };
        sudut?.(baik.a);
      }
      A.copy(pas.current.dari); B.copy(pas.current.ke);
    } else {
      const S = pandangan.jenis === 'titik' ? pandangan.S : 0;
      const p = pandangan.jenis === 'titik' ? { ...s.lintasan.titik(S), arah: s.lintasan.arah(S) } : s.letak.get((pandangan as { mobil: string }).mobil), d = pandangan.jenis === 'titik' ? jauh * 2.4 : jauh;
      if (!p) return;
      r.ke(p.x, p.y, p.z, B); B.y += naik;
      const h = arah.current ?? p.arah, beda = Math.atan2(Math.sin(p.arah - h), Math.cos(p.arah - h));
      arah.current = h + beda * (1 - Math.exp(-dt * 1.4));
      // Kamera berdiri di jalan yang baru dilewati: di tanjakan ia tertinggal di bawah dan menengadah, di turunan ia di atas dan menunduk.
      const jarakS = 'S' in p ? p.S : S, belakang = s.lintasan.titik(jarakS - d), depan = s.lintasan.titik(jarakS + d * 0.6), y0 = r.ke(belakang.x, belakang.y, belakang.z, C).y + naik, beda2 = y0 - B.y, y1 = r.ke(depan.x, depan.y, depan.z, C).y + naik;
      A.set(B.x - Math.cos(arah.current) * d, B.y + Math.max(-d * 0.42, Math.min(d * 0.5, beda2)) + d * 0.62, B.z + Math.sin(arah.current) * d); B.y += Math.max(-d * 0.2, Math.min(d * 0.2, (y1 - B.y) * 0.35));
    }
    // Berpindah sasaran: kamera terbang melengkung, lebih lama bila lebih jauh. Sesudah tiba ia mengikuti dengan halus.
    const kunci = pandangan.jenis === 'ikuti' ? pandangan.mobil : pandangan.jenis === 'titik' ? `t${pandangan.S}` : 'seluruh', w = terbang.current;
    if (awal.current || diam) { terbang.current = { kunci, t: 1, lama: 0, dari: A.clone(), ke: B.clone(), tinggi: 0 }; c.position.copy(A); k.target.copy(B); }
    else if (!w || w.kunci !== kunci) { const j = c.position.distanceTo(A), rendah = Math.min(c.position.distanceTo(k.target), A.distanceTo(B)); terbang.current = { kunci, t: 0, lama: Math.min(2, 0.9 + (j / r.besar) * 0.45), dari: c.position.clone(), ke: k.target.clone(), tinggi: Math.max(0, Math.min(r.besar * 0.32, (k.target.distanceTo(B) - rendah * 0.5) * 0.3)) }; }
    else if (w.t < 1) { w.t = Math.min(1, w.t + Math.min(dt, 0.05) / w.lama); const e = w.t < 0.5 ? 4 * w.t ** 3 : 1 - (-2 * w.t + 2) ** 3 / 2, e2 = 1 - (1 - w.t) ** 3; c.position.lerpVectors(w.dari, A, e); c.position.y += Math.sin(Math.PI * e) * w.tinggi; k.target.lerpVectors(w.ke, B, e2); }
    else { const f = 1 - Math.exp(-dt * 6); c.position.lerp(A, f); k.target.lerp(B, f); }
    awal.current = false; k.update(); if (import.meta.env.DEV) (window as unknown as { kamera: unknown }).kamera = { tunduk: Math.asin(c.getWorldDirection(C).y) * 180 / Math.PI };
  });
  return <OrbitControls ref={kendali as never} makeDefault onStart={lepas} minDistance={20} maxDistance={r.besar * 9} maxPolarAngle={1.5} enableDamping={false} enableRotate={!tanpaPutar} enablePan={!tanpaPutar} />;
}
