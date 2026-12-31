/**
 * Menjaga layar HP tetap menyala. Wake Lock hanya ada di alamat aman; di alamat Wi-Fi biasa yang tersisa adalah memutar video tanpa suara
 * selebar layar, yang membuat sebagian peramban menahan layarnya. Tidak dijamin, dan layar pengaturannya mengatakan itu.
 */
let video: HTMLVideoElement | null = null, kunci: WakeLockSentinel | null = null, mau = false, jam = 0;
async function mulai(): Promise<void> {
  if (!mau || document.hidden) return;
  if ('wakeLock' in navigator && isSecureContext) { try { kunci ??= await navigator.wakeLock.request('screen'); kunci.addEventListener('release', () => { kunci = null; }); return; } catch { /* baterai lemah atau ditolak; coba cara kedua */ } }
  if (!video) {
    const k = document.createElement('canvas'), c = k.getContext('2d')!; k.width = 64; k.height = 128; let n = 0; const gambar = () => { c.fillStyle = n++ % 2 ? '#15171c' : '#16181d'; c.fillRect(0, 0, 64, 128); }; gambar(); jam = window.setInterval(gambar, 500);
    video = document.createElement('video'); Object.assign(video, { muted: true, playsInline: true, loop: true, srcObject: k.captureStream(4) }); video.setAttribute('aria-hidden', 'true'); video.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:fill;opacity:0.01;pointer-events:none;z-index:-1'; document.body.append(video);
  }
  await video.play().catch(() => { /* perlu sentuhan; dicoba lagi saat layar disentuh */ });
}
const lagi = () => void mulai();
export function jagaNyala(x: boolean): void {
  if (x === mau) return; mau = x;
  if (x) { document.addEventListener('visibilitychange', lagi); document.addEventListener('pointerdown', lagi); void mulai(); }
  else { document.removeEventListener('visibilitychange', lagi); document.removeEventListener('pointerdown', lagi); void kunci?.release(); kunci = null; clearInterval(jam); video?.remove(); video = null; }
}
