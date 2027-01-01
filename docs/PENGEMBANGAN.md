# Pengembangan

Butuh Windows 10 atau 11 dan [Node.js](https://nodejs.org/) 23.6 atau lebih baru.

## Menjalankan

```powershell
npm ci
npm run dev
```

Buka `http://localhost:5290/`. Yang tampil adalah balapan contoh. Tambahkan `?uji=quali-sao-paulo` (atau nama lain di `uji/bahan/`) untuk sesi lain, dan `&menit=40` untuk melompat.

Server sungguhan, seperti di aplikasi jadi:

```powershell
npm run build
npm run mulai -- --hp
```

## Menguji

```powershell
npm run periksa
```

Memeriksa tipe dan menjalankan semua uji. Sebagian uji memakai rekaman siaran F1 yang tidak disertakan di sini, dan dilewati bila berkasnya tidak ada. Uji layar ada di `alat/layar/`, uji aplikasi jadi di `alat/desktop/`.

## Membuat installer

```powershell
node desktop/bangun.ts
```

Hasilnya di `rilis/`. Tautan dukungan ada di `aplikasi.json` (`dukung`); kosongkan, atau bangun dengan `SEKTOR_TANPA_DUKUNGAN=1`, untuk menghilangkannya.

## Versi web

Halaman statis di Vercel, dan relay live di Cloudflare. Penonton tidak pernah memanggil OpenF1 atau F1 langsung.

```powershell
$env:SEKTOR_RELAY = "https://deltametric-relay.NAMA.workers.dev"; npm run web
```

Hasilnya di `dist/vercel/`: halaman, jadwal, klasemen, dan putar ulang tiga balapan terakhir. Tanpa `SEKTOR_RELAY`, webnya tanpa live. Setelan Vercel ada di `vercel.json`.

Di web tiap halaman punya alamat sendiri, sedangkan di laptop tetap memakai `#/`; perbedaannya hanya di `web/src/bersama/rute.ts`. Beranda, live, jadwal, klasemen, dan hasil balapan ditulis menjadi HTML berisi oleh `alat/web/halaman.ts`, memakai komponen yang sama dengan aplikasinya (`web/src/web/`). Alamat situs dan kode Google Search Console ada di `aplikasi.json` (`situs`, `kodeGoogle`).

```powershell
node alat/web/uji-halaman.ts
```

Perintah itu memeriksa hasil bangunnya: isi tanpa JavaScript, judul, sitemap, tautan, 404, dan apakah layarnya melompat saat aplikasinya mengambil alih.

Kunjungan halaman di versi web dihitung dengan [Vercel Web Analytics](https://vercel.com/docs/analytics), lewat `alat/web/hitung.js`: tanpa cookie, tanpa kejadian khusus, dan isi sesudah tanda tanya di alamatnya dibuang sebelum dikirim. Aplikasi Windows tidak memuatnya. Membuka `/?jangan-hitung=1` mengecualikan sebuah browser, dan `/?jangan-hitung=0` membatalkannya.

```powershell
node alat/web/uji-hitung.ts
```

Relay ada di `relay/`, satu Durable Object yang menyambung sekali ke F1 dan membagikannya ke semua penonton. `LIVE_AKTIF` di `relay/wrangler.jsonc` mati secara bawaan.

```powershell
npm --prefix relay ci
node relay/uji/uji-relay.ts
node relay/uji/ukur-web.ts
```

`uji-relay.ts` memakai F1 tiruan dan 200 penonton di laptop sendiri. `ukur-web.ts` mengukur halaman dengan profil HP dan jaringan 4G; bangun dulu dengan `SEKTOR_RELAY=http://127.0.0.1:8787`.

## Susunan folder

```
sumber  ->  Pesan  ->  Pemutar  ->  Sesi  ->  klasemen, hitungan  ->  layar
```

Live, rekaman, dan putar ulang menghasilkan `Pesan` yang sama, jadi yang teruji di putar ulang berlaku juga untuk live.

| Folder | Isi |
|---|---|
| `inti/` | Penggabung data, keadaan sesi, klasemen, hitungan, dan penaksir posisi. Tanpa Node dan tanpa DOM |
| `server/` | Sambungan ke F1, unduhan, rekaman, dan pintu untuk HP |
| `web/` | Semua layar. Kerangka di `layar/`, panel di `panel/`, sirkuit 3D di `maket/` |
| `desktop/` | Aplikasi Windows dan perakit installer |
| `relay/` | Relay live untuk versi web, di Cloudflare |
| `aset/` | Bentuk sirkuit, model mobil, logo, dan tema |
| `alat/` | Skrip pengembangan: data sirkuit, model mobil, dan uji layar. Tidak ikut di aplikasi |
| `uji/bahan/` | Sesi contoh dari OpenF1 |

`node alat/data/sirkuit.ts` membangun ulang data sirkuit dari OpenF1.

Beberapa kunci internal masih bernama `sektor`, nama lama aplikasi ini. Jangan diganti: dari situlah Windows mengenali pembaruan dan setelan pemakai tetap terbaca.
