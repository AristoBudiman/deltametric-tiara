/**
 * Lensa di atas maket. Di dalam lingkarannya papan berganti lembar ukur: garis kontur asli dan pita yang tebalnya mengikuti nilai lapisan.
 * Tepinya beriak hanya selama digerakkan. Digeser dengan tetikus, satu jari, atau panah; panel lain ikut menunjuk tempat yang sama.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Lapisan, Rona } from '../../../inti/lapisan.ts';
import { useSorot } from '../bersama/pakai.ts';
import type { Tema } from '../bersama/tema.ts';
import { lebarJalan, medanLapis, type Ruang } from './bentuk3d.ts';

const TOPENG = /* glsl */`
uniform vec2 uPusat; uniform vec2 uGerak; uniform float uJari; uniform float uWaktu; uniform float uDpr;
float dalam() {
  vec2 p = gl_FragCoord.xy / uDpr - uPusat; float r = length(p), a = atan(p.y, p.x), v = length(uGerak), k = min(v * 0.0016, 1.0);
  float riak = sin(a * 3.0 + uWaktu * 5.0) * 0.5 + sin(a * 5.0 - uWaktu * 7.0) * 0.3 + sin(a * 2.0 + uWaktu * 3.0) * 0.4;
  float ekor = v > 1.0 ? max(0.0, dot(p / max(r, 1.0), -uGerak / v)) : 0.0;
  return uJari * (1.0 + riak * 0.045 * k + pow(ekor, 3.0) * 0.32 * k - 0.05 * k) - r;
}`;
export interface KendaliLensa { /** Tempat yang diminta, piksel dari kiri atas. */ x: number; y: number; /** Terpaku pada tempat di lintasan, bukan pada layar. */ kunci: number | null; S: number | null; mulai: boolean }
export const kendaliBaru = (): KendaliLensa => ({ x: 0, y: 0, kunci: null, S: null, mulai: false });

/** Pita dengan tebal dan warna yang berganti sepanjang lintasan. */
function pitaNilai(r: Ruang, n: number, setengah: (S: number) => number, warna: (S: number) => THREE.Color, naik: number): THREE.BufferGeometry {
  const pos = new Float32Array((n + 1) * 6), w = new Float32Array((n + 1) * 6), idx: number[] = [], v = new THREE.Vector3(), P = r.l.panjang;
  for (let i = 0; i <= n; i++) {
    const S = (i / n) * P, p = r.l.titik(S), a = r.l.arah(S), h = setengah(Math.min(S, P - 0.01)), c = warna(Math.min(S, P - 0.01));
    [h, -h].forEach((d, j) => { r.ke(p.x - Math.sin(a) * d, p.y + Math.cos(a) * d, p.z, v); pos.set([v.x, v.y + naik, v.z], i * 6 + j * 3); w.set([c.r, c.g, c.b], i * 6 + j * 3); });
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(w, 3)); g.setIndex(idx); return g;
}

export function Lensa({ r, lapisan, warna, kendali, tema, hp, naik }: { r: Ruang; lapisan: Lapisan; warna: (r: Rona) => string; kendali: { current: KendaliLensa }; tema: Tema; hp: boolean; naik: number }) {
  const sorot = useSorot(), lapor = sorot.tunjuk, { gl, size } = useThree(), diam = matchMedia('(prefers-reduced-motion: reduce)').matches, jari = Math.max(64, Math.min(hp ? 92 : 150, Math.min(size.width, size.height) * (hp ? 0.27 : 0.25)));
  const u = useMemo(() => ({ uPusat: { value: new THREE.Vector2(-999, -999) }, uGerak: { value: new THREE.Vector2() }, uJari: { value: 0 }, uWaktu: { value: 0 }, uDpr: { value: 1 } }), []);
  const bahan = useMemo(() => {
    const umum = { uniforms: u, transparent: true, depthTest: false, depthWrite: false };
    return {
      lembar: new THREE.ShaderMaterial({ ...umum, uniforms: { ...u, uKertas: { value: new THREE.Color(tema.kertas) }, uTinta: { value: new THREE.Color(tema.tinta) } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `${TOPENG} uniform vec3 uKertas; uniform vec3 uTinta; void main() { float d = dalam(); if (d < -14.0) discard; float isi = smoothstep(-0.75, 0.75, d), tepi = smoothstep(3.4, 2.2, d), teduh = 0.34 * exp(d / 5.0) * (1.0 - isi); gl_FragColor = vec4(mix(mix(vec3(0.05, 0.055, 0.065), uKertas, isi), uTinta, tepi * isi), max(isi * mix(0.955, 1.0, tepi), teduh)); #include <colorspace_fragment> }`.replace('#include', '\n#include').replace('> }', '>\n}') }),
      kontur: new THREE.ShaderMaterial({ ...umum, uniforms: { ...u, uWarna: { value: new THREE.Color(tema.redup) } }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `${TOPENG} uniform vec3 uWarna; void main() { float d = dalam(); if (d < 3.0) discard; gl_FragColor = vec4(uWarna, 0.5);\n#include <colorspace_fragment>\n}` }),
      pita: new THREE.ShaderMaterial({ ...umum, side: THREE.DoubleSide, vertexColors: true, vertexShader: 'varying vec3 vWarna; void main() { vWarna = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `${TOPENG} varying vec3 vWarna; void main() { float d = dalam(); if (d < 3.0) discard; gl_FragColor = vec4(vWarna, 1.0);\n#include <colorspace_fragment>\n}` }),
    };
  }, [u, tema]);
  useEffect(() => () => { for (const b of Object.values(bahan)) b.dispose(); }, [bahan]);
  const layar = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; }, []);
  const kontur = useMemo(() => { const { cincin, tebal, ke } = medanLapis(r), pos: number[] = []; cincin.forEach((poli, k) => { if (!k) return; for (const l of poli) for (const c of l) for (let i = 1; i < c.length; i++) { const a = ke(c[i - 1]!), b = ke(c[i]!); pos.push(a.x, k * tebal, -a.y, b.x, k * tebal, -b.y); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; }, [r]);
  const isi = useMemo(() => { const w = lebarJalan(r), n = Math.ceil(r.l.panjang / 8), tetap = new THREE.Color(tema.redup), simpan = new Map<string, THREE.Color>(), c = (h: string) => { let x = simpan.get(h); if (!x) simpan.set(h, (x = new THREE.Color(h))); return x; }; return { garis: pitaNilai(r, n, () => w * 0.16, () => tetap, naik), nilai: pitaNilai(r, n, (S) => w * (0.16 + lapisan.tebal(S) * 1.75), (S) => c(warna(lapisan.rona(S))), naik) }; }, [r, lapisan, warna, naik, tema]);
  useEffect(() => () => { isi.garis.dispose(); isi.nilai.dispose(); }, [isi]);
  const jalan = useMemo(() => { const n = Math.ceil(r.l.panjang / 14), a = new Float32Array(n * 3), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { const p = r.l.titik((i / n) * r.l.panjang); r.ke(p.x, p.y, p.z, v); a.set([v.x, v.y + naik, v.z], i * 3); } return { n, a }; }, [r, naik]);

  useEffect(() => {
    const el = gl.domElement, k = kendali.current, jauh = hp ? jari * 0.75 : 0;
    // Di layar sentuh lensa berada di atas jari, supaya yang dilihat tidak tertutup.
    const f = (e: PointerEvent) => { if (e.pointerType === 'touch' ? !e.isPrimary : e.buttons !== 0) return; const q = el.getBoundingClientRect(); k.x = e.clientX - q.left; k.y = e.clientY - q.top - (e.pointerType === 'touch' ? jauh : 0); k.kunci = null; k.mulai = true; };
    el.addEventListener('pointermove', f); el.addEventListener('pointerdown', f); return () => { el.removeEventListener('pointermove', f); el.removeEventListener('pointerdown', f); };
  }, [gl, hp, jari, kendali]);
  // Panel lain menunjuk tempat: lensanya ikut ke sana.
  useEffect(() => sorot.langganan(() => { const k = kendali.current; if (sorot.titik !== null && sorot.titik !== k.S) k.kunci = sorot.titik; }), [sorot, kendali]);
  useEffect(() => () => { lapor(null); }, []);
  const v = useMemo(() => new THREE.Vector3(), []), gerak = useRef({ x: 0, y: 0, siap: false });
  useFrame(({ camera }, dt0) => {
    const k = kendali.current, dt = Math.min(0.05, dt0), L = size.width, T = size.height, layarkan = (i: number) => { v.fromArray(jalan.a, i * 3).project(camera); return [((v.x + 1) / 2) * L, ((1 - v.y) / 2) * T, v.z] as const; };
    if (k.kunci !== null) { const [x, y] = layarkan(((Math.round((k.kunci / r.l.panjang) * jalan.n) % jalan.n) + jalan.n) % jalan.n); k.x = x; k.y = y; } else if (!k.mulai) { k.x = L / 2; k.y = T * 0.46; }
    const g = gerak.current, tx = k.x, ty = T - k.y, p = u.uPusat.value; if (!g.siap) { p.set(tx, ty); g.siap = true; }
    const x0 = p.x, y0 = p.y, f = diam ? 1 : 1 - Math.exp(-dt * 16); p.x += (tx - p.x) * f; p.y += (ty - p.y) * f;
    const gx = (p.x - x0) / Math.max(dt, 1e-3), gy = (p.y - y0) / Math.max(dt, 1e-3), h = 1 - Math.exp(-dt * 9), v2 = u.uGerak.value; if (diam) v2.set(0, 0); else v2.set(v2.x + (gx - v2.x) * h, v2.y + (gy - v2.y) * h); if (v2.length() < 4) v2.set(0, 0);
    u.uJari.value += (jari - u.uJari.value) * (diam ? 1 : 1 - Math.exp(-dt * 7)); u.uWaktu.value += dt; u.uDpr.value = gl.getPixelRatio();
    let baik = -1, d = (jari * 0.8) ** 2; for (let i = 0; i < jalan.n; i++) { const [x, y, z] = layarkan(i); if (z > 1) continue; const q = (x - p.x) ** 2 + (T - y - p.y) ** 2; if (q < d) { d = q; baik = i; } }
    const S = baik < 0 ? null : (baik / jalan.n) * r.l.panjang; if (S === null ? k.S !== null : k.S === null || Math.abs(S - k.S) >= 9) { k.S = S; lapor(S); }
  });
  return <group><mesh geometry={layar} material={bahan.lembar} renderOrder={10} frustumCulled={false} /><lineSegments geometry={kontur} material={bahan.kontur} renderOrder={11} frustumCulled={false} /><mesh geometry={isi.garis} material={bahan.pita} renderOrder={12} frustumCulled={false} /><mesh geometry={isi.nilai} material={bahan.pita} renderOrder={13} frustumCulled={false} /></group>;
}
