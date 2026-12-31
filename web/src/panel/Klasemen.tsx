/**
 * Klasemen di atas jalan: tiap baris punya mobilnya sendiri pada sumbu detik di belakang yang terdepan.
 * Race memakai jarak di lintasan, Qualifying dan Practice memakai selisih waktu lap. Hidung mobil menunjuk angkanya.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { Baris } from '../../../inti/klasemen.ts';
import { Ban } from '../bersama/Ban.tsx';
import type { Istilah } from '../bersama/istilah.ts';
import { Jelas } from '../bersama/Jelas.tsx';
import { Kode } from '../bersama/Kode.tsx';
import { usePilihan, useSiaran } from '../bersama/pakai.ts';
import { pembuatSprite, SPRITE } from '../bersama/sprite.ts';
import { TandaTim } from '../bersama/TandaTim.tsx';
import { useTema, type Tema } from '../bersama/tema.ts';
import { lapKini, lapTeks, STATUS, suasana, tulisGap } from '../bersama/tulis.ts';
import { Stint } from './Stint.tsx';
import { KOMPON, warnaTim } from '../bersama/warna.ts';
import type { Siaran } from '../data/siaran.ts';
import { buatModel, waktuTerbaik, type JenisModel, type Model } from './klasemen-model.ts';

/** `sempit`: panel kecil di PC, dengan baris yang terlalu pendek untuk angka bertingkat. */
export type Ukuran = 'hp' | 'sempit' | 'biasa' | 'lengkap';
interface Kolom { judul: string; i?: Istilah; lebar: number; kiri?: boolean; isi: (b: Baris, i: number, m: Model, s: Siaran) => ReactNode }
const tanda = (d: number) => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(3)}`;
const status = (b: Baris) => STATUS[b.status];
const ban = (umur: boolean): Kolom => ({ judul: 'Ban', i: 'ban', lebar: umur ? 42 : 20, kiri: true, isi: (b) => <span className="kl-ban"><Ban kompon={b.ban} />{umur && b.ban && b.umurBan}</span> });
const lapIni: Kolom = { judul: 'Lap ini', i: 'lapini', lebar: 74, isi: (b, _i, m) => { const f = m.flying.get(b.nomor); return f ? <b>{f.selisih === null ? `S${f.selesai}` : tanda(f.selisih)}</b> : <span className="redup">{b.status === 'gugur' ? '' : status(b)}</span>; } };
const selisih = (b: Baris, i: number, m: Model, s: Siaran) => { const x = m.x.get(b.nomor); return x === undefined ? <span className="redup">{b.status === 'gugur' ? 'Gugur' : 'Belum ada'}</span> : i === 0 ? lapTeks(waktuTerbaik(s, b, m)) : tanda(x); };
const KOLOM: Record<JenisModel, Record<Ukuran, Kolom[]>> = (() => {
  const gap: Kolom = { judul: 'Gap', i: 'gap', lebar: 78, isi: (b) => (b.status === 'lintasan' ? tulisGap(b.gap, 'Pemimpin') : status(b)) };
  const interval: Kolom = { judul: 'Interval', i: 'interval', lebar: 68, isi: (b, i) => status(b) || (i ? tulisGap(b.interval) : 'Pemimpin') };
  const intervalSaja: Kolom = { ...interval, isi: (b, i) => (i && b.status !== 'tersingkir' ? tulisGap(b.interval) : '') };
  const tren: Kolom = { judul: 'Tren', i: 'tren', lebar: 56, isi: (b, _i, m) => <Tren t={m.tren.get(b.nomor) ?? null} /> };
  const berdua: Kolom = { ...interval, lebar: 74, isi: (b, i, m, s) => <span className="kl-berdua">{interval.isi(b, i, m, s)}{m.tren.get(b.nomor) != null && <Tren t={m.tren.get(b.nomor)!} />}</span> };
  const terakhir: Kolom = { judul: 'Lap terakhir', lebar: 88, isi: (b) => <span data-cepat={b.lapTerakhir.tercepat ? 'semua' : b.lapTerakhir.terbaikPribadi ? 'pribadi' : undefined}>{lapTeks(b.lapTerakhir.waktu)}</span> };
  const sel: Kolom = { judul: 'Selisih', i: 'selisih', lebar: 78, isi: selisih }, waktu: Kolom = { judul: 'Terbaik', lebar: 80, isi: (b, _i, m, s) => lapTeks(waktuTerbaik(s, b, m)) };
  const lap: Kolom = { judul: 'Lap', lebar: 34, isi: (b, _i, _m, s) => s.sesi.catatan[b.nomor]?.lap.length ?? 0 };
  const pace: Kolom = { judul: 'Pace', i: 'longrun', lebar: 78, isi: (b, _i, m) => (m.longrun.has(b.nomor) ? lapTeks(m.longrun.get(b.nomor)!.pace) : <span className="redup">Belum ada</span>) };
  const turun: Kolom = { judul: 'Per lap', i: 'penurunan', lebar: 60, isi: (b, _i, m) => { const r = m.longrun.get(b.nomor); return r ? `${r.penurunan < 0 ? '−' : '+'}${Math.abs(r.penurunan).toFixed(2)}` : ''; } };
  const jumlah: Kolom = { judul: 'Lap', lebar: 34, isi: (b, _i, m) => m.longrun.get(b.nomor)?.jumlah ?? '' };
  const banRun: Kolom = { judul: 'Ban', i: 'ban', lebar: 20, kiri: true, isi: (b, _i, m) => m.longrun.has(b.nomor) && <Ban kompon={m.longrun.get(b.nomor)!.kompon} /> };
  return {
    race: { hp: [berdua, ban(false)], sempit: [{ ...interval, lebar: 62 }], biasa: [interval, tren, ban(true)], lengkap: [gap, intervalSaja, tren, ban(true), terakhir] },
    kuali: { hp: [{ ...sel, lebar: 66 }, { ...lapIni, lebar: 58 }], sempit: [{ ...sel, lebar: 66 }], biasa: [sel, lapIni, ban(true)], lengkap: [waktu, sel, lapIni, ban(true)] },
    practice: { hp: [sel, ban(false)], sempit: [{ ...sel, lebar: 66 }], biasa: [sel, lap, ban(true)], lengkap: [waktu, sel, lapIni, lap, ban(true)] },
    longrun: { hp: [pace, banRun], sempit: [{ ...pace, lebar: 66 }], biasa: [pace, turun, jumlah, banRun], lengkap: [pace, turun, jumlah, banRun] },
  };
})();
const JUDUL: Record<JenisModel, [string, string, Istilah]> = {
  race: ['Detik di belakang pemimpin', 'Detik ke pemimpin', 'jalan'], kuali: ['Detik dari yang tercepat', 'Dari tercepat', 'jalanKuali'],
  practice: ['Detik dari yang tercepat', 'Dari tercepat', 'jalanPractice'], longrun: ['Pace long run, detik per lap', 'Pace long run', 'longrun'],
};

export function Klasemen({ ukuran, tinggi, tumbuh, alat, stint: stintLuar }: { /** Strategi ban menggantikan jalan jarak; tanpa ini klasemen punya pilihannya sendiri. */ stint?: boolean; ukuran: Ukuran; /** Tinggi baris; tanpa ini mengisi ruang. */ tinggi?: number; /** Isi yang tumbuh di bawah baris terpilih. */ tumbuh?: ReactNode; /** Pilihan tampilan di kepala. */ alat?: ReactNode }) {
  const s = useSiaran(), tema = useTema(), { pilih, ubah } = usePilihan(), wadah = useRef<HTMLDivElement>(null), kanvas = useRef<HTMLCanvasElement>(null), isi = useRef<HTMLDivElement>(null);
  const [T, setT] = useState(0), [B, setB] = useState(0), [terbuka, buka] = useState(false), [lr, setLr] = useState(false), [stintDalam, setStint] = useState(false), stint = stintLuar ?? stintDalam, [sprite, setSprite] = useState<Sprite | null>(null);
  useEffect(() => { void pembuatSprite().then((f) => setSprite(() => f)); }, []);
  useEffect(() => { const o = new ResizeObserver(([e]) => setT(e!.contentRect.height)); o.observe(wadah.current!); return () => o.disconnect(); }, []);
  const m = useMemo(() => buatModel(s, pilih, lr, suasana(s.sesi).kunci === 'selesai'), [s, s.versi, pilih, lr]), n = Math.max(1, m.baris.length), rh = tinggi ?? Math.max(20, T / n), sel = m.baris.findIndex((b) => b.nomor === pilih);
  const buka2 = terbuka && !!tumbuh && sel >= 0, ruang = buka2 ? B : 0, kolom = KOLOM[m.jenis][ukuran], hp = ukuran === 'hp';
  // Isi yang tumbuh memakai tinggi aslinya, jadi tidak pernah terpotong.
  useEffect(() => { const e = isi.current; if (!e) return; const o = new ResizeObserver(() => setB(e.offsetHeight)); o.observe(e); setB(e.offsetHeight); return () => o.disconnect(); }, [buka2]);
  // Pembalap yang diikuti langsung terlihat saat layar dibuka di HP.
  useEffect(() => { if (hp) requestAnimationFrame(() => wadah.current?.querySelector<HTMLElement>(`[data-m='${pilih}']`)?.scrollIntoView({ block: 'center' })); }, [hp]);
  const susun = useRef<Susun>(null!); susun.current = { m, tinggi: rh, buka: ruang, pilih, sel };
  useEffect(() => { if (sprite) return lukisTerus(kanvas.current!, s, susun, tema, sprite, hp); }, [s, sprite, tema, hp]);
  const pindah = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0, b = d && m.baris[Math.min(n - 1, Math.max(0, sel + d))];
    if (b) { e.preventDefault(); ubah(b.nomor); wadah.current?.querySelector<HTMLElement>(`[data-m='${b.nomor}']`)?.focus(); }
  };
  const depan = hp ? [20, 34, 36] : ukuran === 'lengkap' ? [28, 34, 48] : [22, 34, 40], jarak = 8, kiri = 8 + depan.reduce((a, b) => a + b + jarak, 0), kanan = 12 + kolom.reduce((a, k) => a + k.lebar + jarak, 0), J = JUDUL[m.jenis], ban = stint && m.jenis === 'race', [lapKe, lapTotal] = lapKini(s.sesi);
  return (
    <section className="klasemen" data-ukuran={ukuran} aria-label="Klasemen" style={{ '--lajur': `${depan.map((x) => `${x}px`).join(' ')} minmax(0, 1fr) ${kolom.map((k) => `${k.lebar}px`).join(' ')}`, '--kiri': `${kiri - 4}px`, '--kanan': `${kanan - 4}px` } as CSSProperties}>
      {(alat || m.jenis !== 'kuali') && <div className="kl-alat">{alat}{m.jenis === 'race' && stintLuar === undefined && <div className="pilah" role="group" aria-label="Isi jalan"><button aria-pressed={!stint} onClick={() => setStint(false)}>Jarak</button><button aria-pressed={stint} onClick={() => setStint(true)}>Strategi ban</button></div>}{(m.jenis === 'practice' || m.jenis === 'longrun') && <div className="pilah" role="group" aria-label="Yang dibandingkan"><button aria-pressed={!lr} onClick={() => setLr(false)}>Lap terbaik</button><button aria-pressed={lr} onClick={() => setLr(true)}>Long run</button></div>}</div>}
      <div className="kl-kepala"><span className="kl-judul"><Jelas i={ban ? 'strategi' : J[2]}>{ban ? 'Stint tiap mobil' : J[hp || ukuran === 'sempit' ? 1 : 0]}</Jelas></span>{kolom.map((k) => <span key={k.judul} className={k.kiri ? '' : 'n'}>{k.i ? <Jelas i={k.i}>{k.judul}</Jelas> : k.judul}</span>)}</div>
      <div className="kl-isi" ref={wadah} onKeyDown={pindah} style={{ height: tinggi ? n * tinggi + ruang : undefined }}>
        <div className="kl-latar" data-stint={ban || undefined}><canvas ref={kanvas} role="img" aria-label={J[0]} hidden={ban} />{ban && lapTotal > 0 && <><i style={{ left: `${(lapKe / lapTotal) * 100}%` }} /><span>Lap 1</span><span>{lapTotal}</span></>}</div>
        <ol>
          {m.baris.map((b, i) => (
            <li key={b.nomor} style={{ height: rh, transform: `translateY(${i * rh + (sel >= 0 && i > sel ? ruang : 0)}px)` }}>
              <button data-m={b.nomor} aria-pressed={i === sel} aria-expanded={tumbuh && i === sel ? buka2 : undefined} data-keluar={b.status === 'tersingkir' || b.status === 'gugur' || undefined} onClick={() => { buka(i === sel ? !terbuka : true); ubah(b.nomor); }} aria-label={`${b.posisi} ${b.nama}, ${STATUS[b.status] || tulisGap(b.gap, 'memimpin')}`}>
                <span className="n">{m.jenis === 'longrun' ? (m.longrun.has(b.nomor) ? i + 1 : '') : b.posisi}</span><TandaTim nama={b.tim} warna={b.warna} /><Kode k={b.kode} />{ban ? <Stint s={s} b={b} /> : <span />}
                {kolom.map((k) => <span key={k.judul} className={k.kiri ? '' : 'n'}>{k.isi(b, i, m, s)}</span>)}
              </button>
              {i === sel && buka2 && <div className="kl-tumbuh" style={{ top: rh }}><div ref={isi}>{tumbuh}</div></div>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
/** Perubahan jarak ke mobil di depan. Pemimpin ada di kanan, jadi mendekat berarti ke kanan. Tebal dan arahnya membedakan, bukan warna. */
export function Tren({ t }: { t: number | null }) {
  if (t === null || Math.abs(t) < 0.05) return <span className="redup">{t === null ? '' : 'tetap'}</span>;
  return <span className="tren" data-dekat={t < 0 || undefined}><svg width="9" height="9" viewBox="0 0 9 9" aria-hidden><path d={t < 0 ? 'M9 4.5 4 0V3H0V6H4V9Z' : 'M0 4.5 5 0V3H9V6H5V9Z'} fill="currentColor" /></svg><span className="sr">{t < 0 ? 'mendekat' : 'menjauh'}</span>{Math.abs(t).toFixed(2)}</span>;
}

type Sprite = Awaited<ReturnType<typeof pembuatSprite>>;
interface Susun { m: Model; tinggi: number; buka: number; pilih: string; sel: number }
/** Jalur untuk angka sumbu, di atas baris pertama. Sama dengan --sumbu di CSS. */
const SUMBU = 20;

function lukisTerus(el: HTMLCanvasElement, s: Siaran, susun: { current: Susun }, t: Tema, sprite: Sprite, hp: boolean): () => void {
  const c = el.getContext('2d')!, halus = new Map<string, { x: number; y: number }>(), pandang = { g0: 0, lebar: 0, jauh: 0, jenis: '' }; let id = 0, waktu = 0;
  const gulir = hp ? el.closest('.gulir') : null, kepala = el.closest('.klasemen')?.querySelector<HTMLElement>('.kl-kepala');
  const gambar = (kini: number) => {
    id = requestAnimationFrame(gambar);
    const dt = Math.min(0.1, (kini - waktu) / 1000 || 0.016); waktu = kini;
    const L = el.clientWidth, T = el.clientHeight, r = Math.min(2, devicePixelRatio), q = susun.current, m = q.m; if (!L || !T) return; // juga saat jalan diganti strategi ban
    if (el.width !== Math.round(L * r) || el.height !== Math.round(T * r)) { el.width = Math.round(L * r); el.height = Math.round(T * r); }
    const pj = Math.min(hp ? 34 : 50, q.tinggi * 1.7, L * (hp ? 0.24 : 0.13)), lb = (pj * SPRITE.t) / SPRITE.l, kanan = 9, race = m.jenis === 'race', milik = m.x.get(q.pilih);
    const zona = m.jauh.size && L > 220 ? Math.min(L * 0.28, pj + 14 + m.jauh.size * 9) : 0, muat = Math.max(12, L - kanan - zona - pj - 4); // panel yang sangat sempit tidak boleh membuat skalanya nol atau terbalik
    // Di HP, bila satu detik lebih sempit dari dua piksel setengah, hanya sekitar mobil terpilih yang dibentangkan; sisanya menempel di tepi.
    const sempit = race && hp && muat / m.maks < 2.5, tuju = sempit ? { g0: Math.max(0, (milik ?? 0) - 9), lebar: 26 } : { g0: 0, lebar: m.maks * 1.02 }, f = pandang.jenis !== m.jenis ? 1 : 1 - Math.exp(-dt * 4);
    pandang.jenis = m.jenis; pandang.g0 += (tuju.g0 - pandang.g0) * f; pandang.lebar += (tuju.lebar - pandang.lebar) * f; pandang.jauh += (zona - pandang.jauh) * f;
    const sk = muat / pandang.lebar, X = (g: number) => L - kanan - (g - pandang.g0) * sk, kiriMain = pandang.jauh + pj + 2, Y = (i: number) => SUMBU + i * q.tinggi + (q.sel >= 0 && i > q.sel ? q.buka : 0) + q.tinggi / 2;
    // Saat daftar digulir, angka sumbu tetap di atas.
    const g0 = gulir ? Math.max(0, gulir.getBoundingClientRect().top + (kepala?.offsetHeight ?? 0) - el.getBoundingClientRect().top) : 0;
    c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = t.aspal; c.fillRect(0, 0, L, T);
    if (q.sel >= 0) { c.fillStyle = 'rgba(255,255,255,0.13)'; c.fillRect(0, Y(q.sel) - q.tinggi / 2, L, q.tinggi); }
    // Garis detik dicat di aspal; angkanya di jalur sumbu supaya tidak tertutup mobil.
    const langkah = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 30, 60].find((x) => x * sk >= (hp ? 26 : 34)) ?? 60; c.font = `600 ${hp ? 14 : 13}px 'Titillium Web'`; c.textBaseline = 'middle';
    for (let g = Math.ceil(pandang.g0 / langkah) * langkah; X(g) > kiriMain - pj; g += langkah) {
      const x = X(g), nol = g < 1e-6; c.fillStyle = nol ? t.cat : 'rgba(242,244,246,0.2)'; c.fillRect(nol ? x + 1 : x, nol ? 0 : SUMBU, nol ? 3 : 1, T);
    }
    if (pandang.jauh > 8) { c.fillStyle = 'rgba(242,244,246,0.09)'; c.fillRect(0, 0, pandang.jauh, T); }
    if (m.garis) { const x = X(m.garis.x); c.strokeStyle = t.cat; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(x, SUMBU); c.lineTo(x, T); c.stroke(); c.setLineDash([]); }
    if (m.lolos && m.lolos < m.baris.length) {
      const y = Y(m.lolos - 1) + q.tinggi / 2 + (q.sel === m.lolos - 1 ? q.buka : 0); c.fillStyle = t.cat; c.fillRect(0, y - 1.5, L, 3);
      if (m.garis) { const w = c.measureText(m.garis.teks).width; c.fillRect(4, y - 9, w + 10, 18); c.fillStyle = t.aspal; c.textAlign = 'left'; c.fillText(m.garis.teks, 9, y + 0.5); }
    }
    const jauhX = [...m.jauh].map((n) => m.x.get(n)!), j0 = Math.min(...jauhX), j1 = Math.max(...jauhX), di = new Map<string, { x: number; y: number; tepi: boolean }>();
    // `x` adalah hidung mobil: titik yang dibaca mata di sumbu.
    m.baris.forEach((b, i) => {
      const g = m.x.get(b.nomor); if (g === undefined) { halus.delete(b.nomor); return; }
      const asli = zona && m.jauh.has(b.nomor) ? pandang.jauh - 6 - (j1 > j0 ? ((g - j0) / (j1 - j0)) * (pandang.jauh - pj - 12) : 0) : X(g), x = Math.min(L - 3, Math.max(zona && !m.jauh.has(b.nomor) ? kiriMain : pj + 2, asli));
      const h = halus.get(b.nomor) ?? { x, y: Y(i) }; h.x += (x - h.x) * (1 - Math.exp(-dt * 5)); h.y += (Y(i) - h.y) * (1 - Math.exp(-dt * 9)); halus.set(b.nomor, h); di.set(b.nomor, { ...h, tepi: Math.abs(asli - x) > 3 });
    });
    c.strokeStyle = t.cat; c.lineCap = 'round'; c.lineWidth = 3;
    m.baris.forEach((b, i) => { const p = i ? di.get(m.baris[i - 1]!.nomor) : undefined, k = di.get(b.nomor); if (!p || !k || !m.ikat.has(b.nomor) || (p.tepi && k.tepi)) return; const x = Math.max(3, Math.min(p.x, k.x) - pj - 5); c.beginPath(); c.moveTo(x, p.y); c.lineTo(x, k.y); c.stroke(); });
    c.lineCap = 'butt';
    for (const b of m.baris) {
      const h = di.get(b.nomor); if (!h) continue; const w = warnaTim(b.warna, t.aspal, 1.8), d = m.ekor.get(b.nomor), p = b.nomor === q.pilih;
      if (d !== undefined && !h.tepi && !m.jauh.has(b.nomor) && Math.abs(d * sk) > 1) { c.strokeStyle = w; c.globalAlpha = p ? 0.95 : 0.6; c.lineWidth = p ? 5 : 3; const a = d > 0 ? h.x - pj : h.x; c.beginPath(); c.moveTo(a, h.y); c.lineTo(Math.max(pandang.jauh, Math.min(L, a - d * sk)), h.y); c.stroke(); c.globalAlpha = 1; }
      for (const k of m.tanda.get(b.nomor) ?? []) { const x = X(k.x); if (Math.abs(x - h.x) < 6 || x < 8) continue; const o = KOMPON[k.ban]; c.fillStyle = '#1b1d20'; c.beginPath(); c.arc(x, h.y, 8, 0, 7); c.fill(); c.strokeStyle = o?.warna ?? '#8b9194'; c.lineWidth = 2; c.beginPath(); c.arc(x, h.y, 6.6, 0, 7); c.stroke(); c.fillStyle = '#f4f5f5'; c.font = "700 9px 'Titillium Web'"; c.textAlign = 'center'; c.fillText(o?.huruf ?? '?', x, h.y + 0.5); }
      c.globalAlpha = h.tepi ? 0.4 : b.status === 'pit' && race ? 0.5 : 1; c.drawImage(sprite(w, KOMPON[b.ban ?? '']?.warna ?? '#8b9194'), h.x - pj, h.y - lb / 2, pj, lb); c.globalAlpha = 1;
    }
    c.font = `600 ${hp ? 14 : 13}px 'Titillium Web'`;
    for (const k of m.hantu) {
      const i = Math.floor(k.baris), y = (Y(i) + Y(Math.min(m.baris.length - 1, Math.ceil(k.baris)))) / 2, x = Math.max(pandang.jauh + pj + 2, Math.min(L - 3, X(k.x))), p = m.baris.find((b) => b.nomor === k.mobil)!;
      c.strokeStyle = t.cat; c.lineWidth = 1.5; c.globalAlpha = 0.45; c.drawImage(sprite(warnaTim(p.warna, t.aspal, 1.8), KOMPON[p.ban ?? '']?.warna ?? '#8b9194'), x - pj, y - lb / 2, pj, lb); c.globalAlpha = 1; c.setLineDash([4, 4]);
      if (k.arah && q.sel >= 0) { c.beginPath(); c.moveTo(x - pj / 2, Y(q.sel) + (y > Y(q.sel) ? 1 : -1) * q.tinggi * 0.4); c.lineTo(x - pj / 2, y - (y > Y(q.sel) ? 1 : -1) * lb / 2); c.stroke(); }
      c.strokeRect(x - pj - 2, y - lb / 2 - 2, pj + 4, lb + 4); c.setLineDash([]);
      if (k.teks) { const w = c.measureText(k.teks).width, tx = x - pj - w - 12 > pandang.jauh ? x - pj - w - 10 : Math.min(L - w - 5, x + 9); c.fillStyle = t.aspal; c.fillRect(tx - 4, y - 9, w + 8, 18); c.fillStyle = t.cat; c.textAlign = 'left'; c.fillText(k.teks, tx, y + 0.5); }
    }
    if (g0) { c.fillStyle = t.aspal; c.fillRect(0, g0, L, SUMBU); }
    c.fillStyle = t.catRedup; c.textAlign = 'center';
    for (let g = Math.ceil(Math.max(pandang.g0, 1e-3) / langkah) * langkah; X(g) > kiriMain - pj; g += langkah) { const x = X(g), teks = String(Number(g.toFixed(1))), w = c.measureText(teks).width / 2; if (x + w < L && x - w > pandang.jauh) c.fillText(teks, x, g0 + SUMBU / 2 + 1); }
    if (pandang.jauh > 44) { c.textAlign = 'left'; c.fillText('+1 lap', 5, g0 + SUMBU / 2 + 1); }
  };
  id = requestAnimationFrame(gambar); return () => cancelAnimationFrame(id);
}
