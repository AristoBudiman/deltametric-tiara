import { useFavorit } from '../data/favorit.ts';
/** Kode pembalap. Favorit bergaris bawah tebal di semua daftar. */
export function Kode({ k }: { k: string }) { const { ada } = useFavorit(), f = ada.has(k); return <b data-favorit={f || undefined}>{k}{f && <span className="sr">, favorit</span>}</b>; }
