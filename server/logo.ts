/** Logo tim yang dipasang pemakai. Aplikasi tidak pernah mengunduh atau membawa logo sendiri. */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const NAMA_LOGO = ['mclaren', 'ferrari', 'mercedes', 'red-bull', 'racing-bulls', 'aston-martin', 'alpine', 'williams', 'haas', 'audi', 'cadillac'];
export const LOGO_MAKS = 2 * 1024 * 1024;
const SAH = new RegExp(`^(${NAMA_LOGO.join('|')})\\.(svg|png)$`);

const BUANG = 'script|foreignObject|iframe|object|embed|audio|video|animate\\w*|set';

/** Buang semua yang bisa menjalankan kode atau memanggil alamat luar dari SVG. Null bila bukan SVG. */
export function bersihkanSvg(teks: string): string | null {
  let s = teks.replace(/^\uFEFF/, '').replace(/<\?[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?[^>]*>/gi, '').trim();
  if (!/^<svg[\s>]/i.test(s) || !/<\/svg>$/i.test(s)) return null;
  // Yang tertutup sendiri dulu, lalu pasangan beserta isinya, lalu sisa tag yang tidak berpasangan. Tautan dibuka, isinya dipertahankan.
  s = s.replace(new RegExp(`<(?:${BUANG})\\b[^>]*/>`, 'gi'), '').replace(new RegExp(`<(${BUANG})\\b[\\s\\S]*?</\\1\\s*>`, 'gi'), '')
    .replace(new RegExp(`</?(?:${BUANG}|a)\\b[^>]*>`, 'gi'), '')
    .replace(/\s(?:on[\w:-]+)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Rujukan hanya boleh ke bagian lain di berkas yang sama, atau gambar yang tertanam.
    .replace(/\s(?:xlink:)?(?:href|src)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, (u, v: string) => (/^["']?(#|data:image\/(png|jpeg);)/i.test(v) ? u : ''))
    .replace(/@import[^;]*;?/gi, '').replace(/url\(\s*["']?(?!#)[^)]*\)/gi, 'none');
  return /<(?:script|foreignObject)|javascript:|\son\w+\s*=/i.test(s) ? null : s;
}

export class LogoTim {
  readonly #folder: string;
  constructor(folder: string) { this.#folder = folder; }
  async daftar(): Promise<Record<string, string>> {
    const f = (await readdir(this.#folder).catch(() => [])).filter((x) => SAH.test(x)).sort(); // svg sesudah png, jadi svg yang menang
    return Object.fromEntries(f.map((x) => [x.replace(/\.\w+$/, ''), `api/logo-tim/${x}`]));
  }
  async baca(nama: string): Promise<Buffer | string | null> {
    if (!SAH.test(nama)) return null;
    const b = await readFile(join(this.#folder, nama)).catch(() => null);
    return b && nama.endsWith('.svg') ? bersihkanSvg(b.toString('utf8')) : b;
  }
  /** Null bila terpasang, selain itu alasan penolakannya. */
  async pasang(nama: string, isi: Buffer): Promise<string | null> {
    if (!SAH.test(nama)) return `Nama berkas tidak dikenal. Yang dikenal: ${NAMA_LOGO.join(', ')}.`;
    if (nama.endsWith('.svg')) { const s = bersihkanSvg(isi.toString('utf8')); if (!s) return 'Berkas ini bukan SVG yang bisa dipakai.'; isi = Buffer.from(s); }
    else if (isi.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return 'Berkas ini bukan PNG.';
    await mkdir(this.#folder, { recursive: true }); await writeFile(join(this.#folder, nama), isi);
    return null;
  }
  async hapus(nama: string): Promise<void> { if (SAH.test(nama)) await rm(join(this.#folder, nama), { force: true }); }
}
