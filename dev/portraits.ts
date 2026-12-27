import './ready';
import { askFace } from '../src/three/portrait'; import { COUNTRIES } from '../src/data/countries';
const q = new URLSearchParams(location.search), y = +(q.get('y') ?? 1896), n = 28; let k = 0; const sp = ['athletics', 'swimming', 'weightlifting', 'fencing', 'tennis', 'boxing', 'shooting'] as const;
for (let i = 0; i < n; i++) { const im = document.createElement('img'); im.width = 196; im.height = 196; im.style.cssText = 'background:#9fc3bd;border-radius:6px'; document.body.append(im); askFace({ seed: i * 7919 + 5, sex: y > 1924 && i % 2 ? 'W' : 'M', nat: COUNTRIES[(i * 5) % COUNTRIES.length].code, age: 19 + (i * 7) % 24, year: y, sport: sp[i % 7] }, (u) => { im.src = u; if (++k === n) setTimeout(() => ((window as any).done = true), 200); }); }
