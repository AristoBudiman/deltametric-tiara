/**
 * Maket dari papan model: tiap lapis satu selang kontur dengan sisi yang lebih gelap. Sisi itulah garis konturnya,
 * jadi ketinggian dibaca dari tumpukan, bukan dari warna. Lintasan berdiri di atasnya sebagai badan jalan berdinding warna aksen.
 */
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { elevasi, selangKontur } from '../../../inti/elevasi.ts';
import { HP, useLayar, usePilihan, useTitik } from '../bersama/pakai.ts';
import type { Baris } from '../../../inti/klasemen.ts';
import type { Suasana } from '../bersama/tulis.ts';
import { useTema, type Tema } from '../bersama/tema.ts';
import { warnaTim } from '../bersama/warna.ts';
import { dinding, lebarJalan, medanLapis, pita, pitaTitik, type Ruang } from './bentuk3d.ts';
import { Lensa, type KendaliLensa } from './Lensa.tsx';
import type { Lapisan, Rona } from '../../../inti/lapisan.ts';
import { Kamera, type Pandangan, type Tepi } from './Kamera.tsx';
import { Label3D, type GayaLabel } from './Label3D.tsx';
import { Mobil3D } from './Mobil3D.tsx';
import { Morf } from './Morf.tsx';

function angka(teks: string, warna: string): THREE.CanvasTexture {
  const k = document.createElement('canvas'); k.width = 192; k.height = 80;
  const c = k.getContext('2d')!; c.font = "600 58px 'Titillium Web', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = warna; c.fillText(teks, 96, 43);
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Tinggi permukaan jalan di atas ketinggian aslinya, supaya tidak pernah tertelan lapis papan. */
export const naikJalan = (r: Ruang) => r.besar * 0.006;

function Meja({ b, y, tema }: { b: number; y: number; tema: Tema }) { return <mesh position={[0, y - b * 0.045, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[b * 9, b * 9]} /><meshStandardMaterial color={tema.meja} roughness={0.9} /></mesh>; }
function Lapis({ r, sudut, tema }: { r: Ruang; sudut: number | null; tema: Tema }) {
  const { selang } = medanLapis(r);
  const { lapis, tempat, alas } = useMemo(() => {
    const { m, tebal, cincin, ke } = medanLapis(r), H = r.besar;
    const tempat: { k: number; x: number; z: number; y: number }[] = [];
    const lapis = cincin.map((koordinat, k) => {
      const bentuk = koordinat.map((poli) => { const s = new THREE.Shape(poli[0]!.map(ke)); s.holes.push(...poli.slice(1).map((l) => new THREE.Path(l.map(ke)))); return s; });
      if (k) {
        // Angka ditaruh di tepi lapis yang paling jauh dari jalan dan dari angka lain.
        let nilai = -Infinity, di: (typeof tempat)[number] | null = null;
        for (const poli of koordinat) poli[0]!.forEach((p, i) => {
          if (i % 5) return;
          const q = ke(p), x = q.x, z = -q.y;
          if (Math.abs(x) > m.ukuran[0] / 2 - H * 0.05 || Math.abs(z) > m.ukuran[1] / 2 - H * 0.05) return;
          const v = Math.min(m.dekat(x, z), H * 0.09, ...tempat.map((t) => Math.hypot(t.x - x, t.z - z) * 0.8));
          if (v > nilai) { nilai = v; di = { k, x, z, y: k * tebal }; }
        });
        if (di && nilai > H * 0.025) tempat.push(di);
      }
      const bawah = k ? tebal : H * 0.03 + tebal * 0.5;
      const g = new THREE.ExtrudeGeometry(bentuk, { depth: bawah, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, k * tebal - bawah, 0);
      return g;
    });
    return { lapis, tempat, alas: { x: m.ukuran[0], z: m.ukuran[1], y: -H * 0.03 - tebal * 0.5 } };
  }, [r, selang]);
  const bahan = useMemo(() => [tema.muka, tema.muka2].map((w) => [new THREE.MeshStandardMaterial({ color: w, roughness: 0.92 }), new THREE.MeshStandardMaterial({ color: tema.tepi, roughness: 0.95, emissive: tema.tepi, emissiveIntensity: tema.malam ? 0.55 : 0.12 })]), [tema]);
  useEffect(() => () => { for (const x of bahan.flat()) x.dispose(); }, [bahan]);
  const teks = useMemo(() => tempat.map((t) => ({ ...t, map: angka(`+${t.k * selang}`, tema.tinta3d) })), [tempat, selang, tema]);
  const b = r.besar, u = b * 0.08;
  return (
    <>
      <Meja b={b} y={alas.y} tema={tema} />
      <mesh position={[0, alas.y - b * 0.022, 0]} castShadow receiveShadow><boxGeometry args={[alas.x + b * 0.05, b * 0.044, alas.z + b * 0.05]} /><meshStandardMaterial color={tema.alas} roughness={0.6} /></mesh>
      {lapis.map((g, i) => <mesh key={i} geometry={g} material={bahan[i % 2]} castShadow receiveShadow />)}
      {sudut !== null && teks.map((t) => (
        <mesh key={t.k} position={[t.x, t.y + b * 0.0012, t.z]} rotation={[-Math.PI / 2, 0, sudut]}><planeGeometry args={[u * 1.2, u * 0.5]} /><meshBasicMaterial map={t.map} transparent depthWrite={false} opacity={0.85} /></mesh>
      ))}
    </>
  );
}

function Jalan({ r, tema }: { r: Ruang; tema: Tema }) {
  const g = useMemo(() => {
    const w = lebarJalan(r), n = naikJalan(r), P = r.l.panjang, pt = r.l.berkas.pit, t = w * 0.16;
    const takik = (S: number, a: number) => pita(r, S - a, S + a, w, -w, n + r.besar * 0.0009, a);
    return {
      jalan: pita(r, 0, P, w, -w, n), bahu: [pita(r, 0, P, w + t, w, n), pita(r, 0, P, -w, -w - t, n)], dinding: dinding(r, w + t, n, n + selangKontur(elevasi(r.l).beda) * r.tegak + r.besar * 0.004),
      pit: pt ? pitaTitik(r, pt.x, pt.y, pt.z, w * 0.9, n * 0.75) : null, garis: takik(0, w * 0.42), sektor: (r.l.berkas.sektor ?? []).map((S) => takik(S, w * 0.16)),
    };
  }, [r]);
  return (
    <>
      <mesh geometry={g.dinding} castShadow receiveShadow>{/* Sisi yang membelakangi cahaya tetap berwarna aksen, hanya lebih gelap. */}<meshStandardMaterial color={tema.dinding} emissive={tema.dinding} emissiveIntensity={0.38} roughness={0.95} side={THREE.DoubleSide} /></mesh>
      {g.pit && <mesh geometry={g.pit} receiveShadow castShadow><meshStandardMaterial color={tema.pit} roughness={0.9} side={THREE.DoubleSide} /></mesh>}
      <mesh geometry={g.jalan} receiveShadow><meshStandardMaterial color={tema.jalan} roughness={0.88} side={THREE.DoubleSide} /></mesh>
      {g.bahu.map((x, i) => <mesh key={i} geometry={x} receiveShadow><meshStandardMaterial color={tema.bahu} side={THREE.DoubleSide} /></mesh>)}
      {[g.garis, ...g.sektor].map((x, i) => <mesh key={i} geometry={x}><meshStandardMaterial color={tema.bahu} /></mesh>)}
    </>
  );
}

/** Titik yang sedang disapu di profil elevasi atau grafik lain. */
function Titik({ r, warna }: { r: Ruang; warna: string }) {
  const S = useTitik(); return S === null ? null : <Jarum r={r} S={S} warna={warna} />;
}
function Jarum({ r, S, warna }: { r: Ruang; S: number; warna: string }) {
  const p = r.l.titik(S), v = r.ke(p.x, p.y, p.z), w = lebarJalan(r), t = r.besar * 0.07;
  return <group position={[v.x, v.y + naikJalan(r), v.z]}><mesh position-y={t / 2}><cylinderGeometry args={[w * 0.14, w * 0.14, t, 8]} /><meshBasicMaterial color={warna} /></mesh><mesh position-y={t}><sphereGeometry args={[w * 0.75, 20, 14]} /><meshBasicMaterial color={warna} /></mesh></group>;
}

export interface Ruas { dari: number; sampai: number; warna: string }
/** Mini-sektor yang sudah dilewati pembalap terpilih, menyala di tepi jalan sesuai statusnya. */
function PitaMini({ r, ruas }: { r: Ruang; ruas: Ruas[] }) {
  const kunci = ruas.map((x) => `${x.dari.toFixed(0)}${x.warna}`).join(), g = useMemo(() => { const w = lebarJalan(r), n = naikJalan(r) + r.besar * 0.0011; return ruas.map((x) => ({ warna: x.warna, sisi: [pita(r, x.dari + 6, x.sampai - 6, w * 1.42, w * 0.98, n), pita(r, x.dari + 6, x.sampai - 6, -w * 0.98, -w * 1.42, n)] })); }, [r, kunci]);
  useEffect(() => () => { for (const x of g) for (const y of x.sisi) y.dispose(); }, [g]);
  return <>{g.map((x, i) => x.sisi.map((y, j) => <mesh key={`${i}.${j}`} geometry={y}><meshBasicMaterial color={x.warna} side={THREE.DoubleSide} /></mesh>))}</>;
}

/** Bendera di ujung jarum; yang dipilih memakai pelat aksen. */
const label = (hp: boolean, t: Tema, nama: boolean, mobil: number): GayaLabel => ({
  nama, mobil,  huruf: hp ? 14 : 13, tinggi: 20, bantal: hp ? 6 : 7, naik: 12, tinta: t.tinta3d, lingkar: t.muka, teks: (b, p) => (p ? `${b.posisi} ${b.kode}` : b.kode),
  gambar(c, k, b, teks, p) {
    const w = warnaTim(b.warna, p ? t.pelat : t.label, 1.6), x = Math.min(k.x + k.w, Math.max(k.x, k.ax)), y = Math.min(k.y + k.h, Math.max(k.y, k.ay));
    c.strokeStyle = t.malam ? t.redup : t.tinta3d; c.lineWidth = p ? 1.75 : 1; c.beginPath(); c.moveTo(k.ax, k.ay); c.lineTo(x, y); c.stroke();
    c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 4; c.shadowOffsetY = 2; c.fillStyle = p ? t.pelat : t.label; c.fillRect(k.x, k.y, k.w, k.h); c.shadowColor = 'transparent';
    c.fillStyle = w; c.fillRect(k.x, k.y + k.h - 3, k.w, 3);
    c.fillStyle = p ? t.diPelat : t.diLabel; c.fillText(teks, k.x + (k.w - c.measureText(teks).width) / 2, k.y + k.h / 2 - 0.5);
  },
});
const CAHAYA: Partial<Record<Suasana['kunci'], string>> = { kuning: '#ffd84a', sc: '#ffd84a', vsc: '#ffd84a', merah: '#ff6a4a' };

/** Diingat selama halaman terbuka, jadi maket berikutnya langsung memakai mutu yang sanggup digambar. */
let mutuTerakhir = 2;
export interface IsiLensa { lapisan: Lapisan; warna: (r: Rona) => string }
export function Maket({ r, tepi, pandangan, ubahPandangan, su, tunduk = 0.62, lensa, nama = true, tikungan = true, kendali, mini, dari, sesudahMorf }: { r: Ruang; tepi: Tepi; pandangan: Pandangan; ubahPandangan: (p: Pandangan) => void; su: Suasana['kunci']; tunduk?: number; lensa?: IsiLensa | null; kendali?: { current: KendaliLensa }; nama?: boolean; tikungan?: boolean; /** Status mini-sektor pembalap terpilih di badan jalan. */ mini?: Ruas[]; /** Sirkuit sebelumnya, bila yang ini harus tumbuh darinya. */ dari?: Ruang | null; sesudahMorf?: () => void }) {
  const dekat = pandangan.jenis === 'ikuti' || pandangan.jenis === 'titik', tema = useTema(), hp = useLayar(HP), piksel = dekat ? (hp ? 44 : 66) : hp ? 20 : 26, [sudut, setSudut] = useState<number | null>(null), g = useMemo(() => label(hp, tema, nama, piksel), [hp, tema, nama, piksel]), b = r.besar, a = sudut ?? 0;
  // Dari dekat, dinding lapis menutup matahari yang rendah; langitnya diterangkan dan mataharinya dinaikkan.
  const e = useMemo(() => elevasi(r.l), [r]);
  const tanda = useMemo(() => (e.ada && e.beda > 8 ? [{ ...r.l.titik(e.tertinggi.s), naik: naikJalan(r), teks: `Tertinggi, +${Math.round(e.beda)} m` }, { ...r.l.titik(e.terendah.s), naik: naikJalan(r), teks: 'Terendah' }] : []), [e, r]);
  const nomor = useMemo(() => { const c = r.ke(r.pusat[0], r.pusat[1], r.dasar); return !tikungan ? [] : (r.l.berkas.tikungan ?? []).map((t) => { const p = r.l.titik(t.s), a = r.l.arah(t.s), v = r.ke(p.x, p.y, p.z), d = r.l.arah(t.s + 25) - r.l.arah(t.s - 25), belok = Math.sin(d); /* Sisi luar tikungan; di belokan yang tipis, sisi yang menjauhi pusat. */ const n: [number, number] = [-Math.sin(a), -Math.cos(a)], s = Math.abs(belok) > 0.12 ? -Math.sign(belok) : Math.sign(n[0] * (v.x - c.x) + n[1] * (v.z - c.z)) || 1; return { ...p, naik: naikJalan(r), luar: [n[0] * s, n[1] * s] as [number, number], teks: String(t.no) }; }); }, [r, tikungan]);
  // Cahaya datang rendah dari kiri belakang menurut arah pandang, supaya dinding dan tepi lapis selalu berbayang ke arah penonton.
  const sinar: [number, number, number] = [(-Math.cos(a) * 0.95 - Math.sin(a) * 0.55) * b, b * (dekat ? 1.7 : 0.72), (Math.sin(a) * 0.95 - Math.cos(a) * 0.55) * b];
  const batas = useMemo(() => ({ atas: 4, kanan: Math.max(2, tepi.kanan - 14), bawah: Math.max(2, tepi.bawah - 14), kiri: Math.max(2, tepi.kiri - 14) }), [tepi]);
  /** 2 penuh, 1 bayangan kasar dan piksel biasa, 0 tanpa bayangan. Turun sendiri bila gambarnya tersendat, dan tidak naik lagi supaya tidak bolak-balik. */
  const [mutu, setMutu] = useState(mutuTerakhir), turun = () => setMutu((x) => (mutuTerakhir = Math.max(0, x - 1)));
  const { pilih } = usePilihan(), wadah = useRef<HTMLCanvasElement>(null), larang = useRef({ saat: 0, kotak: [] as { x: number; y: number; w: number; h: number }[] });
  /** Tombol dan keterangan di atas maket, diukur ulang tiap setengah detik. */
  const terlarang = useCallback(() => {
    const k = larang.current, kini = performance.now(), el = wadah.current; if (!el || kini - k.saat < 500) return k.kotak;
    const a = el.getBoundingClientRect(); k.saat = kini; k.kotak = [...(el.closest('.maket')?.querySelectorAll('[data-larang]') ?? [])].map((e) => { const q = e.getBoundingClientRect(); return { x: q.left - a.left - 4, y: q.top - a.top - 4, w: q.width + 8, h: q.height + 8 }; }); return k.kotak;
  }, []);
  // Di HP hanya pemimpin, yang dipilih, dan tetangganya yang dinamai; sisanya tetap terlihat sebagai mobil.
  const tampil = useCallback((x: Baris, i: number, semua: readonly Baris[]) => { const p = semua.findIndex((y) => y.nomor === pilih); return i === 0 || Math.abs(i - p) <= 1; }, [pilih]);
  return (
    <Canvas ref={wadah} shadows={mutu > 0} dpr={mutu === 2 ? [1, 1.75] : mutu === 1 ? 1 : 0.75} camera={{ fov: 24, near: b * 0.004, far: b * 30 }} gl={{ toneMapping: THREE.NeutralToneMapping, toneMappingExposure: tema.pajanan }}>
      <PerformanceMonitor bounds={() => [24, 200]} ms={350} iterations={6} onDecline={turun} />
      <color attach="background" args={[tema.meja]} />
      <hemisphereLight args={[tema.langit[0], tema.langit[1], tema.langit[2] * (dekat ? 1.9 : 1)]} />
      <directionalLight position={sinar} intensity={tema.matahari[1]} color={CAHAYA[su] ?? tema.matahari[0]} castShadow={mutu > 0} key={mutu} shadow-mapSize={hp || mutu < 2 ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={b * 0.0012}
        shadow-camera-left={-b} shadow-camera-right={b} shadow-camera-top={b} shadow-camera-bottom={-b} shadow-camera-near={1} shadow-camera-far={b * 4} />
      {dari ? <><Morf dari={dari} ke={r} tema={tema} naik={naikJalan(r)} selesai={() => sesudahMorf?.()} /><Meja b={b} y={-b * 0.03} tema={tema} /></> : <><Lapis r={r} sudut={sudut} tema={tema} /><Jalan r={r} tema={tema} /></>}
      <Mobil3D r={r} gaya={{ latar: tema.jalan, piksel, naik: naikJalan(r) }} depan={!!lensa} />
      {mini && <PitaMini r={r} ruas={mini} />}
      {lensa && kendali && <Lensa r={r} lapisan={lensa.lapisan} warna={lensa.warna} kendali={kendali} tema={tema} hp={hp} naik={naikJalan(r)} />}
      {!lensa && <Titik r={r} warna={tema.tinta} />}
      <Label3D r={r} gaya={g} tanda={dari ? [] : tanda} nomor={dari ? [] : nomor} tepi={batas} larang={terlarang} tampil={hp ? tampil : undefined} />
      <Kamera r={r} pandangan={pandangan} lepas={() => ubahPandangan({ jenis: 'bebas' })} tepi={tepi} tunduk={tunduk} jauh={b * 0.13} naik={naikJalan(r)} sudut={setSudut} tanpaPutar={!!lensa && hp} />
    </Canvas>
  );
}
