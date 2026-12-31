/** Mobil dilihat dari atas, dipotret sekali dari model 3D untuk tiap warna dan kompon. Hidung ke kanan. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let siap: Promise<(cat: string, pita: string) => HTMLCanvasElement> | null = null;
export const SPRITE = { l: 280, t: 104 };

export function pembuatSprite() {
  return (siap ??= (async () => {
    const { scene: mobil } = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}mobil/mobil-jauh.glb`);
    const g = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    g.setSize(SPRITE.l, SPRITE.t, false); g.toneMapping = THREE.NoToneMapping;
    const s = new THREE.Scene(), k = new THREE.OrthographicCamera(-2.95, 2.95, 1.1, -1.1, 0.1, 20), cat = new THREE.MeshStandardMaterial({ roughness: 0.5 }), pita = new THREE.MeshBasicMaterial();
    k.position.set(0.15, 8, 0); k.up.set(0, 0, -1); k.lookAt(0.15, 0, 0);
    s.add(new THREE.HemisphereLight('#ffffff', '#8a8f94', 2.6)); const m = new THREE.DirectionalLight('#ffffff', 2); m.position.set(2, 5, -4); s.add(m);
    mobil.traverse((o) => { if (o instanceof THREE.Mesh) { const n = (o.material as THREE.Material).name; if (n === 'Cat') o.material = cat; else if (n === 'Pita') o.material = pita; else if (/Karbon|CatGelap/.test(n)) o.material = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.7 }); } });
    s.add(mobil);
    const simpan = new Map<string, HTMLCanvasElement>();
    return (c: string, p: string) => {
      const kunci = c + p; let h = simpan.get(kunci);
      if (!h) {
        cat.color.set(c); pita.color.set(p); g.render(s, k);
        h = document.createElement('canvas'); h.width = SPRITE.l; h.height = SPRITE.t; h.getContext('2d')!.drawImage(g.domElement, 0, 0); simpan.set(kunci, h);
      }
      return h;
    };
  })());
}
