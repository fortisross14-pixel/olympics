// Real-input playthrough: node dev/play.mjs <outdir>
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright');
const out = process.argv[2]; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1), ...a);
p.on('pageerror', (e) => log('PAGEERROR', e.message, e.stack?.slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error') log('ERR', m.text().slice(0, 200)); });
let n = 0; const shot = async (s) => { await p.screenshot({ path: `${out}/p${String(++n).padStart(2, '0')}-${s}.png` }); };
const click = async (t, o = {}) => { await p.getByRole('button', { name: t, ...o }).first().click({ timeout: 15000 }); };
await p.goto(process.env.URL ?? 'http://localhost:5199/olympics/'); await p.waitForTimeout(3500); await shot('start');
await click('Italy'); await click('Start in 1893'); await p.waitForTimeout(2500); await shot('welcome');
await click('Take the keys'); await shot('cycle'); await click('Start building'); await p.waitForTimeout(2500); await shot('campus');
await click(/Look at your sprinter/); await p.waitForTimeout(1500); await shot('athlete'); await p.getByRole('radio', { name: 'Hard' }).click();
await p.keyboard.press('b'); await p.waitForTimeout(1500); await shot('build'); await p.getByRole('radio', { name: 'Support' }).click(); await p.waitForTimeout(600); await click(/^Canteen/); await p.waitForTimeout(800);
await p.mouse.move(640, 560); await p.waitForTimeout(600); await shot('placing');
for (const [x, y] of [[640, 560], [990, 420], [420, 790], [300, 560], [900, 760]]) { await p.mouse.move(x, y); await p.waitForTimeout(250); await p.mouse.click(x, y); await p.waitForTimeout(300); if (!(await p.locator('.placing').count())) break; }
log('canteen', await p.evaluate(() => S.g.buildings.map((q) => q.b).join())); await p.waitForTimeout(500); await shot('built');
await click('Sports'); await p.waitForTimeout(700); await shot('sports'); await click(/^Athletics/); await click('Hire a coach'); await p.waitForTimeout(500); await shot('hire'); await p.keyboard.press('Escape');
await p.keyboard.press('3'); await p.waitForTimeout(3000); await shot('running');
await b.close(); log('done');
