/** Satu sirkuit berubah menjadi sirkuit berikutnya di tempat: garisnya, ketinggiannya, dan konturnya ikut bergerak. Dipakai hanya selama berubah. */
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Tema } from '../bersama/tema.ts';
import { lebarJalan, medanLapis, type Medan, type Ruang } from './bentuk3d.ts';

export const LAMA_MORF = 1500;
const N = 420, K = 96;
/** Titik pusat jalan di adegan, dari garis finis, menurut bagian putaran. */
function titik(r: Ruang): Float32Array { const a = new Float32Array(N * 3), v = new THREE.Vector3(); for (let i = 0; i < N; i++) { const p = r.l.titik((i / N) * r.l.panjang); r.ke(p.x, p.y, p.z, v); a.set([v.x, v.y, v.z], i * 3); } return a; }
/** Tinggi medan pada kisi yang sama untuk semua sirkuit. */
function kisi(r: Ruang, m: Medan, L: [number, number]): Float32Array { const a = new Float32Array(K * K); for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) a[j * K + i] = m.di((i / (K - 1) - 0.5) * L[0], (j / (K - 1) - 0.5) * L[1]) * r.tegak; return a; }

export function Morf({ dari, ke, tema, naik, selesai }: { dari: Ruang; ke: Ruang; tema: Tema; naik: number; selesai: () => void }) {
  const b = useMemo(() => {
    const A = medanLapis(dari), B = medanLapis(ke), LA = A.m.ukuran, LB = B.m.ukuran, L: [number, number] = [Math.max(LA[0], LB[0]), Math.max(LA[1], LB[1])];
    return { a: titik(dari), z: titik(ke), ha: kisi(dari, A.m, L), hz: kisi(ke, B.m, L), LA, LB, ta: A.tebal, tz: B.tebal };
  }, [dari, ke]);
  const g = useMemo(() => {
    const medan = new THREE.PlaneGeometry(1, 1, K - 1, K - 1).rotateX(-Math.PI / 2), jalan = new THREE.BufferGeometry(), idx: number[] = []; for (let i = 0; i < N; i++) { const k = i * 2, n = ((i + 1) % N) * 2; idx.push(k, k + 1, n, k + 1, n + 1, n); }
    jalan.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 6), 3)); jalan.setIndex(idx); return { medan, jalan };
  }, []);
  // Kontur dihitung di tiap piksel dari ketinggian yang sedang berubah, jadi tepi lapisnya bergerak mulus.
  const u = useMemo(() => ({ uTebal: { value: 1 }, uTepi: { value: new THREE.Color(tema.tepi) }, uMuka2: { value: new THREE.Color(tema.muka2) } }), [tema]);
  const papan = useMemo(() => { const m = new THREE.MeshStandardMaterial({ color: tema.muka, roughness: 0.85 }); m.onBeforeCompile = (h) => { Object.assign(h.uniforms, u); h.vertexShader = `varying float vTinggi;\n${h.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTinggi = position.y;'); h.fragmentShader = `varying float vTinggi; uniform float uTebal; uniform vec3 uTepi; uniform vec3 uMuka2;\n${h.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\n float lapis = vTinggi / uTebal, w = fwidth(lapis); diffuseColor.rgb = mix(diffuseColor.rgb, uMuka2, step(1.0, mod(floor(lapis), 2.0))); diffuseColor.rgb = mix(uTepi, diffuseColor.rgb, smoothstep(w * 0.6, w * 2.2, fract(lapis)));'); }; return m; }, [tema, u]);
  useEffect(() => () => { g.medan.dispose(); g.jalan.dispose(); papan.dispose(); }, [g, papan]);
  const t = useRef(0), usai = useRef(false);
  useFrame((_, dt) => {
    t.current = Math.min(1, t.current + (Math.min(dt, 0.05) * 1000) / LAMA_MORF); const x = t.current, e = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, c = (p: number, q: number) => p + (q - p) * e;
    u.uTebal.value = Math.max(0.5, c(b.ta, b.tz)); const M = g.medan.getAttribute('position') as THREE.BufferAttribute, X = c(b.LA[0], b.LB[0]), Z = c(b.LA[1], b.LB[1]), L0 = Math.max(b.LA[0], b.LB[0]), L1 = Math.max(b.LA[1], b.LB[1]);
    // Kisinya membentang seluas maket yang sedang tampil, dan tingginya dibaca di tempat yang sama pada kedua medan.
    const di = (h: Float32Array, px: number, pz: number) => { const i = Math.min(K - 1.001, Math.max(0, (px / L0 + 0.5) * (K - 1))), j = Math.min(K - 1.001, Math.max(0, (pz / L1 + 0.5) * (K - 1))), i0 = Math.floor(i), j0 = Math.floor(j), f = i - i0, q = j - j0; return (h[j0 * K + i0]! * (1 - f) + h[j0 * K + i0 + 1]! * f) * (1 - q) + (h[(j0 + 1) * K + i0]! * (1 - f) + h[(j0 + 1) * K + i0 + 1]! * f) * q; };
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const px = (i / (K - 1) - 0.5) * X, pz = (j / (K - 1) - 0.5) * Z; M.setXYZ(j * K + i, px, c(di(b.ha, px, pz), di(b.hz, px, pz)), pz); }
    M.needsUpdate = true; g.medan.computeVertexNormals();
    const J = g.jalan.getAttribute('position') as THREE.BufferAttribute, w = lebarJalan(ke) * 1.1, P = (i: number, s: number) => c(b.a[i * 3 + s]!, b.z[i * 3 + s]!);
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, z = (i + 1) % N, dx = P(z, 0) - P(a, 0), dz = P(z, 2) - P(a, 2), l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, y = P(i, 1) + naik * 1.4; J.setXYZ(i * 2, P(i, 0) + nx * w, y, P(i, 2) + nz * w); J.setXYZ(i * 2 + 1, P(i, 0) - nx * w, y, P(i, 2) - nz * w); }
    J.needsUpdate = true; if (x >= 1 && !usai.current) { usai.current = true; selesai(); }
  });
  return <><mesh geometry={g.medan} material={papan} receiveShadow frustumCulled={false} /><mesh geometry={g.jalan} frustumCulled={false} renderOrder={5}><meshBasicMaterial color={tema.jalan} side={THREE.DoubleSide} depthTest={false} transparent /></mesh></>;
}
