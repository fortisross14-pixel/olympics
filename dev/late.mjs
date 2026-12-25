// Late-era panels, saving and a smaller window: node dev/late.mjs <outdir> <nat> <year>
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright');
const [out, nat, year, url = 'http://localhost:5199/olympics/'] = process.argv.slice(2); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 200)); });
p.setDefaultTimeout(25000); let n = 0; const shot = (s) => p.screenshot({ path: `${out}/L${nat}${String(++n).padStart(2, '0')}-${s}.png` });
await p.addInitScript(() => localStorage.setItem("wos-quality", "low")); await p.goto(url); await p.waitForFunction('window.begin');
await p.evaluate(async ([nat, y]) => { const G = await import('/olympics/src/sim/game.ts'), B = await import('/olympics/src/sim/bot.ts'); const g = G.newGame(nat, 11); B.botPlay(g, { venues: ['pool', 'combat', 'tennis', 'range', 'boathouse', 'velodrome', 'gymhall', 'pitch', 'stables'], policy: 'sensible' }, y); g.modals = []; window.begin(g); }, [nat, +year]);
await p.waitForTimeout(2500);
for (const k of ['Build', 'Trials', 'Athletes', 'Sports', 'Research', 'World', 'Office', 'Season', 'Coaches']) { await p.locator('.dock').getByText(k, { exact: true }).click(); await p.waitForTimeout(700); await shot(k); }
await p.locator('.dock').getByText('Sports', { exact: true }).click(); await p.waitForTimeout(300); await p.locator('.side button', { hasText: 'Athletics' }).first().click(); await p.waitForTimeout(500); await shot('sport');
await p.locator('.dock').getByText('Athletes', { exact: true }).click(); await p.waitForTimeout(300);
await p.evaluate(() => { S.g.modals = []; }); await p.waitForTimeout(1500);

await p.reload(); await p.waitForFunction('window.begin'); await p.waitForTimeout(1500); await shot('start'); await p.locator('.shelf .resume').first().click(); await p.waitForTimeout(2000); await shot('resumed');
console.log(await p.evaluate(() => JSON.stringify([S.g.nat, S.g.t, S.g.athletes.length, S.g.buildings.length, document.documentElement.scrollWidth, innerWidth])));
await b.close();
