// Pictures of building models. node dev/models.mjs <out.png> id[:level] …
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright'), [out, ...ids] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1240, height: 20 + 330 * Math.ceil(ids.length / 3) } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); await p.goto('http://localhost:5199/olympics/'); await p.waitForTimeout(1200);
await p.evaluate(async (l) => { const { buildingPic } = await import('/olympics/src/three/portrait.ts'); const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99;background:#bfdc9f;display:grid;grid-template-columns:repeat(3,1fr);gap:4px'; for (const x of l) { const [id, lv] = x.split(':'), i = new Image(400, 266); i.src = buildingPic(id, +(lv ?? 1), 'ITA'); const f = document.createElement('div'); f.append(i, x); d.append(f); } document.body.append(d); }, ids); await p.waitForTimeout(600); await p.screenshot({ path: out }); await b.close();
