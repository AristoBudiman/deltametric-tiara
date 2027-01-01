import { pasangPindah } from './bersama/pindah.ts';
import { createRoot } from 'react-dom/client';
import './dasar.css';
import './layar.css';
import './luar.css';
import { Aplikasi } from './Aplikasi.tsx';
import { NAMA } from './bersama/Merek.tsx';
import { sesudahTampil, WEB } from './data/web.ts';

document.title = NAMA;
pasangPindah();
createRoot(document.getElementById('akar')!).render(<Aplikasi />);
// Membuat web bisa dipasang di HP. Yang disimpan hanya berkas aplikasinya; lihat alat/web/sw.js.
if (WEB && 'serviceWorker' in navigator) void sesudahTampil().then(() => navigator.serviceWorker.register('./sw.js')).catch(() => {});
