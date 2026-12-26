// Late-era panels, saving and a smaller window: node dev/late.mjs <outdir> <save.json from late-save.ts> [url]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright');
import { readFileSync } from 'node:fs'; const [out, file, url = 'http://localhost:5199/olympics/'] = process.argv.slice(2), save = readFileSync(file, 'utf8'), nat = ''; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 200)); });
p.setDefaultTimeout(9000); let n = 0; const shot = (s) => p.screenshot({ path: `${out}/L${nat}${String(++n).padStart(2, '0')}-${s}.png` });
await p.addInitScript(() => localStorage.setItem("wos-quality", "low")); await p.goto(url); await p.waitForFunction('window.begin');
await p.evaluate((t) => { window.begin(JSON.parse(t)); }, save);
await p.waitForTimeout(2500); console.log('drawn', await p.evaluate(() => { const r = Object.values(campus).find((x) => x?.info?.render); const f = campus.frame.bind(campus); f(0.016, true); const o = { calls: r.info.render.calls, triangles: r.info.render.triangles }; campus.frame = () => {}; return JSON.stringify(o); }));
for (const [q, k] of [['Build'], ['Team', 'Trials'], ['Team', 'Athletes'], ['Team', 'Sports'], ['Team', 'Coaches'], ['World'], ['Committee', 'Overview'], ['Committee', 'Money'], ['Committee', 'Research'], ['Calendar', 'Season'], ['Calendar', 'Nationals']].map(([a, b]) => [a, b ?? a])) { if (await p.locator('.side').count()) await p.locator('.side header button[aria-label=Close]').click(); await p.locator('.dock').getByText(q, { exact: true }).click(); if (k !== q) await p.locator('.subs').getByText(k, { exact: true }).click(); await p.waitForTimeout(700); await shot(k); }
await p.locator('.dock').getByText('Team', { exact: true }).click(); await p.locator('.subs').getByText('Sports', { exact: true }).click(); await p.waitForTimeout(300); await p.locator('.side button', { hasText: 'Athletics' }).first().click(); await p.waitForTimeout(500); await shot('sport');
await p.locator('.side header button[aria-label=Close]').click(); await p.locator('.dock').getByText('Team', { exact: true }).click(); await p.locator('.subs').getByText('Athletes', { exact: true }).click(); await p.waitForTimeout(300);
await p.evaluate(() => { S.g.modals = []; }); await p.waitForTimeout(1500);

await p.reload(); await p.waitForFunction('window.begin'); await p.waitForTimeout(1500); await shot('start'); await p.locator('.shelf .resume').first().click(); await p.waitForTimeout(2000); await shot('resumed');
console.log(await p.evaluate(() => JSON.stringify([S.g.nat, S.g.t, S.g.athletes.length, S.g.buildings.length, document.documentElement.scrollWidth, innerWidth])));
await b.close();
