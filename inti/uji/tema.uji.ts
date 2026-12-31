import { describe, expect, it } from 'vitest';
import { beda, BENDERA, hitungTema, HITAM, kontras, PUTIH, SEKTOR, TEMA, type Tema } from '../tema.ts';
import { alasTim, KOMPON, tulisanDi, WARNA_TIM, warnaTim } from '../../web/src/bersama/warna.ts';

const SEMUA: [string, Tema][] = TEMA.flatMap((t) => [false, true].map((m): [string, Tema] => [`${t.kunci} ${m ? 'malam' : 'terang'}`, hitungTema(t.kunci, m)]));
describe('tema', () => {
  it('dua belas tema, yang tidak dikenal kembali ke bawaan', () => { expect(TEMA.length).toBe(12); expect(hitungTema('tidak-ada', false).kunci).toBe('delta'); });
  it('pelat hanya beda dari aksen bila putih dan hitam sama-sama belum terbaca', () => { expect(TEMA.filter((t) => hitungTema(t.kunci, false).pelat !== t.aksen).map((t) => t.kunci)).toEqual(['audi']); expect(beda(hitungTema('audi', false).pelat, '#f50537')).toBeLessThan(0.03); });
  it.each(SEMUA)('%s: semua tulisan paling sedikit 4,5', (_n, t) => {
    const p: [string, string, string][] = [['tinta', t.tinta, t.kertas], ['tinta disentuh', t.tinta, t.kertas2], ['tinta di latar', t.tinta, t.meja], ['redup', t.redup, t.kertas], ['redup disentuh', t.redup, t.kertas2], ['terpilih', t.diPelat, t.pelat], ['kepala', PUTIH, t.dasar], ['kepala redup', t.kepalaRedup, t.dasar], ['kepala disentuh', PUTIH, t.kepala2], ['jalan gap', t.cat, t.aspal], ['sumbu jalan gap', t.catRedup, t.aspal], ['label maket', t.diLabel, t.label], ['angka kontur', t.tinta3d, t.muka], ['angka kontur atas', t.tinta3d, t.muka2]];
    for (const [n, a, b] of p) expect([n, kontras(a, b) >= 4.5]).toEqual([n, true]);
  });
  it.each(SEMUA)('%s: bentuk terlihat di alasnya', (_n, t) => {
    expect(kontras(t.jalan, t.muka)).toBeGreaterThan(4.5); expect(kontras(t.jalan, t.muka2)).toBeGreaterThan(4.5); expect(kontras(t.tepi, t.muka)).toBeGreaterThan(2); expect(kontras(t.tepi, t.muka2)).toBeGreaterThan(2); expect(kontras(t.aksen, t.dasar)).toBeGreaterThan(3); expect(kontras(t.bahu, t.jalan)).toBeGreaterThan(4.5);
    // Kuning tidak bisa sekaligus kuning dan gelap di atas putih; tinggi batangnya yang membedakan.
    for (const [w, min] of [[SEKTOR.ungu, 3], [SEKTOR.hijau, 3], [SEKTOR.kuning, 2.2]] as const) expect(kontras(w, t.kertas)).toBeGreaterThan(min);
    for (const [k, w] of Object.entries(WARNA_TIM)) { expect([k, kontras(warnaTim(w, t.aspal, 1.8), t.aspal) >= 1.8]).toEqual([k, true]); expect([k, kontras(warnaTim(w, t.jalan), t.jalan) >= 2.2]).toEqual([k, true]); const a = alasTim(w, t.kertas, 1.35); expect([k, kontras(tulisanDi(a), a) >= 4.5]).toEqual([k, true]); }
  });
  it('sektor berbeda jelas satu sama lain dan dari limau, Aston Martin, dan Red Bull', () => {
    const { ungu, hijau, kuning } = SEKTOR; for (const [a, b] of [[ungu, hijau], [hijau, kuning], [ungu, kuning]] as const) expect(beda(a, b)).toBeGreaterThan(0.2);
    for (const k of ['delta', 'aston', 'redbull']) for (const w of [ungu, hijau, kuning]) expect([k, w, beda(w, TEMA.find((t) => t.kunci === k)!.aksen) > 0.12]).toEqual([k, w, true]);
    for (const w of [SEKTOR.alasUngu, SEKTOR.alasHijau]) expect(kontras(PUTIH, w)).toBeGreaterThan(4.5);
  });
  it('bendera dan ban tetap terbaca', () => { expect(kontras(HITAM, BENDERA.kuning)).toBeGreaterThan(4.5); expect(kontras(PUTIH, BENDERA.merah)).toBeGreaterThan(4.5); for (const k of Object.values(KOMPON)) expect(kontras(k.warna, '#1b1d20')).toBeGreaterThan(3); });
});
