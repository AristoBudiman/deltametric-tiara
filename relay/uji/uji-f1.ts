/**
 * Apakah F1 menerima sambungan dari server Cloudflare? Jalankan sekali sesudah relay terbit; tidak perlu ada sesi yang berlangsung.
 * Pakai: node relay/uji/uji-f1.ts https://deltametric-relay.NAMA.workers.dev KUNCI_UJI
 */
const [alamat, kunci] = process.argv.slice(2); if (!alamat || !kunci) { console.log('Pakai: node relay/uji/uji-f1.ts <alamat relay> <KUNCI_UJI>'); process.exit(2); }
const r = await fetch(`${alamat.replace(/\/$/, '')}/uji-f1`, { headers: { 'X-Kunci': kunci }, signal: AbortSignal.timeout(60_000) });
if (r.status === 404) { console.log('Kunci tidak cocok, atau KUNCI_UJI belum dipasang dengan: npx wrangler secret put KUNCI_UJI'); process.exit(2); }
const x = await r.json() as { diterima: boolean; sebab?: string; gagalDi?: string; dari?: string; ms: number };
console.log(x.diterima ? `F1 menerima sambungan dari Cloudflare (${x.dari ?? '?'}), ${x.ms} ms. LIVE_AKTIF boleh dinyalakan.` : `F1 menolak di langkah ${x.gagalDi}: ${x.sebab}. Biarkan LIVE_AKTIF mati; klasemen dan putar ulang di web tetap jalan.`); process.exit(x.diterima ? 0 : 1);
