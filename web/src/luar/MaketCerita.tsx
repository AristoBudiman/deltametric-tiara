/** Maket di halaman balapan yang sudah selesai. Dipisah supaya ceritanya bisa dibaca sebelum 3D dimuat. */
import { useMemo } from 'react';
import type { Lintasan } from '../../../inti/lintasan.ts';
import { ruang } from '../maket/bentuk3d.ts';
import type { Pandangan, Tepi } from '../maket/Kamera.tsx';
import { Maket } from '../maket/Maket.tsx';

export function MaketCerita({ l, tepi, pandangan, ubah }: { l: Lintasan; tepi: Tepi; pandangan: Pandangan; ubah: (p: Pandangan) => void }) {
  const r = useMemo(() => ruang(l), [l]); return <Maket r={r} tepi={tepi} pandangan={pandangan} ubahPandangan={ubah} su="hijau" />;
}
