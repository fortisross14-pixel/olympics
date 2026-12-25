import * as THREE from 'three';
import { rng } from '../sim/rng';

/**
 * What things are made of. Small grey patterns, painted once, are laid over the plain colours by position,
 * so nothing needs its own pictures: brick, roof tiles, planks, paving, grass. Grey 160 changes nothing.
 */
export type Pat = 'none' | 'plaster' | 'brick' | 'tile' | 'plank' | 'stone' | 'pave' | 'cobble' | 'metal' | 'slate' | 'grass' | 'speck' | 'leaf';
export const PATS: Pat[] = ['none', 'plaster', 'brick', 'tile', 'plank', 'stone', 'pave', 'cobble', 'metal', 'slate', 'grass', 'speck', 'leaf'];
export const patNo = (p: Pat) => PATS.indexOf(p);
/** Metres covered by one repeat, and how strongly the pattern shows. */
const SIZE = [4, 6, 2.6, 3.2, 3, 4.4, 4.8, 3, 3.6, 3.2, 5, 2.4, 2.2], FORCE = [0, 0.32, 0.75, 1.05, 0.75, 0.6, 0.62, 0.8, 0.55, 0.95, 0.75, 0.5, 0.8];
const N = 256, grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
type Ctx = CanvasRenderingContext2D;

function draw(p: Pat, c: Ctx): void {
  const r = rng(31 + patNo(p) * 7); c.fillStyle = grey(160); c.fillRect(0, 0, N, N);
  // everything is drawn nine times so that the edges meet
  const wrap = (f: () => void) => { for (const x of [-N, 0, N]) for (const y of [-N, 0, N]) { c.save(); c.translate(x, y); f(); c.restore(); } };
  const spots = (n: number, s0: number, s1: number, a: number, lo = 90, hi = 220) => { for (let i = 0; i < n; i++) { const x = r() * N, y = r() * N, s = s0 + r() * (s1 - s0), v = lo + r() * (hi - lo), q = r() * 3; wrap(() => { c.fillStyle = grey(Math.round(v), a); c.beginPath(); c.ellipse(x, y, s, s * (0.5 + 0.4 * (q / 3)), q, 0, 7); c.fill(); }); } };
  const courses = (rows: number, cols: number, gap: number, joint: number, lo: number, hi: number, round = 2) => {
    c.fillStyle = grey(joint); c.fillRect(0, 0, N, N); const h = N / rows, w = N / cols;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const v = Math.round(lo + r() * (hi - lo)), px = x * w + (y % 2 ? w / 2 : 0); for (const o of [0, -N]) { c.fillStyle = grey(v); c.beginPath(); c.roundRect(px + o + gap / 2, y * h + gap / 2, w - gap, h - gap, round); c.fill(); c.fillStyle = grey(255, 0.13); c.fillRect(px + o + gap / 2 + 1, y * h + gap / 2, w - gap - 2, 1.5); } }
  };
  if (p === 'plaster') { spots(120, 14, 46, 0.07); spots(500, 0.8, 2.2, 0.12); }
  else if (p === 'brick') { courses(12, 5, 3, 208, 122, 182); spots(500, 0.7, 1.8, 0.14); }
  else if (p === 'tile' || p === 'slate') {
    const rows = p === 'tile' ? 8 : 9, cols = p === 'tile' ? 10 : 8, h = N / rows, w = N / cols; c.fillStyle = grey(70); c.fillRect(0, 0, N, N);
    // y runs up the slope: every course overlaps the one below, so its lower edge is bright and its top lies in shade
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const px = x * w + (y % 2 ? w / 2 : 0), v = Math.round(138 + r() * 46); for (const o of [0, -N]) { const g = c.createLinearGradient(0, y * h, 0, (y + 1) * h); g.addColorStop(0, grey(Math.round(v * 0.62))); g.addColorStop(0.32, grey(v)); g.addColorStop(1, grey(Math.min(255, Math.round(v * 1.16)))); c.fillStyle = g; c.beginPath(); if (p === 'tile') c.roundRect(px + o + 1, y * h - 4, w - 2, h + 2, [0, 0, w * 0.45, w * 0.45]); else c.rect(px + o + 1, y * h, w - 2, h - 2.5); c.fill(); } }
  } else if (p === 'plank') { const n = 8, h = N / n; for (let i = 0; i < n; i++) { const v = Math.round(138 + r() * 40); c.fillStyle = grey(v); c.fillRect(0, i * h, N, h); c.fillStyle = grey(70, 0.85); c.fillRect(0, i * h, N, 2.4); c.fillStyle = grey(255, 0.16); c.fillRect(0, i * h + 2.4, N, 1.6); const j = r() * N; c.fillStyle = grey(70, 0.6); c.fillRect(j, i * h, 2, h); for (let k = 0; k < 7; k++) { c.strokeStyle = grey(r() < 0.6 ? 100 : 210, 0.22); c.lineWidth = 1; const y = i * h + 5 + r() * (h - 8), x = r() * N; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40 + r() * 120, y + r() * 2 - 1); c.stroke(); } } }
  else if (p === 'stone') { courses(6, 4, 3, 104, 142, 178, 3); spots(700, 0.8, 2.4, 0.14); }
  else if (p === 'pave') { courses(6, 6, 3.2, 92, 146, 178, 3); spots(800, 0.7, 2, 0.13); }
  else if (p === 'cobble') { courses(11, 9, 4, 84, 132, 192, 9); spots(400, 0.7, 2, 0.14); }
  else if (p === 'metal') { for (let i = 0; i < 8; i++) { const x = (i * N) / 8; c.fillStyle = grey(88, 0.9); c.fillRect(x, 0, 3, N); c.fillStyle = grey(235, 0.8); c.fillRect(x + 3, 0, 3, N); } spots(60, 10, 40, 0.05); }
  else if (p === 'grass') { spots(90, 12, 34, 0.09); for (let i = 0; i < 2300; i++) { const x = r() * N, y = r() * N, l = 3 + r() * 8, a = r() * 7, v = r() < 0.5 ? 92 : 224; wrap(() => { c.strokeStyle = grey(v, 0.24); c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }); } }
  else if (p === 'leaf') { for (let i = 0; i < 620; i++) { const x = r() * N, y = r() * N, s = 5 + r() * 8, v = 96 + r() * 125, a = r() * 6; wrap(() => { c.fillStyle = grey(Math.round(v), 0.5); c.beginPath(); c.ellipse(x, y, s, s * 0.55, a, 0, 7); c.fill(); }); } }
  else if (p === 'speck') { spots(1800, 0.7, 2.2, 0.3); spots(40, 14, 40, 0.06); }
}
const canvas = (n: number) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
let stack: THREE.DataArrayTexture | null = null;
/** All patterns in one texture, a layer each. */
function patterns(): THREE.DataArrayTexture {
  if (stack) return stack; const data = new Uint8Array(N * N * PATS.length), cv = canvas(N), c = cv.getContext('2d', { willReadFrequently: true })!;
  PATS.forEach((p, i) => { draw(p, c); const d = c.getImageData(0, 0, N, N).data; for (let j = 0; j < N * N; j++) data[i * N * N + j] = d[j * 4]; });
  stack = new THREE.DataArrayTexture(data, N, N, PATS.length); stack.format = THREE.RedFormat; stack.wrapS = stack.wrapT = THREE.RepeatWrapping; stack.minFilter = THREE.LinearMipmapLinearFilter; stack.magFilter = THREE.LinearFilter; stack.generateMipmaps = true; stack.anisotropy = 2; stack.unpackAlignment = 1; stack.needsUpdate = true; return stack;
}
/** Soft clouds of grey, tileable, in three sizes (one per channel) and ripples in the fourth. */
let clouds: THREE.CanvasTexture | null = null;
function noise(): THREE.CanvasTexture {
  if (clouds) return clouds; const S = 256, cv = canvas(S), c = cv.getContext('2d')!, im = c.createImageData(S, S), ch = [8, 18, 40].map((n, k) => { const r = rng(90 + k), g = Array.from({ length: n * n }, () => r()); return (x: number, y: number) => { const fx = (x / S) * n, fy = (y / S) * n, i = Math.floor(fx), j = Math.floor(fy), s = (t: number) => t * t * (3 - 2 * t), u = s(fx - i), v = s(fy - j), q = (a: number, b: number) => g[(b % n) * n + (a % n)]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; });
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (y * S + x) * 4, a = ch[0](x, y), b = ch[1](x, y), d = ch[2](x, y); im.data[o] = 255 * (a * 0.6 + b * 0.27 + d * 0.13); im.data[o + 1] = 255 * (b * 0.6 + d * 0.4); im.data[o + 2] = 255 * (1 - Math.abs(b * 0.65 + a * 0.35 - 0.5) * 3.4 > 0 ? 1 - Math.abs(b * 0.65 + a * 0.35 - 0.5) * 3.4 : 0); im.data[o + 3] = 255; }
  c.putImageData(im, 0, 0); clouds = new THREE.CanvasTexture(cv); clouds.wrapS = clouds.wrapT = THREE.RepeatWrapping; clouds.generateMipmaps = true; clouds.anisotropy = 4; return clouds;
}
export const clock = { value: 0 };
/** Wind and water move on, even while the game waits. */
export const tick = (dt: number): void => { clock.value = (clock.value + dt) % 3600; };
type Shader = { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string };
const floats = (l: number[]) => l.map((v) => v.toFixed(3)).join(',');
const LAYER = `precision highp sampler2DArray;\nuniform sampler2DArray tPat;\nfloat patSize(int i){ float s[${PATS.length}] = float[](${floats(SIZE)}); return s[i]; }\nfloat patForce(int i){ float s[${PATS.length}] = float[](${floats(FORCE)}); return s[i]; }\nfloat pat(int i, vec2 uv){ return (texture(tPat, vec3(uv / patSize(i), float(i))).r / 0.627 - 1.0) * patForce(i); }\nfloat patG(int i, vec2 uv, vec2 dx, vec2 dy){ float z = patSize(i); return (textureGrad(tPat, vec3(uv / z, float(i)), dx / z, dy / z).r / 0.627 - 1.0) * patForce(i); }
vec3 rgb(float r, float g, float b){ return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }`;

/** Lay the pattern each vertex asks for over the colours of a material. */
export function withPattern<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (s: Shader) => {
    s.uniforms.tPat = { value: patterns() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float pat;\nflat varying float vPat;\nvarying vec3 vOwn;\nvarying vec3 vOwnN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPat = pat; vOwn = position; vOwnN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LAYER}\nflat varying float vPat;\nvarying vec3 vOwn;\nvarying vec3 vOwnN;`).replace('#include <color_fragment>', `#include <color_fragment>
      { int i = int(vPat + 0.5); vec3 n = normalize(vOwnN);
        if (i > 0) {
          vec2 q; if (abs(n.y) > 0.93) q = vOwn.xz; else { vec3 t = normalize(cross(vec3(0.0, 1.0, 0.0), n)), b = cross(n, t); q = vec2(dot(vOwn, t), -dot(vOwn, b)); }
          diffuseColor.rgb *= 1.0 + pat(i, q);
        }
        // walls are a little darker where they meet the ground
        diffuseColor.rgb *= mix(1.0, 0.8 + 0.2 * smoothstep(0.0, 1.1, vOwn.y), step(abs(n.y), 0.5));
      }`);
  };
  m.customProgramCacheKey = () => 'pattern-1'; return m;
}

// ---------- the ground ----------
/** red: gravel path, green: paved road, blue: shade beside walls */
export const land = { tMap: { value: null as THREE.Texture | null }, uSize: { value: new THREE.Vector2(1, 1) }, uTint: { value: new THREE.Color('#ffffff') }, uDry: { value: 0 } };
let soil: THREE.MeshLambertMaterial | null = null;
export function groundMat(): THREE.MeshLambertMaterial {
  if (soil) return soil; const m = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  m.onBeforeCompile = (s: Shader) => {
    Object.assign(s.uniforms, land, { tPat: { value: patterns() }, tNoise: { value: noise() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;\nvarying vec3 vOwnN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position; vOwnN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LAYER}\nvarying vec3 vOwn;\nvarying vec3 vOwnN;\nuniform sampler2D tNoise; uniform sampler2D tMap; uniform vec2 uSize; uniform vec3 uTint; uniform float uDry;`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 w = vOwn.xz; float big = texture2D(tNoise, w * 0.0068).r, mid = texture2D(tNoise, w * 0.031 + 0.37).r, small = texture2D(tNoise, w * 0.09).g;
        vec3 grass = mix(rgb(150.0, 200.0, 92.0), rgb(92.0, 160.0, 72.0), smoothstep(0.3, 0.7, big * 0.55 + mid * 0.45));
        grass = mix(grass, rgb(186.0, 204.0, 108.0), smoothstep(0.62, 0.8, mid) * 0.35);
        grass = mix(grass, rgb(196.0, 184.0, 124.0), uDry);
        vec3 c = grass * (1.0 + pat(10, w) * 1.25 + (small - 0.5) * 0.16);
        vec2 dx = dFdx(w), dy = dFdy(w);
        // sand down at the water
        float beach = smoothstep(-0.1, -0.42, vOwn.y + (mid - 0.5) * 0.35) * step(-14.0, vOwn.z) * step(vOwn.z, 1.0);
        if (beach > 0.0) { vec3 sand = mix(rgb(238.0, 220.0, 176.0), rgb(222.0, 198.0, 150.0), mid) * (1.0 + patG(11, w, dx, dy) * 0.6); c = mix(c, sand * mix(1.0, 0.72, smoothstep(-0.62, -0.86, vOwn.y)), beach); }
        vec2 uv = w / uSize; vec4 mp = texture2D(tMap, uv) * step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        // gravel, worn at the edges
        if (mp.r > 0.02) { float e = mp.r + (small - 0.5) * 0.26, sp = patG(11, w, dx, dy); c = mix(c, rgb(150.0, 140.0, 86.0) * (1.0 + sp), smoothstep(0.22, 0.44, e) * 0.8);
          c = mix(c, mix(rgb(236.0, 214.0, 164.0), rgb(218.0, 190.0, 138.0), mid) * (1.0 + sp + patG(7, w * 1.7, dx * 1.7, dy * 1.7) * 0.22), smoothstep(0.5, 0.74, e)); }
        // paving between kerbs
        if (mp.g > 0.02) { c = mix(c, rgb(206.0, 198.0, 180.0) * (1.0 + patG(5, w * 2.0, dx * 2.0, dy * 2.0) * 0.5), smoothstep(0.24, 0.3, mp.g)); c = mix(c, mix(rgb(172.0, 164.0, 152.0), rgb(150.0, 144.0, 136.0), mid) * (1.0 + patG(7, w, dx, dy) * 0.9), smoothstep(0.62, 0.68, mp.g)); }
        c *= 1.0 - mp.b * 0.42;
        diffuseColor.rgb = c * uTint;
      }`);
  };
  m.customProgramCacheKey = () => 'ground-1'; return (soil = m);
}

// ---------- the lake ----------
let sea: THREE.MeshLambertMaterial | null = null;
export const lake = { uSun: { value: new THREE.Vector3(-95, 130, 88).normalize() }, uFar: { value: -112 } };
/** Clear over the sand, deep blue further out, a line of foam where it meets the shore. */
export function lakeMat(): THREE.MeshLambertMaterial {
  if (sea) return sea; const m = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, depthWrite: false });
  m.onBeforeCompile = (s: Shader) => {
    Object.assign(s.uniforms, lake, { uTime: clock, tNoise: { value: noise() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform sampler2D tNoise; uniform float uTime; uniform vec3 uSun; uniform float uFar; float glint = 0.0;\nvec3 rgb(float r, float g, float b){ return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 w = vAt.xz; float wob = (texture2D(tNoise, w * 0.02).r - 0.5) * 3.0; float depth = min(-w.y - 2.9 + wob * 0.5, (w.y - uFar) * 1.0) / 7.0;
        float r1 = texture2D(tNoise, w * 0.03 + vec2(uTime * 0.006, uTime * 0.004)).g, r2 = texture2D(tNoise, w * 0.047 + vec2(-uTime * 0.005, uTime * 0.007)).g, swell = texture2D(tNoise, w * 0.006 + uTime * 0.0015).r;
        vec3 c = mix(rgb(166.0, 236.0, 222.0), rgb(84.0, 208.0, 212.0), smoothstep(0.0, 0.55, depth)); c = mix(c, rgb(44.0, 158.0, 200.0), smoothstep(0.5, 1.7, depth)); c = mix(c, rgb(38.0, 126.0, 184.0), smoothstep(1.7, 4.5, depth));
        c *= 0.88 + swell * 0.26 + (r1 + r2 - 1.0) * 0.22;
        float net = texture2D(tNoise, w * 0.07 + uTime * 0.008).b * texture2D(tNoise, w * 0.095 - uTime * 0.007).b; c += vec3(smoothstep(0.35, 0.8, net) * 0.16 * smoothstep(1.6, 0.1, depth));
        float a = mix(0.45, 0.97, smoothstep(0.0, 0.7, depth)), jag = (texture2D(tNoise, w * 0.11 + uTime * 0.003).g - 0.5) * 0.22;
        float foam = 1.0 - smoothstep(0.03, 0.12 + 0.05 * sin(uTime * 0.8 + w.x * 0.15), depth + jag); float roll = fract(uTime * 0.07 + swell * 1.6), at = mix(0.55, 0.06, roll);
        foam = max(foam, (1.0 - smoothstep(0.0, 0.07, abs(depth + jag - at))) * smoothstep(0.0, 0.25, roll) * smoothstep(1.0, 0.8, roll) * 0.6); foam *= step(depth, 0.9);
        c = mix(c, vec3(0.96), foam * 0.85); a = max(a, foam * 0.9);
        vec3 n = normalize(vec3((r1 - 0.5) * 0.8 + (r2 - 0.5) * 0.5, 1.0, (r2 - 0.5) * 0.8 - (r1 - 0.5) * 0.5)), v = normalize(cameraPosition - vAt); glint = pow(max(0.0, dot(reflect(-uSun, n), v)), 70.0) * 0.8;
        c = mix(c, rgb(196.0, 230.0, 244.0), pow(1.0 - max(0.0, v.y), 3.0) * 0.45); diffuseColor.rgb = c; diffuseColor.a = a * smoothstep(-0.06, 0.05, depth);
      }`).replace('#include <opaque_fragment>', 'outgoingLight += vec3(1.0, 0.94, 0.8) * glint;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'lake-1'; return (sea = m);
}

// ---------- plants ----------
function sway(m: THREE.Material): void {
  m.onBeforeCompile = (s: Shader) => { s.uniforms.uTime = clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway;\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 at = vec3(0.0);
        #ifdef USE_INSTANCING
          at = instanceMatrix[3].xyz;
        #endif
        float t = uTime * 1.2 + at.x * 0.09 + at.z * 0.06; transformed.x += (sin(t) + 0.4 * sin(t * 2.7 + position.y)) * sway * 0.09; transformed.z += cos(t * 0.8) * sway * 0.06; }`); };
}
export function plantMat(double = false): THREE.MeshStandardMaterial { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: double ? THREE.DoubleSide : THREE.FrontSide }); sway(m); m.customProgramCacheKey = () => `plant${double}`; return m; }
export function plantDepth(): THREE.MeshDepthMaterial { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); sway(m); m.customProgramCacheKey = () => 'plantdepth'; return m; }

/** A plain sky for glass and water to mirror. */
export function skyLight(r: THREE.WebGLRenderer): THREE.Texture {
  const g = new THREE.SphereGeometry(50, 24, 16), p = g.attributes.position, c = new Float32Array(p.count * 3), hi = new THREE.Color('#6fb4e6'), mid = new THREE.Color('#eef6f8'), low = new THREE.Color('#8fae74'), q = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; if (y > 0) q.copy(mid).lerp(hi, Math.min(1, y * 1.6)); else q.copy(low); q.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const s = new THREE.Scene(), m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }); s.add(new THREE.Mesh(g, m)); const gen = new THREE.PMREMGenerator(r), t = gen.fromScene(s, 0.02).texture; gen.dispose(); g.dispose(); m.dispose(); return t;
}
