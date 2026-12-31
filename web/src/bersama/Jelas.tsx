import { useId, useRef, type ReactNode } from 'react';
import { ISTILAH, type Istilah } from './istilah.ts';

/** Istilah yang bisa disentuh untuk penjelasannya. Garis titik-titik di bawahnya memberi tahu bahwa ada isinya. */
export function Jelas({ i, children }: { i: Istilah; children?: ReactNode }) {
  const id = useId(), k = useRef<HTMLButtonElement>(null), p = useRef<HTMLSpanElement>(null), [judul, isi] = ISTILAH[i];
  const buka = () => {
    const el = p.current!, a = k.current!.getBoundingClientRect(); el.togglePopover();
    const b = el.getBoundingClientRect(); // ditaruh sesudah terbuka supaya ukurannya diketahui
    el.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, a.left - 10))}px`; el.style.top = `${a.bottom + 8 + b.height > innerHeight ? Math.max(8, a.top - b.height - 8) : a.bottom + 8}px`;
  };
  return <><button ref={k} type="button" className="jelas" aria-describedby={id} onClick={(e) => { e.stopPropagation(); buka(); }}>{children ?? judul}</button><span ref={p} id={id} popover="auto" className="jelas-isi"><b>{judul}</b> <span>{isi}</span></span></>;
}
