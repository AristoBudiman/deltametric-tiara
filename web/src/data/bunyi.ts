/** Nada pendek buatan sendiri, satu bentuk untuk tiap arti, jadi bisa dibedakan tanpa melihat layar. */
import type { Nada } from '../../../inti/pemberitahuan.ts';
/** Frekuensi, saat mulai, dan lama dalam detik. */
const LAGU: Record<Nada, [number, number, number][]> = { bahaya: [[392, 0, 0.16], [392, 0.22, 0.16], [294, 0.44, 0.34]], waspada: [[523, 0, 0.12], [523, 0.18, 0.2]], hijau: [[392, 0, 0.12], [587, 0.14, 0.26]], mulai: [[440, 0, 0.1], [554, 0.12, 0.1], [659, 0.24, 0.26]], favorit: [[659, 0, 0.09], [784, 0.1, 0.18]] };
let k: AudioContext | null = null;
/** Peramban baru mengizinkan suara sesudah layar pernah disentuh. */
export const bunyiTertahan = (): boolean => { k ??= new AudioContext(); return k.state !== 'running'; };
export function siapkanBunyi(): void { k ??= new AudioContext(); void k.resume(); }
export function bunyikan(n: Nada): void {
  k ??= new AudioContext(); if (k.state !== 'running') { void k.resume(); return; }
  const t0 = k.currentTime + 0.02; for (const [f, dari, lama] of LAGU[n]) { const o = k.createOscillator(), g = k.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + dari); g.gain.linearRampToValueAtTime(0.22, t0 + dari + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t0 + dari + lama); o.connect(g).connect(k.destination); o.start(t0 + dari); o.stop(t0 + dari + lama + 0.05); }
}
