/**
 * Susunan layar per sesi. Di PC berupa pohon ubin: tiap cabang membagi ruangnya menurut bobot, jadi tidak pernah ada lubang
 * atau panel yang bertumpuk, apa pun yang digeser penonton. Di HP berupa deretan tab.
 */
export const PANEL = {
  klasemen: 'Klasemen', lembar: 'Lembar waktu', maket: 'Lintasan', kartu: 'Pembalap', kabar: 'Race Control', musim: 'Klasemen musim', grafik: 'Grafik', jejak: 'Jejak gap', posisi: 'Posisi per lap', lap: 'Waktu lap',
  strategi: 'Strategi ban', putaran: 'Letak satu putaran', jalan: 'Jalan jarak', banding: 'Bandingkan', elevasi: 'Elevasi', telemetri: 'Telemetri', cuaca: 'Cuaca', radio: 'Team radio',
  sektor: 'Sektor dan kecepatan', pit: 'Pit stop', stint: 'Stint dan ban', riwayat: 'Semua lap', terbang: 'Lap yang berjalan', mobil: 'Mobil 3D',
} as const;
export type Panel = keyof typeof PANEL;
/** Panel yang hanya bermakna saat balapan atau sprint. */
export const KHUSUS_RACE: readonly Panel[] = ['jejak', 'posisi', 'strategi', 'jalan', 'putaran', 'musim', 'pit'];
/** Sebaliknya: hanya berarti saat waktu lap yang diperebutkan. */
export const BUKAN_RACE: readonly Panel[] = ['terbang'];

/** Beberapa panel di satu daun berarti tab. */
export interface Daun { p: Panel[] }
export interface Cabang { arah: 'mendatar' | 'tegak'; isi: { b: number; n: Simpul }[] }
export type Simpul = Daun | Cabang;
/** Tempat sebuah simpul: urutan anak dari akar. */
export type Jalan = readonly number[];
export type Sisi = 'kiri' | 'kanan' | 'atas' | 'bawah';
export type Kelompok = 'practice' | 'qualifying' | 'race' | 'sprint' | 'sprint-qualifying';

export const daunkah = (n: Simpul): n is Daun => 'p' in n;
const d = (...p: Panel[]): Daun => ({ p }), m = (...isi: [number, Simpul][]): Cabang => ({ arah: 'mendatar', isi: isi.map(([b, n]) => ({ b, n })) }), t = (...isi: [number, Simpul][]): Cabang => ({ arah: 'tegak', isi: isi.map(([b, n]) => ({ b, n })) });

export interface Jadi { kunci: string; nama: string; untuk: string; pc: Simpul; hp: Panel[] }
/** Susunan jadi. Yang pertama adalah bawaan. `besar`: monitor luas, cukup untuk tiga kolom di bawah. */
export function susunanJadi(k: Kelompok, besar: boolean): Jadi[] {
  const race = k === 'race' || k === 'sprint', bawah = besar ? m([1, d('kartu')], [1, d(race ? 'musim' : 'cuaca')], [1, d('kabar', 'radio')]) : m([1, d('kartu')], [1, race ? d('kabar', 'musim') : d('kabar', 'cuaca')]);
  return [
    { kunci: 'bawaan', nama: 'Seimbang', untuk: 'Jarak, lintasan, dan pembalap pilihan sekaligus', pc: m([46, d('klasemen')], [54, t([besar ? 40 : 38, d('maket')], [besar ? 24 : 25, k === 'qualifying' || k === 'sprint-qualifying' ? d('terbang', 'grafik') : d('grafik')], [besar ? 36 : 37, bawah])]), hp: race ? ['klasemen', 'kartu', 'musim', 'kabar'] : k === 'practice' ? ['klasemen', 'kartu', 'kabar', 'cuaca'] : ['klasemen', 'terbang', 'kartu', 'kabar'] },
    { kunci: 'tv', nama: 'Ringkas untuk menonton TV', untuk: 'Sedikit isi, terbaca dari jauh', pc: m([58, d('klasemen')], [42, t([70, d('maket')], [30, d('kabar')])]), hp: ['klasemen', 'kabar'] },
    { kunci: 'lengkap', nama: 'Lengkap', untuk: 'Lembar waktu dengan semua kolom', pc: t([besar ? 64 : 71, d('lembar')], [besar ? 36 : 29, m([30, d('maket')], [40, race ? d('grafik', 'strategi', 'putaran', 'pit', 'stint') : d('grafik', 'terbang', 'banding', 'sektor')], [30, d('kabar', 'kartu', ...(race ? ['musim' as const] : []), 'cuaca', 'radio')])]), hp: ['lembar', 'kartu', 'grafik', 'kabar', ...(race ? ['strategi' as const] : [])] },
    { kunci: 'lintasan', nama: 'Lintasan penuh', untuk: race ? 'Sirkuit sebesar mungkin, jarak di sampingnya' : 'Sirkuit sebesar mungkin, klasemen di sampingnya', pc: m([26, d(race ? 'jalan' : 'klasemen')], [74, race ? t([84, d('maket')], [16, d('putaran')]) : d('maket')]), hp: ['maket', 'klasemen'] },
  ];
}

export const daftarPanel = (n: Simpul): Panel[] => (daunkah(n) ? n.p : n.isi.flatMap((x) => daftarPanel(x.n)));
export function ambil(n: Simpul, j: Jalan): Simpul | null { let k: Simpul = n; for (const i of j) { const a: Simpul | undefined = daunkah(k) ? undefined : k.isi[i]?.n; if (!a) return null; k = a; } return k; }
function ubahDi(n: Simpul, j: Jalan, f: (n: Simpul) => Simpul | null): Simpul | null {
  if (!j.length) return f(n); if (daunkah(n)) return n;
  const [i, ...sisa] = j as [number, ...number[]]; return { ...n, isi: n.isi.flatMap((x, k) => { if (k !== i) return [x]; const a = ubahDi(x.n, sisa, f); return a ? [{ b: x.b, n: a }] : []; }) };
}
/** Cabang beranak satu dan cabang searah di dalam cabang dilebur, supaya pembatasnya selalu berarti. */
function rapikan(n: Simpul): Simpul | null {
  if (daunkah(n)) return n.p.length ? n : null;
  const isi = n.isi.flatMap((x) => { const a = rapikan(x.n); if (!a) return []; if (daunkah(a) || a.arah !== n.arah) return [{ b: x.b, n: a }]; const j = a.isi.reduce((s, y) => s + y.b, 0); return a.isi.map((y) => ({ b: (x.b * y.b) / j, n: y.n })); });
  return !isi.length ? null : isi.length === 1 ? isi[0]!.n : { arah: n.arah, isi };
}
/** Yang terakhir tidak bisa ditutup, jadi layar tidak pernah kosong. */
export function tutup(n: Simpul, j: Jalan, p?: Panel): Simpul { const a = ubahDi(n, j, (x) => (p && daunkah(x) && x.p.length > 1 ? d(...x.p.filter((y) => y !== p)) : null)); return (a && rapikan(a)) ?? n; }
export const ganti = (n: Simpul, j: Jalan, lama: Panel, baru: Panel): Simpul => ubahDi(n, j, (x) => (daunkah(x) ? d(...x.p.map((y) => (y === lama ? baru : y)).filter((y, i, a) => a.indexOf(y) === i)) : x))!;
export const tumpuk = (n: Simpul, j: Jalan, p: Panel): Simpul => ubahDi(n, j, (x) => (daunkah(x) && !x.p.includes(p) ? d(...x.p, p) : x))!;
export function belah(n: Simpul, j: Jalan, sisi: Sisi, p: Panel): Simpul {
  const arah = sisi === 'kiri' || sisi === 'kanan' ? 'mendatar' as const : 'tegak' as const, dulu = sisi === 'kiri' || sisi === 'atas';
  return rapikan(ubahDi(n, j, (x) => ({ arah, isi: dulu ? [{ b: 1, n: d(p) }, { b: 1, n: x }] : [{ b: 1, n: x }, { b: 1, n: d(p) }] }))!)!;
}
/** Pindahkan satu panel ke sisi panel lain, atau ke tengahnya sebagai tab. */
export function pindah(n: Simpul, dari: Jalan, p: Panel, ke: Jalan, sisi: Sisi | 'tengah'): Simpul {
  const a = ambil(n, dari), b = ambil(n, ke); if (!a || !b || !daunkah(a) || !daunkah(b)) return n;
  if (a === b && (a.p.length === 1 || sisi === 'tengah')) return n;
  // Yang lama dikosongkan dulu tanpa dirapikan, jadi letak tujuannya tidak bergeser.
  const lepas = ubahDi(n, dari, (x) => d(...(x as Daun).p.filter((y) => y !== p)))!;
  return sisi === 'tengah' ? rapikan(tumpuk(lepas, ke, p))! : belah(lepas, ke, sisi, p);
}
const BAGIAN_TERKECIL = 0.12;
/** Geser pembatas sesudah anak ke-`i` sebesar `f` bagian dari seluruh cabang. */
export function geser(n: Simpul, j: Jalan, i: number, f: number): Simpul {
  return ubahDi(n, j, (x) => { if (daunkah(x) || !x.isi[i + 1]) return x; const total = x.isi.reduce((s, y) => s + y.b, 0), a = x.isi[i]!.b / total, b = x.isi[i + 1]!.b / total, kecil = Math.min(BAGIAN_TERKECIL, (a + b) / 2 - 1e-6), g = Math.max(kecil - a, Math.min(b - kecil, f)); return { ...x, isi: x.isi.map((y, k) => ({ n: y.n, b: (k === i ? a + g : k === i + 1 ? b - g : y.b / total) * 100 })) }; })!;
}
/** Tambah di ruang yang paling luas, dibelah menurut sisi panjangnya. */
export function tambah(n: Simpul, p: Panel, lebar = 16, tinggi = 9): Simpul {
  let baik: { j: number[]; l: number; t: number } = { j: [], l: 0, t: 0 };
  const jelajah = (x: Simpul, j: number[], l: number, t: number) => { if (daunkah(x)) { if (l * t > baik.l * baik.t) baik = { j, l, t }; return; } const s = x.isi.reduce((a, y) => a + y.b, 0); x.isi.forEach((y, i) => jelajah(y.n, [...j, i], x.arah === 'mendatar' ? (l * y.b) / s : l, x.arah === 'tegak' ? (t * y.b) / s : t)); };
  jelajah(n, [], lebar, tinggi); return belah(n, baik.j, baik.l > baik.t * 1.2 ? 'kanan' : 'bawah', p);
}

export interface Kotak { x: number; y: number; l: number; t: number }
/** Letak tiap daun dan pembatas dalam bagian layar, 0 sampai 1. */
export function tata(n: Simpul): { daun: (Kotak & { j: number[]; p: Panel[] })[]; batas: (Kotak & { j: number[]; i: number; arah: Cabang['arah']; /** Panjang cabangnya, supaya geseran piksel bisa diubah menjadi bagian. */ skala: number })[] } {
  const h: ReturnType<typeof tata> = { daun: [], batas: [] };
  const f = (n: Simpul, j: number[], k: Kotak) => {
    if (daunkah(n)) { h.daun.push({ ...k, j, p: n.p }); return; } const s = n.isi.reduce((a, y) => a + y.b, 0), datar = n.arah === 'mendatar'; let di = datar ? k.x : k.y;
    n.isi.forEach((y, i) => { const u = (y.b / s) * (datar ? k.l : k.t); if (i) h.batas.push(datar ? { x: di, y: k.y, l: 0, t: k.t, j, i: i - 1, arah: n.arah, skala: k.l } : { x: k.x, y: di, l: k.l, t: 0, j, i: i - 1, arah: n.arah, skala: k.t }); f(y.n, [...j, i], datar ? { x: di, y: k.y, l: u, t: k.t } : { x: k.x, y: di, l: k.l, t: u }); di += u; });
  };
  f(n, [], { x: 0, y: 0, l: 1, t: 1 }); return h;
}

export interface BerkasSusunan { sektor: 'susunan'; versi: 1; nama: string; kelompok: Kelompok; pc?: Simpul; hp?: Panel[] }
const panelSah = (x: unknown): x is Panel => typeof x === 'string' && Object.hasOwn(PANEL, x);
/** Berkas dari luar tidak dipercaya: bentuknya dibangun ulang, dan yang tidak dikenal dibuang. */
export function bacaPohon(x: any, dalam = 0): Simpul | null {
  if (!x || typeof x !== 'object' || dalam > 8) return null;
  if (Array.isArray(x.p)) { const p = [...new Set((x.p as unknown[]).filter(panelSah))]; return p.length ? d(...p) : null; }
  if ((x.arah !== 'mendatar' && x.arah !== 'tegak') || !Array.isArray(x.isi)) return null;
  return rapikan({ arah: x.arah, isi: x.isi.slice(0, 12).flatMap((y: any) => { const n = bacaPohon(y?.n, dalam + 1), b = Number(y?.b); return n ? [{ b: b > 0 && b < 1e6 ? b : 1, n }] : []; }) });
}
export function bacaBerkas(teks: string): BerkasSusunan | null {
  let x: any; try { x = JSON.parse(teks); } catch { return null; } if (x?.sektor !== 'susunan' || !['practice', 'qualifying', 'race', 'sprint', 'sprint-qualifying'].includes(x.kelompok)) return null;
  const pc = bacaPohon(x.pc), hp = Array.isArray(x.hp) ? [...new Set((x.hp as unknown[]).filter(panelSah))] : []; if (!pc && !hp.length) return null;
  return { sektor: 'susunan', versi: 1, nama: String(x.nama ?? '').trim().slice(0, 40) || 'Tanpa nama', kelompok: x.kelompok, ...(pc ? { pc } : {}), ...(hp.length ? { hp } : {}) };
}
