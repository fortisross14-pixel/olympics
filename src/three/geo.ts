import * as THREE from 'three';

/** A surface sampled on a grid, with smooth normals but crisp per-face colours. */
export function surface(
  nu: number, nv: number,
  at: (u: number, v: number, out: THREE.Vector3) => void,
  color?: (p: THREE.Vector3, u: number, v: number) => THREE.Color | null,
  closedU = true,
): THREE.BufferGeometry {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3);
  const p = new THREE.Vector3();
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k += 3) {
    at(i / nu, j / nv, p);
    pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z;
  }
  const W = nu + 1;
  const nor = new Float32Array(pos.length);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const tri: number[] = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const q = j * W + i;
    tri.push(q, q + W, q + 1, q + 1, q + W, q + W + 1);
  }
  const get = (i: number, o: THREE.Vector3) => o.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  for (let t = 0; t < tri.length; t += 3) {
    get(tri[t], a); get(tri[t + 1], b); get(tri[t + 2], c);
    n.copy(b).sub(a).cross(c.clone().sub(a));
    for (let e = 0; e < 3; e++) { const i = tri[t + e] * 3; nor[i] += n.x; nor[i + 1] += n.y; nor[i + 2] += n.z; }
  }
  if (closedU) for (let j = 0; j <= nv; j++) {
    const l = j * W * 3, r = (j * W + nu) * 3;
    for (let e = 0; e < 3; e++) { const s = nor[l + e] + nor[r + e]; nor[l + e] = nor[r + e] = s; }
  }
  const P: number[] = [], N: number[] = [], C: number[] = [], U: number[] = [];
  for (let t = 0; t < tri.length; t += 3) {
    get(tri[t], a); get(tri[t + 1], b); get(tri[t + 2], c);
    if (n.copy(b).sub(a).cross(c.clone().sub(a)).lengthSq() < 1e-14) continue;
    let col: THREE.Color | null = null;
    if (color) {
      const cell = Math.floor(t / 6), ce = a.clone().add(b).add(c).multiplyScalar(1 / 3);
      col = color(ce, ((cell % nu) + 0.5) / nu, (Math.floor(cell / nu) + 0.5) / nv);
      if (!col) continue;
    }
    for (let e = 0; e < 3; e++) {
      const i = tri[t + e];
      P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      n.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]).normalize();
      N.push(n.x, n.y, n.z);
      if (col) C.push(col.r, col.g, col.b); else C.push(1, 1, 1);
      U.push((i % W) / nu, Math.floor(i / W) / nv);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return g;
}

export function paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const h = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color);
  const n = h.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  h.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return h;
}

/** Merge geometries that all carry position, normal, color and uv. */
export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry(), kinds: Array<[string, number]> = [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]; if (list.some((g) => g.attributes.pat)) kinds.push(['pat', 1]);
  for (const [name, size] of kinds) {
    const arr = new Float32Array(n * size);
    let o = 0;
    for (const g of list) {
      const at = g.attributes[name];
      if (at) arr.set(at.array as Float32Array, o);
      o += g.attributes.position.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

export function ball(r: number, color: THREE.ColorRepresentation, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 14): THREE.BufferGeometry {
  const g = paint(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), color);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return g;
}

/** A tube along points with a radius per point. */
export function tube(pts: THREE.Vector3[], radius: (t: number) => number, color: THREE.ColorRepresentation, seg = 16, rad = 7, flat = 1): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts);
  const fr = c.computeFrenetFrames(seg, false);
  const col = new THREE.Color(color);
  const pc = Array.from({ length: seg + 1 }, (_, i) => c.getPointAt(i / seg));
  return surface(rad, seg, (u, v, o) => {
    const i = Math.round(v * seg), r = v <= 0 || v >= 1 ? 0.0001 : radius(v), a = -u * Math.PI * 2;
    o.copy(pc[i]).addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r * flat);
  }, () => col);
}
