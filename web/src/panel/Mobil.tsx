/** Mobil pembalap terpilih dari dekat: diputar dengan seretan atau panah, dengan ban sesuai kompon dan umurnya. Hanya digambar saat ada yang berubah. */
import { useGLTF } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import * as THREE from 'three';
import { Ban } from '../bersama/Ban.tsx';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { useTema, type Tema } from '../bersama/tema.ts';
import { KOMPON, warnaTim } from '../bersama/warna.ts';
import { bisaWebgl } from '../maket/Peta2D.tsx';

const BERKAS = `${import.meta.env.BASE_URL}mobil/mobil-diam.glb`, WEBGL = bisaWebgl();
/** Umur saat pita kompon sudah tampak habis; hanya untuk digambar. */
const HABIS = 40;
function Badan({ warna, ban, umur, sudut, tema }: { warna: string; ban: string | null; umur: number; sudut: { current: { tuju: number; kini: number } }; tema: Tema }) {
  const { scene } = useGLTF(BERKAS), { invalidate, camera, size } = useThree(), k = useRef<THREE.Group>(null);
  const m = useMemo(() => { const o = scene.clone(true), cat = new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }), pita = new THREE.MeshStandardMaterial({ roughness: 0.75 }); o.traverse((x) => { if (!(x instanceof THREE.Mesh)) return; const n = (x.material as THREE.Material).name; if (n === 'Cat') x.material = cat; else if (n === 'Pita') x.material = pita; x.castShadow = x.receiveShadow = true; }); return { o, cat, pita }; }, [scene]);
  useEffect(() => { m.cat.color.set(warna); m.pita.color.set(KOMPON[ban ?? '']?.warna ?? '#6b6f72').lerp(new THREE.Color('#2a2b2c'), Math.min(0.72, (umur / HABIS) * 0.72)); invalidate(); }, [m, warna, ban, umur]);
  // Panel yang sempit melihat mobilnya dari lebih jauh, jadi tidak pernah terpotong.
  useEffect(() => { const c = camera as THREE.PerspectiveCamera, tan = Math.tan((c.fov * Math.PI) / 360), d = Math.max(3 / (tan * (size.width / size.height)), 1.45 / tan); c.position.set(0, d * 0.3, d * 0.955); c.lookAt(0, 0.35, 0); invalidate(); }, [camera, size]);
  useFrame((_, dt) => { const s = sudut.current, beda = s.tuju - s.kini; s.kini += beda * (1 - Math.exp(-Math.min(dt, 0.05) * 9)); if (k.current) k.current.rotation.y = s.kini; if (Math.abs(beda) > 0.002) invalidate(); });
  return <><hemisphereLight args={[tema.langit[0], tema.langit[1], 1.5]} /><directionalLight position={[3, 6, 5]} intensity={2.6} color={tema.matahari[0]} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-normalBias={0.03} /><group ref={k} rotation-y={sudut.current.kini}><primitive object={m.o} /></group>
    <mesh rotation-x={-Math.PI / 2} position-y={-0.002} receiveShadow><circleGeometry args={[3.3, 72]} /><meshStandardMaterial color={tema.muka} roughness={0.9} /></mesh></>;
}
/** `putar` dari luar menambah sudut, misalnya dari gulir. */
export function Mobil3DDiam({ warna, ban = null, umur = 0, nama, putar }: { warna: string | null; ban?: string | null; umur?: number; nama: string; putar?: number }) {
  const t = useTema(), sudut = useRef({ tuju: -0.7, kini: -0.7 }), segar = useRef<() => void>(() => {}), geser = useRef<number | null>(null), diam = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ke = (d: number) => { sudut.current.tuju += d; if (diam) sudut.current.kini = sudut.current.tuju; segar.current(); }; const lalu = useRef(putar ?? 0); useEffect(() => { if (putar === undefined) return; ke(putar - lalu.current); lalu.current = putar; }, [putar]);
  if (!WEBGL) return null;
  return <div className="mobil3d" role="img" aria-label={`Mobil ${nama}. Putar dengan seretan atau panah kiri dan kanan`} tabIndex={0} onKeyDown={(e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 0.35 : e.key === 'ArrowLeft' ? -0.35 : 0; if (d) { e.preventDefault(); ke(d); } }}
    onPointerDown={(e: PointerEvent) => { geser.current = e.clientX; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }} onPointerMove={(e: PointerEvent) => { if (geser.current !== null) { ke((e.clientX - geser.current) * 0.011); geser.current = e.clientX; } }} onPointerUp={() => { geser.current = null; }} onPointerCancel={() => { geser.current = null; }}>
    <Canvas frameloop="demand" shadows dpr={[1, 2]} camera={{ fov: 26 }} gl={{ toneMapping: THREE.NeutralToneMapping, toneMappingExposure: t.pajanan * 1.05, alpha: true }} onCreated={(x) => { segar.current = x.invalidate; }}><Suspense fallback={null}><Badan warna={warnaTim(warna, t.kertas, 1.4)} ban={ban} umur={umur} sudut={sudut} tema={t} /></Suspense></Canvas></div>;
}
export function PanelMobil() {
  const s = useSiaran(), { pilih } = usePilihan(), b = s.baris.find((x) => x.nomor === pilih); if (!b) return <p className="redup rinci-kosong">Pilih pembalap di klasemen untuk melihat mobilnya.</p>;
  return <section className="panel-mobil"><Mobil3DDiam warna={b.warna} ban={b.ban} umur={b.umurBan ?? 0} nama={b.tim} /><p><b>{b.nomor} {b.kode}</b><Ban kompon={b.ban} />{b.ban ? `${KOMPON[b.ban]?.nama}${b.banBaru === false ? ' bekas' : ''}, ${b.umurBan ?? 0} lap` : 'Ban belum diketahui'}</p></section>;
}
