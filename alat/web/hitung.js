// Menghitung kunjungan halaman versi web dengan Vercel Web Analytics: tanpa cookie, tanpa kejadian khusus, dan tanpa isi sesudah tanda tanya di alamatnya.
// Berkas ini hanya ditulis ke halaman web oleh alat/web/halaman.ts, jadi tidak pernah ada di aplikasi Windows.
// /?jangan-hitung=1 mengecualikan browser ini, /?jangan-hitung=0 membatalkannya.
(() => {
  const KUNCI = 'jangan-hitung', asal = document.currentScript.dataset, kueri = new URLSearchParams(location.search), minta = kueri.get(KUNCI);
  const baca = () => { try { return localStorage.getItem(KUNCI) === '1'; } catch { return false; } };
  let keluar = baca();
  if (minta === '1' || minta === '0') {
    keluar = minta === '1';
    try { if (keluar) localStorage.setItem(KUNCI, '1'); else localStorage.removeItem(KUNCI); } catch { /* penyimpanan dimatikan */ }
    kabari(baca() !== keluar ? 'Browser ini menolak menyimpan pilihanmu' : keluar ? 'Browser ini tidak ikut dihitung' : 'Browser ini ikut dihitung lagi');
    // Dibuang dari alamatnya, supaya tautan yang disalin dari sini tidak ikut mengecualikan orang lain.
    kueri.delete(KUNCI); const sisa = kueri.toString(); history.replaceState(history.state, '', location.pathname + (sisa ? `?${sisa}` : '') + location.hash);
  }
  if (keluar) return;
  window.va = window.va || function (...x) { (window.vaq = window.vaq || []).push(x); };
  // Dibaca ulang tiap kali, supaya tab lain yang masih terbuka ikut berhenti begitu browser ini dikecualikan.
  window.va('beforeSend', (e) => { if (baca()) return null; const u = new URL(e.url); return { ...e, url: u.origin + u.pathname }; });
  const muat = () => { const s = document.createElement('script'), { skrip, ...lain } = asal; s.src = skrip; Object.assign(s.dataset, lain); document.head.append(s); };
  // Menyusul sesudah halamannya selesai dan perambannya lega. Bila tidak ada atau diblokir, tidak ada yang berubah di halaman.
  const lega = () => ('requestIdleCallback' in window ? requestIdleCallback(muat, { timeout: 2500 }) : muat());
  // Di perangkat yang sibuk, halaman bisa selesai dimuat sebelum sempat digambar. Karena itu isi pertamanya ikut ditunggu.
  const tampil = (f) => { if (!window.PerformanceObserver?.supportedEntryTypes?.includes('paint')) { f(); return; } const o = new PerformanceObserver((l) => { if (l.getEntriesByName('first-contentful-paint').length) { o.disconnect(); f(); } }); o.observe({ type: 'paint', buffered: true }); };
  const nanti = () => setTimeout(() => tampil(lega), 600);
  if (document.readyState === 'complete') nanti(); else addEventListener('load', nanti, { once: true });

  function kabari(teks) {
    const p = document.createElement('p'); p.setAttribute('role', 'status'); p.textContent = teks;
    p.style.cssText = 'position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:20;margin:0;padding:10px 18px;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;background:var(--p-tinta);color:var(--p-kertas);box-shadow:var(--bayang);font-weight:700;text-align:center';
    document.body.append(p); setTimeout(() => p.remove(), 6000);
  }
})();
