/** Semua mobil sekaligus: satu mesh ber-instance untuk yang jauh, dan model rinci untuk yang dekat kamera. */
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useContext, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Ruang } from './bentuk3d.ts';
import { IsiSiaran } from '../bersama/pakai.ts';
import { RINGAN } from '../data/web.ts';
import { KOMPON, warnaTim } from '../bersama/warna.ts';

const ASET = import.meta.env.BASE_URL;
const MAKS = 30, V = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), K = new THREE.Vector3(), W = new THREE.Color(), E = new THREE.Euler();
/** Jarak kamera, dalam panjang mobil yang digambar, saat model rinci dipakai. */
const DEKAT = 16;

export interface GayaMobil { latar: string; /** Panjang mobil di layar paling kecil, piksel. */ piksel: number; naik?: number; skalaMaks?: number }

export function skalaMobil(kamera: THREE.Camera, pos: THREE.Vector3, tinggi: number, piksel: number, maks = 60): number {
  const c = kamera as THREE.PerspectiveCamera;
  const perMeter = c.isPerspectiveCamera ? tinggi / (2 * Math.max(1, c.position.distanceTo(pos)) * Math.tan((c.fov * Math.PI) / 360)) : (c as unknown as THREE.OrthographicCamera).zoom;
  return Math.min(maks, Math.max(1, piksel / (5.4 * perMeter)));
}

export function Mobil3D({ r, gaya, rinci = true, bayang = true, depan = false }: { r: Ruang; gaya: GayaMobil; rinci?: boolean; bayang?: boolean; /** Digambar di atas lembar lensa. */ depan?: boolean }) {
  const s = useContext(IsiSiaran), kecil = useGLTF(`${ASET}mobil/mobil-kecil.glb`), jauh = RINGAN ? null : useGLTF(`${ASET}mobil/mobil-jauh.glb`);
  const inst = useRef<THREE.InstancedMesh>(null), kelompok = useRef<THREE.Group>(null);
  const { geo, bahan } = useMemo(() => {
    let g: THREE.BufferGeometry | null = null;
    kecil.scene.traverse((o) => { if (o instanceof THREE.Mesh) g = (o.geometry as THREE.BufferGeometry).clone(); });
    g!.setAttribute('kompon', new THREE.InstancedBufferAttribute(new Float32Array(MAKS * 3).fill(0.5), 3));
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 });
    m.onBeforeCompile = (h) => {
      h.vertexShader = `attribute float _bagian; attribute vec3 kompon;\n${h.vertexShader}`.replace('#include <color_vertex>', `
        vColor = vec4( color.rgb, 1.0 );
        #ifdef USE_INSTANCING_COLOR
          if ( _bagian > 0.5 && _bagian < 1.5 ) vColor.rgb = instanceColor.rgb;
        #endif
        if ( _bagian > 1.5 ) vColor.rgb = kompon;`);
    };
    return { geo: g!, bahan: m };
  }, [kecil]);
  /** Beberapa salinan model rinci yang dipinjam mobil terdekat. */
  const dekat = useMemo(() => (!jauh ? [] : Array.from({ length: 4 }, () => {
    const o = jauh.scene.clone(true), cat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.05 }), pita = new THREE.MeshStandardMaterial({ roughness: 0.6 }), roda: THREE.Object3D[] = [];
    o.traverse((x) => {
      if (/^Roda_/.test(x.name)) roda.push(x);
      if (!(x instanceof THREE.Mesh)) return;
      const n = (x.material as THREE.Material).name;
      if (n === 'Cat') x.material = cat; else if (n === 'Pita') x.material = pita;
      x.castShadow = bayang;
    });
    return { o, cat, pita, roda };
  })), [jauh, bayang]);
  const putar = useRef(new Map<string, number>());
  useLayoutEffect(() => { const atur = (o: THREE.Object3D) => { o.traverse((x) => { if (!(x instanceof THREE.Mesh)) return; x.renderOrder = depan ? 14 : 0; const b = x.material as THREE.Material; if (b.transparent !== depan) { b.transparent = depan; b.needsUpdate = true; } }); }; atur(inst.current!); for (const x of dekat) atur(x.o); }, [depan, dekat, bahan]);

  useFrame(({ camera, size }) => {
    const im = inst.current;
    if (!im) return;
    const kompon = geo.getAttribute('kompon') as THREE.InstancedBufferAttribute;
    const calon: { m: string; d: number; skala: number; warna: string }[] = [];
    let n = 0;
    for (const b of s.baris) {
      const p = s.letak.get(b.nomor);
      if (!p || n >= MAKS) continue;
      r.ke(p.x, p.y, p.z, V); V.y += gaya.naik ?? 0;
      const skala = skalaMobil(camera, V, size.height, gaya.piksel, gaya.skalaMaks), warna = warnaTim(b.warna, gaya.latar);
      const d = camera.position.distanceTo(V) / (skala * 5.4);
      if (rinci && d < DEKAT) { calon.push({ m: b.nomor, d, skala, warna }); if (calon.length <= dekat.length) continue; }
      const naik = Math.atan2(r.l.titik(p.S + 6).z - r.l.titik(p.S - 6).z, 12) * r.tegak;
      Q.setFromEuler(E.set(0, p.arah, p.jalur === 'pit' ? 0 : naik, 'YXZ'));
      im.setMatrixAt(n, M.compose(V, Q, K.setScalar(skala * (0.55 + 0.45 * p.yakin))));
      im.setColorAt(n, W.set(warna));
      W.set(KOMPON[b.ban ?? '']?.warna ?? '#777777'); kompon.setXYZ(n, W.r, W.g, W.b);
      n++;
    }
    im.count = n; im.instanceMatrix.needsUpdate = true; kompon.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    calon.sort((a, b) => a.d - b.d);
    dekat.forEach((x, i) => {
      const c = calon[i];
      x.o.visible = !!c;
      if (!c) return;
      const p = s.letak.get(c.m)!, b = s.baris.find((y) => y.nomor === c.m)!;
      r.ke(p.x, p.y, p.z, x.o.position); x.o.position.y += gaya.naik ?? 0;
      x.o.rotation.set(0, p.arah, Math.atan2(r.l.titik(p.S + 6).z - r.l.titik(p.S - 6).z, 12) * r.tegak, 'YXZ');
      x.o.scale.setScalar(c.skala);
      x.cat.color.set(c.warna); x.pita.color.set(KOMPON[b.ban ?? '']?.warna ?? '#777777');
      const lalu = putar.current.get(c.m) ?? p.S;
      for (const w of x.roda) w.rotation.z += (p.S - lalu) / 0.355;
      putar.current.set(c.m, p.S);
    });
  });
  return (
    <>
      <instancedMesh ref={inst} args={[geo, bahan, MAKS]} frustumCulled={false} castShadow={bayang} />
      <group ref={kelompok}>{dekat.map((x, i) => <primitive key={i} object={x.o} />)}</group>
    </>
  );
}
useGLTF.preload(`${ASET}mobil/mobil-kecil.glb`); if (!RINGAN) useGLTF.preload(`${ASET}mobil/mobil-jauh.glb`);
