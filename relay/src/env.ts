import type { Pemancar } from './pemancar.ts';

export interface Env {
  PEMANCAR: DurableObjectNamespace<Pemancar>;
  LIVE_AKTIF: string; ASAL: string; MAKS_PENONTON: string;
  DEPLOY_HOOK?: string; KUNCI_UJI?: string;
  /** Hanya untuk uji lokal: alamat F1 tiruan. Tidak pernah diisi di wrangler.jsonc. */
  F1_TIRUAN?: string;
}
export const asalWeb = (e: Env): string[] => e.ASAL.split(',').map((x) => x.trim().replace(/\/$/, '')).filter(Boolean);
