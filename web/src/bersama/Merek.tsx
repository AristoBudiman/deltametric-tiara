/** Nama dan tanda aplikasi. Namanya hanya ditulis di aplikasi.json, dan tandanya dipasang langsung supaya mengikuti tema. */
import { nama, tebal, tipis } from '../../../aplikasi.json';
import besar from '../../../aset/merek/tanda-tema.svg?raw';
import kecil from '../../../aset/merek/tanda-tema-kecil.svg?raw';

export const NAMA = nama;
/** Tautan dukungan sukarela. Kosong bila belum diisi, atau bila dibangun dengan SEKTOR_TANPA_DUKUNGAN=1. */
export const DUKUNG = import.meta.env.VITE_DUKUNG as string;
const Cangkir = () => <svg viewBox="0 0 30 34" width="22" height="25" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 15h19v9a7 7 0 0 1-7 7h-5a7 7 0 0 1-7-7zM22 18h2.5a4 4 0 0 1 0 8H22M9 3.5c-2 2.3 2 3.7 0 6M16 3.5c-2 2.3 2 3.7 0 6" /></svg>;
/** Tombol utama di Tentang, dan pintu kecil di kepala layar luar. Keduanya hilang bila tautannya kosong. */
export const TombolDukung = () => (DUKUNG ? <a className="tombol-dukung" href={DUKUNG} target="_blank" rel="noreferrer"><Cangkir />Traktir pembuatnya</a> : null);
export const PintuDukung = () => (DUKUNG ? <a className="pintu-dukung" href={DUKUNG} target="_blank" rel="noreferrer" title={`Dukung pembuat ${nama}`}><Cangkir /><span>Dukung</span></a> : null);
export function Tanda({ ukuran = 30 }: { ukuran?: number }) { return <span className="tanda" aria-hidden style={{ width: ukuran, height: ukuran }} dangerouslySetInnerHTML={{ __html: ukuran > 48 ? besar : kecil }} />; }
export function TandaNama({ ukuran = 30 }: { ukuran?: number }) { return <span className="tanda-nama"><Tanda ukuran={ukuran} /><span><b>{tebal}</b>{tipis}</span></span>; }
