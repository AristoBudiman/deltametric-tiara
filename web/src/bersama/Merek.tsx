/** Nama dan tanda aplikasi. Namanya hanya ditulis di aplikasi.json, dan tandanya dipasang langsung supaya mengikuti tema. */
import aplikasi from '../../../aplikasi.json';
import besar from '../../../aset/merek/tanda-tema.svg?raw';
import kecil from '../../../aset/merek/tanda-tema-kecil.svg?raw';

export const NAMA = aplikasi.nama;
export function Tanda({ ukuran = 30 }: { ukuran?: number }) { return <span className="tanda" aria-hidden style={{ width: ukuran, height: ukuran }} dangerouslySetInnerHTML={{ __html: ukuran > 48 ? besar : kecil }} />; }
export function TandaNama({ ukuran = 30 }: { ukuran?: number }) { return <span className="tanda-nama"><Tanda ukuran={ukuran} /><span><b>{aplikasi.tebal}</b>{aplikasi.tipis}</span></span>; }
