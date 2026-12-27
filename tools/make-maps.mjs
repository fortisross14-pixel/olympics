// Draws the land of the campaign maps from Natural Earth (public domain, through the world-atlas package).
// node tools/make-maps.mjs <folder with node_modules/{world-atlas,topojson-client,topojson-simplify}>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const dir = process.argv[2], need = createRequire(`${dir}/x.js`), { feature } = need('topojson-client'), { presimplify, simplify } = need('topojson-simplify');
const atlas = JSON.parse(readFileSync(`${dir}/node_modules/world-atlas/countries-50m.json`));
const REGION = { europe: { box: [-12, 34, 43, 69], fine: 0.075, small: 0.5 }, americas: { box: [-128, -44, -34, 60], fine: 0.16, small: 0.7 }, world: { box: [-19, -48, 180, 56], fine: 0.4, small: 2 } };
const KEEP = { europe: [], americas: ['Jamaica', 'Cuba'], world: [] };
const CODE = { Greece: 'GRE', Italy: 'ITA', Finland: 'FIN', Spain: 'ESP', Switzerland: 'SUI', Poland: 'POL', Turkey: 'TUR', France: 'FRA', Sweden: 'SWE', Hungary: 'HUN', Netherlands: 'NED', 'United Kingdom': 'GBR', 'United States of America': 'USA', Jamaica: 'JAM', Argentina: 'ARG', Canada: 'CAN', Cuba: 'CUB', Mexico: 'MEX', Brazil: 'BRA', Ethiopia: 'ETH', Australia: 'AUS', Kenya: 'KEN', 'South Korea': 'KOR', China: 'CHN', 'South Africa': 'RSA', Nigeria: 'NGR', Japan: 'JPN', India: 'IND', 'New Zealand': 'NZL' };
const cut = (r, [x0, y0, x1, y1]) => { const side = (pts, inside, meet) => { const o = []; pts.forEach((p, i) => { const q = pts[(i + pts.length - 1) % pts.length]; if (inside(p)) { if (!inside(q)) o.push(meet(q, p)); o.push(p); } else if (inside(q)) o.push(meet(q, p)); }); return o; }; const at = (k, v) => (a, b) => { const t = (v - a[k]) / (b[k] - a[k]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  let off = 0, last = r[0][0]; r = r.map(([x, y]) => { if (x - last > 180) off -= 360; else if (x - last < -180) off += 360; last = x; return [x + off, y]; }); if (Math.max(...r.map((q) => q[0])) < x0) r = r.map(([x, y]) => [x + 360, y]); // rings that cross the date line
  let p = r.slice(0, -1); for (const [f, m] of [[(q) => q[0] >= x0, at(0, x0)], [(q) => q[0] <= x1, at(0, x1)], [(q) => q[1] >= y0, at(1, y0)], [(q) => q[1] <= y1, at(1, y1)]]) { if (!p.length) return p; p = side(p, f, m); } return p; };
const area = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const out = {};
for (const [id, R] of Object.entries(REGION)) {
  const topo = simplify(presimplify(structuredClone(atlas)), R.fine * R.fine), list = [];
  for (const f of feature(topo, topo.objects.countries).features) { const n = f.properties.name; if (n === 'Antarctica') continue;
    const keep = KEEP[id].includes(n), polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((q) => cut(q[0], R.box)).filter((p) => p.length > 2 && (keep || area(p) > R.small)).map((p) => p.flatMap(([x, y]) => [Math.round(x * 100), Math.round(y * 100)]));
    if (polys.length) list.push([CODE[n] ?? '', polys]); }
  out[id] = { box: R.box, land: list }; console.log(id, list.length, 'countries', list.reduce((s, c) => s + c[1].reduce((q, p) => q + p.length / 2, 0), 0), 'points', list.map((c) => c[0]).filter(Boolean).join(' '));
}
writeFileSync(new URL('../src/data/maps.json', import.meta.url), JSON.stringify(out));
