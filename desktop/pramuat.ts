/** Jembatan sempit antara halaman dan aplikasi. Dijalankan sebelum halaman, jadi pengaturannya sudah ada saat layar pertama digambar. */
import { contextBridge, ipcRenderer } from 'electron';

const ada = ipcRenderer.sendSync('setelan:baca') as Record<string, string>;
if (Object.keys(ada).length) { for (const k of Object.keys(localStorage)) if (!(k in ada)) localStorage.removeItem(k); for (const [k, v] of Object.entries(ada)) localStorage.setItem(k, v); }
let lalu = JSON.stringify(localStorage);
const simpan = () => { const x = JSON.stringify(localStorage); if (x !== lalu) { lalu = x; ipcRenderer.send('setelan:tulis', JSON.parse(x)); } };
setInterval(simpan, 1000); addEventListener('pagehide', simpan);
contextBridge.exposeInMainWorld('sektorApp', { atas: (x?: boolean) => ipcRenderer.invoke('jendela:atas', x), versi: () => ipcRenderer.invoke('versi') });
