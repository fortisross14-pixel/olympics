// Contact sheet: node dev/sheet.mjs <page url> <out.png> <query1> <query2> ...
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire('/')('playwright');
const [url, out, ...qs] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const shots = new Array(qs.length); let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => { const p = await b.newPage({ viewport: { width: 1200, height: 750 } }); p.on('pageerror', (e) => console.log('ERR', e.message)); while (next < qs.length) { const i = next++; await p.goto(`${url}?${qs[i]}`); await p.waitForFunction('window.done===true', null, { timeout: 90000 }).catch(() => console.log('timeout', qs[i])); shots[i] = (await p.screenshot({ type: 'jpeg', quality: 82 })).toString('base64'); } }));
const cols = qs.length > 4 ? 3 : 2, p = await b.newPage({ viewport: { width: cols * 600, height: Math.ceil(qs.length / cols) * 375 } });
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},600px)">${shots.map((s, i) => `<div style="position:relative;height:375px"><img width=600 src="data:image/jpeg;base64,${s}"><b style="position:absolute;left:4px;top:2px;font:13px sans-serif;background:#fff9">${qs[i]}</b></div>`).join('')}</body>`);
writeFileSync(out, await p.screenshot()); await b.close();
