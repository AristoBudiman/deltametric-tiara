import { tim } from '../../../inti/tim.ts';
import { useLogo } from '../data/logo.ts';
import { useTema } from './tema.ts';
import { alasTim, tulisanDi } from './warna.ts';

/** Logo tim bila pemakai memasangnya; selain itu pelat berwarna tim dengan singkatannya. Tinggi paling kecil 20 piksel. */
export function TandaTim({ nama, warna, tinggi = 20 }: { nama: string; warna: string | null; tinggi?: number }) {
  const t = tim(nama), logo = useLogo(t.kunci), tema = useTema(), l = Math.round(tinggi * 1.7);
  if (logo) return <img src={logo} alt={t.nama} title={t.nama} style={{ width: l, height: tinggi, objectFit: 'contain', flex: 'none', display: 'block' }} />;
  const w = alasTim(warna, tema.kertas, 1.35);
  return (
    <svg width={l} height={tinggi} viewBox="0 0 34 20" role="img" aria-label={t.nama} style={{ flex: 'none', display: 'block' }}>
      <path d="M0 0H34V13L27 20H0Z" fill={w} /><text x="15.6" y="14.6" textAnchor="middle" fontSize="13.5" fontWeight="700" fill={tulisanDi(w)}>{t.singkat}</text>
    </svg>
  );
}
