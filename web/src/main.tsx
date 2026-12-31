import { pasangPindah } from './bersama/pindah.ts';
import { createRoot } from 'react-dom/client';
import './dasar.css';
import './layar.css';
import './luar.css';
import { Aplikasi } from './Aplikasi.tsx';
import { NAMA } from './bersama/Merek.tsx';

document.title = NAMA;
pasangPindah();
createRoot(document.getElementById('akar')!).render(<Aplikasi />);
