import { KOMPON } from './warna.ts';

/** Penampang ban: cincin berwarna kompon dengan hurufnya, jadi tidak hanya dibedakan warna. */
export function Ban({ kompon, ukuran = 20, latar = '#1b1d20', teks = '#f4f5f5' }: { kompon: string | null; ukuran?: number; latar?: string; teks?: string }) {
  const k = kompon ? KOMPON[kompon] : undefined;
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 20 20" role="img" aria-label={k?.nama ?? 'Ban belum diketahui'} style={{ flex: 'none', display: 'inline-block', verticalAlign: 'middle' }}>
      <circle cx="10" cy="10" r="10" fill={latar} /><circle cx="10" cy="10" r="7.9" fill="none" stroke={k?.warna ?? '#9a9fa3'} strokeWidth="2.2" strokeDasharray={k ? undefined : '3 2'} />
      <text x="10" y="14.1" textAnchor="middle" fontSize="12" fontWeight="700" fill={teks}>{k?.huruf ?? '?'}</text>
    </svg>
  );
}
