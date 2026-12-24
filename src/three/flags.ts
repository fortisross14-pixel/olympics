import * as THREE from 'three';
import { COUNTRIES } from '../data/countries';

const files = import.meta.glob('/node_modules/flag-icons/flags/4x3/{us,gb,fr,de,gr,it,hu,se,no,fi,dk,nl,be,ch,at,cz,pl,ru,ro,bg,es,tr,ca,mx,cu,br,ar,jm,au,nz,jp,cn,kr,in,ke,et,za,ng}.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url: Record<string, string> = {};
for (const [k, v] of Object.entries(files)) url[k.replace(/^.*\/(\w+)\.svg$/, '$1')] = v;
export const flagUrl = (code: string): string => url[COUNTRIES.find((c) => c.code === code)?.iso ?? ''] ?? '';
const cache = new Map<string, THREE.Texture>();
export function flagTexture(code: string): THREE.Texture {
  const old = cache.get(code); if (old) return old;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192; const x = cv.getContext('2d')!; x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 256, 192);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; cache.set(code, t);
  const im = new Image(); im.onload = () => { x.drawImage(im, 0, 0, 256, 192); t.needsUpdate = true; }; im.src = flagUrl(code); return t;
}
