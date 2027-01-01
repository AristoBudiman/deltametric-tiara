# Lisensi pihak ketiga

Semua yang bukan buatan sendiri dan ikut di aplikasi atau di repo ini.

Hak cipta kode DeltaMetric ada pada pembuatnya. Kodenya bisa dibaca, tetapi belum ada izin untuk menyalin, mengubah, atau menyebarkannya.

## Aset dan data

| Aset | Sumber | Lisensi | Perubahan |
|---|---|---|---|
| "F1 2026 concept (polygon model)" | [Qvist_designs](https://sketchfab.com/Qvist_Designs), [Sketchfab](https://sketchfab.com/3d-models/f1-2026-concept-polygon-model-ea3bde709b1e4dc9b0ec8557d106ed42) | [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) | Disederhanakan, bagian dalam dibuang, roda dibuat ulang, diwarnai menurut tim |
| `mobil-kecil.glb` | Diturunkan dari model yang sama dengan `alat/mobil/mobil-kecil.ts` | CC BY 4.0 | 2.009 segitiga, satu mesh, roda dibuat ulang |
| `aset/sirkuit/*.json` | GPS OpenF1; Portimão dan Istanbul dari `bacinger/f1-circuits` | CC BY-NC-SA 4.0; MIT (Tomislav Bacinger) | Median dari puluhan lap, arah utara dari peta |
| Ketinggian Portimão dan Istanbul | [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) | Bebas dipakai dan diubah dengan keterangan di bawah | Terendah dari lima titik melintang, dihaluskan 30 m |
| Logo dan ikon DeltaMetric, `tema.json` | Dibuat untuk DeltaMetric | Hak cipta pembuat DeltaMetric | - |
| Titillium Web | Paket Fontsource | SIL OFL 1.1 | - |
| `qrcode-generator` | Kazuhiko Arase | MIT | - |
| Prakiraan hujan | [Open-Meteo](https://open-meteo.com) | CC BY 4.0, layanan gratisnya untuk nonkomersial | - |
| Nada pemberitahuan | Dibuat sendiri di `web/src/data/bunyi.ts` | - | - |
| Data sesi lama, termasuk contoh di `uji/bahan/` | OpenF1 | CC BY-NC-SA 4.0 | Bentuk lintasan diturunkan dari GPS |
| Hasil musim di `uji/bahan/` | [Jolpica-F1](https://github.com/jolpica/jolpica-f1) | Menurut ketentuan Jolpica-F1 | Diringkas |

## Keterangan wajib Copernicus DEM

Disertakan karena `aset/sirkuit/147.json` dan `59.json` ikut dibagikan:

> Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
>
> The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.

## Kode yang dipelajari

| Proyek | Hak cipta | Dipakai di |
|---|---|---|
| `f1-live-tracker` | Copyright (c) 2026 Shiva-prasad9, MIT | Gagasan awal `inti/sumber/openf1-ke-pesan.ts` |
| `pitwall` | Copyright (c) 2026 Aryan Yadav, MIT | Urutan sambungan di `inti/pesan.ts` dan `inti/sumber/f1.ts` |

## Pustaka yang ikut di aplikasi

Daftar ini dari hasil bundel web dan desktop. Electron membawa lisensinya sendiri di folder pemasangan (`LICENSE.electron.txt` dan `LICENSES.chromium.html`).

| Paket | Lisensi | Hak cipta |
|---|---|---|
| `@babel/runtime` | MIT | Copyright (c) 2014-present Sebastian McKenzie and other contributors |
| `@react-three/drei` | MIT | Copyright (c) 2020 react-spring |
| `@react-three/fiber` | MIT | Paul Henschel |
| `d3-array` | ISC | Copyright 2010-2026 Mike Bostock |
| `d3-contour` | ISC | Copyright 2012-2026 Mike Bostock |
| `its-fine` | MIT | Copyright (c) 2022-2025 Poimandres |
| `qrcode-generator` | MIT | Kazuhiko Arase |
| `react` | MIT | Copyright (c) Meta Platforms, Inc. and affiliates. |
| `react-dom` | MIT | Copyright (c) Meta Platforms, Inc. and affiliates. |
| `react-use-measure` | MIT | Copyright (c) 2019-2025 Poimandres |
| `scheduler` | MIT | Copyright (c) Meta Platforms, Inc. and affiliates. |
| `suspend-react` | MIT | Copyright (c) 2021 Paul Henschel |
| `three` | MIT | Copyright © 2010-2026 three.js authors |
| `three-stdlib` | MIT | Copyright (c) 2021-2023 Poimandres |
| `use-sync-external-store` | MIT | Copyright (c) Meta Platforms, Inc. and affiliates. |
| `ws` | MIT | Copyright (c) 2011 Einar Otto Stangvik <einaros@gmail.com>; Copyright (c) 2013 Arnout Kazemier and contributors; Copyright (c) 2016 Luigi Pinca and contributors |
| `zustand` | MIT | Copyright (c) 2019 Paul Henschel |

## Teks MIT

Berlaku untuk semua yang ditandai MIT di atas, masing-masing dengan pemegang hak ciptanya.

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Teks ISC

Berlaku untuk `d3-array` dan `d3-contour`.

> Permission to use, copy, modify, and/or distribute this software for any purpose
> with or without fee is hereby granted, provided that the above copyright notice
> and this permission notice appear in all copies.
>
> THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
> REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
> FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
> INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
> OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
> TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
> THIS SOFTWARE.

## Titillium Web

> Copyright (c) 2009-2011 by Accademia di Belle Arti di Urbino and students of MA course of Visual design. Some rights reserved.
>
> This Font Software is licensed under the SIL Open Font License, Version 1.1.
> This license is copied below, and is also available with a FAQ at:
> http://scripts.sil.org/OFL
>
>
> -----------------------------------------------------------
> SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
> -----------------------------------------------------------
>
> PREAMBLE
> The goals of the Open Font License (OFL) are to stimulate worldwide
> development of collaborative font projects, to support the font creation
> efforts of academic and linguistic communities, and to provide a free and
> open framework in which fonts may be shared and improved in partnership
> with others.
>
> The OFL allows the licensed fonts to be used, studied, modified and
> redistributed freely as long as they are not sold by themselves. The
> fonts, including any derivative works, can be bundled, embedded, 
> redistributed and/or sold with any software provided that any reserved
> names are not used by derivative works. The fonts and derivatives,
> however, cannot be released under any other type of license. The
> requirement for fonts to remain under this license does not apply
> to any document created using the fonts or their derivatives.
>
> DEFINITIONS
> "Font Software" refers to the set of files released by the Copyright
> Holder(s) under this license and clearly marked as such. This may
> include source files, build scripts and documentation.
>
> "Reserved Font Name" refers to any names specified as such after the
> copyright statement(s).
>
> "Original Version" refers to the collection of Font Software components as
> distributed by the Copyright Holder(s).
>
> "Modified Version" refers to any derivative made by adding to, deleting,
> or substituting -- in part or in whole -- any of the components of the
> Original Version, by changing formats or by porting the Font Software to a
> new environment.
>
> "Author" refers to any designer, engineer, programmer, technical
> writer or other person who contributed to the Font Software.
>
> PERMISSION & CONDITIONS
> Permission is hereby granted, free of charge, to any person obtaining
> a copy of the Font Software, to use, study, copy, merge, embed, modify,
> redistribute, and sell modified and unmodified copies of the Font
> Software, subject to the following conditions:
>
> 1) Neither the Font Software nor any of its individual components,
> in Original or Modified Versions, may be sold by itself.
>
> 2) Original or Modified Versions of the Font Software may be bundled,
> redistributed and/or sold with any software, provided that each copy
> contains the above copyright notice and this license. These can be
> included either as stand-alone text files, human-readable headers or
> in the appropriate machine-readable metadata fields within text or
> binary files as long as those fields can be easily viewed by the user.
>
> 3) No Modified Version of the Font Software may use the Reserved Font
> Name(s) unless explicit written permission is granted by the corresponding
> Copyright Holder. This restriction only applies to the primary font name as
> presented to the users.
>
> 4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
> Software shall not be used to promote, endorse or advertise any
> Modified Version, except to acknowledge the contribution(s) of the
> Copyright Holder(s) and the Author(s) or with their explicit written
> permission.
>
> 5) The Font Software, modified or unmodified, in part or in whole,
> must be distributed entirely under this license, and must not be
> distributed under any other license. The requirement for fonts to
> remain under this license does not apply to any document created
> using the Font Software.
>
> TERMINATION
> This license becomes null and void if any of the above conditions are
> not met.
>
> DISCLAIMER
> THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
> EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
> MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
> OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
> COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
> INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
> DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
> FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
> OTHER DEALINGS IN THE FONT SOFTWARE.
