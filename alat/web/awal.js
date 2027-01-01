// Dijalankan sebelum halaman digambar: tampilan siang atau malam pilihan penonton, susunan HP, dan hasil balapan yang ia minta disembunyikan.
// Aplikasinya sendiri menyusul, lalu mengambil alih halaman yang sama.
(() => {
  const e = document.documentElement, ambil = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  e.dataset.malam = ambil('malam') ?? String(matchMedia('(prefers-color-scheme: dark)').matches);
  if (ambil('setelan:tanpaSpoiler') === 'true') e.dataset.rahasia = '';
  if (!matchMedia('(max-width: 760px), (max-height: 500px), (max-width: 1100px) and (orientation: portrait)').matches) return;
  const o = new MutationObserver(() => { const m = document.querySelector('main.layar'); if (m) { m.classList.replace('pc', 'hp'); o.disconnect(); } });
  o.observe(e, { childList: true, subtree: true });
})();
