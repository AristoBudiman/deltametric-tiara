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
| `aset/` | Bentuk sirkuit, model mobil, logo, dan tema |
| `alat/` | Skrip pengembangan: data sirkuit, model mobil, dan uji layar. Tidak ikut di aplikasi |
| `uji/bahan/` | Sesi contoh dari OpenF1 |

`node alat/data/sirkuit.ts` membangun ulang data sirkuit dari OpenF1.

Beberapa kunci internal masih bernama `sektor`, nama lama aplikasi ini. Jangan diganti: dari situlah Windows mengenali pembaruan dan setelan pemakai tetap terbaca.
