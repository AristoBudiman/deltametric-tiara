/** Membaca berkas zip secukupnya untuk logo tim: tanpa pustaka, lewat pembongkar bawaan peramban. */
export async function bacaZip(b: ArrayBuffer): Promise<{ nama: string; isi: Blob }[]> {
  const v = new DataView(b); let e = b.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('Berkas ini bukan zip.');
  const n = v.getUint16(e + 10, true), hasil: { nama: string; isi: Blob }[] = []; let p = v.getUint32(e + 16, true);
  for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
    const cara = v.getUint16(p + 10, true), padat = v.getUint32(p + 20, true), asli = v.getUint32(p + 24, true), a = v.getUint16(p + 28, true), x = v.getUint16(p + 30, true), k = v.getUint16(p + 32, true), di = v.getUint32(p + 42, true), nama = new TextDecoder().decode(new Uint8Array(b, p + 46, a)); p += 46 + a + x + k;
    if (nama.endsWith('/') || asli > 4_000_000 || (cara !== 0 && cara !== 8)) continue;
    const mulai = di + 30 + v.getUint16(di + 26, true) + v.getUint16(di + 28, true), isi = new Blob([new Uint8Array(b, mulai, padat)]);
    hasil.push({ nama, isi: cara === 0 ? isi : await new Response(isi.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() });
  }
  return hasil;
}
