// Campus rules on a tablet: annexes, map views, services, builders' queue. node dev/yard.mjs <outdir>
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright'); const [out] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const c = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true }); const p = await c.newPage(); p.setDefaultTimeout(8000);
p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.slice(0, 300))); let n = 0; const shot = async (s) => { await p.waitForTimeout(500); await p.screenshot({ path: `${out}/y${String(++n).padStart(2, '0')}-${s}.png` }); };
try {
  await p.addInitScript(() => localStorage.setItem('wos-quality', 'low')); await p.goto('http://localhost:5199/olympics/'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { const G = await import('/olympics/src/sim/game.ts'); const g = G.newGame('ITA', undefined, undefined, { from: 1949 }); g.modals = []; g.toasts = []; g.money = 4000; g.land = 2; g.tips = ['train']; g.pact.sports = [...new Set([...g.pact.sports, 'athletics', 'fencing', 'swimming'])];
    const say = []; const put = (id, done = true, road = true) => { const q = G.autoSpot(g, id); const why = q ? G.build(g, id, ...q) : 'no spot'; if (why) { say.push(`${id}: ${why}`); return; } const x = g.buildings[g.buildings.length - 1]; if (done) { x.lv = 1; x.wip = 0; } if (road) G.connect(g, x.id); };
    for (const id of ['track', 'throws', 'jumps', 'straight', 'dorm', 'canteen', 'piste', 'stand', 'academy']) if (!g.buildings.some((x) => x.b === id)) put(id); put('tennis', true, false); put('museum', false); put('range', false); put('press', false); put('combat', false); g.money = 900; begin(g); window.say = say; }); console.log(JSON.stringify(await p.evaluate(() => [say, S.g.buildings.filter((x) => x.wip).map((x) => x.b)])));
  await p.waitForTimeout(1500); await shot('campus');
  await p.getByRole('button', { name: 'Map views' }).tap(); await shot('places'); for (const x of ['Roads', 'Care', 'Works']) { await p.getByRole('radio', { name: x }).tap(); await shot(x.toLowerCase()); }
  await p.getByRole('button', { name: 'Close the map view' }).tap(); const open = (id) => p.evaluate((k) => { document.querySelector(`.bub[data-id="${S.g.buildings.find((x) => x.b === k).id}"]`).click(); }, id);
  await open('track'); await shot('track'); await p.evaluate(() => { document.querySelector('.side .body, .side > div:last-child')?.scrollTo(0, 420); }); await shot('track2'); await open('canteen'); await shot('canteen'); await open('throws'); await shot('annex');
  await p.locator('.dock button', { hasText: 'Build' }).tap(); await p.getByText('Annexes', { exact: true }).tap(); await shot('menu');
} catch (e) { console.log('FAILED', e.message.slice(0, 600)); await shot('failed'); }
await b.close();
