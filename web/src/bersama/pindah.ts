/**
 * Pindah layar yang menyambung: benda yang disentuh menjadi judul layar berikutnya. Tautan diberi `data-judul` pada bagian yang akan menjadi judul;
 * di peramban tanpa View Transitions, atau bila gerak dikurangi, layarnya langsung berganti.
 */
import { flushSync } from 'react-dom';
type Dok = Document & { startViewTransition?: (f: () => void | Promise<void>) => { finished: Promise<void> } };
let berjalan = false;
export function sambungkan(asal: Element | null, ganti: () => void): void {
  const d = document as Dok, judul = (asal?.matches('[data-judul]') ? asal : asal?.querySelector('[data-judul]')) as HTMLElement | null | undefined;
  if (!d.startViewTransition || berjalan || matchMedia('(prefers-reduced-motion: reduce)').matches) { ganti(); return; }
  berjalan = true; const lama = document.querySelector<HTMLElement>('main h1'); if (judul) { if (lama) lama.style.viewTransitionName = 'none'; judul.style.viewTransitionName = 'judul'; }
  const t = d.startViewTransition(() => { if (judul) judul.style.viewTransitionName = ''; if (lama) lama.style.viewTransitionName = ''; flushSync(ganti); }); void t.finished.catch(() => {}).finally(() => { berjalan = false; });
}
/** Pergantian tema memudar sekali untuk seluruh layar, termasuk kanvas dan maket. */
export function sambungkanTema(ganti: () => void): void {
  const e = document.documentElement; e.dataset.gantiTema = ''; sambungkan(null, ganti);
  const usai = () => { if (berjalan) requestAnimationFrame(usai); else delete e.dataset.gantiTema; }; usai();
}
/** Satu pendengar untuk semua tautan di dalam aplikasi. */
export function pasangPindah(): void {
  addEventListener('click', (e) => { if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; const a = (e.target as Element).closest?.('a[href^="#/"]') as HTMLAnchorElement | null; if (!a || a.getAttribute('href') === location.hash) return; e.preventDefault(); const ke = a.getAttribute('href')!; sambungkan(a, () => { history.pushState(null, '', ke); dispatchEvent(new HashChangeEvent('hashchange')); }); });
}
