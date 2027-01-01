/** Pilihan penonton di layar ini saja: tersimpan di peramban, jadi PC dan tiap HP punya sendiri. */
import { useSyncExternalStore } from 'react';
const dengar = new Set<() => void>(), simpan = new Map<string, unknown>();
export function baca<T>(k: string, bawaan: T): T { if (!simpan.has(k)) { try { const x = localStorage.getItem(`setelan:${k}`); simpan.set(k, x === null ? bawaan : JSON.parse(x)); } catch { simpan.set(k, bawaan); } } return simpan.get(k) as T; }
export function tulis<T>(k: string, v: T): void { simpan.set(k, v); try { localStorage.setItem(`setelan:${k}`, JSON.stringify(v)); } catch { /* penyimpanan penuh atau dimatikan */ } for (const f of dengar) f(); }
export function useSetelan<T>(k: string, bawaan: T): [T, (v: T) => void] { return [useSyncExternalStore((f) => { dengar.add(f); return () => { dengar.delete(f); }; }, () => baca(k, bawaan), () => bawaan), (v) => tulis(k, v)]; }
