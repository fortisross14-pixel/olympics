// A challenge on a tablet, from the first screen to the grade. node dev/scene.mjs <outdir> [name] [width] [height]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/')('playwright'); const [out, name = 'The First Medal', W = '1180', H = '820'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const c = await b.newContext({ viewport: { width: +W, height: +H }, hasTouch: true, isMobile: true }); const p = await c.newPage(); p.setDefaultTimeout(9000);
p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.slice(0, 400))); let n = 0; const shot = (s) => p.screenshot({ path: `${out}/s${String(++n).padStart(2, '0')}-${s}.png` });
try {
  await p.addInitScript(() => localStorage.setItem('wos-quality', 'low')); await p.goto(process.env.URL ?? 'http://localhost:5199/olympics/'); await p.waitForTimeout(1500); await shot('first');
  const hit = async (t) => { await p.waitForFunction((q) => [...document.querySelectorAll('button')].some((x) => x.textContent.includes(q)), t); await p.evaluate((q) => [...document.querySelectorAll('button')].find((x) => x.textContent.includes(q)).click(), t); await p.waitForTimeout(500); };
  await hit(name); await p.waitForFunction(() => document.body.innerText.includes('Take the keys')); await p.waitForTimeout(400); await shot('brief'); await hit('Take the keys'); if (await p.locator('.sportsel').count()) { await shot('agreement'); await hit('Tennis'); await hit('Shake hands'); } await p.waitForTimeout(900); await shot('campus');
  await p.evaluate(() => document.querySelector(`.bub[data-id="${S.g.buildings.find((x) => x.b === 'gym').id}"]`).click()); await p.waitForTimeout(500); await shot('gym');
  await p.evaluate(async () => { const B = await import('/olympics/src/sim/bot.ts'), G = await import('/olympics/src/sim/game.ts'); const g = S.g, last = G.sceneNow(g).last; while (!g.sc.end) { B.botPlay(g, { venues: ['gym'], dry: true, first: ['tennis'] }, Math.min(last + 1, 1893 + Math.floor(g.t / 12) + 1)); } g.modals = [{ k: 'scene' }]; S.ui.panel = null; begin(g); }); await p.waitForTimeout(900); await shot('end'); console.log(JSON.stringify(await p.evaluate(() => [S.g.sc, localStorage.getItem('wos-challenges')])));
  await hit('Try again'); await p.waitForTimeout(700); console.log(JSON.stringify(await p.evaluate(() => [S.g.sc, S.g.t, S.ui.slot, S.g.modals.map((m) => m.k)])));
} catch (e) { console.log('FAILED', e.message.slice(0, 900)); await shot('failed'); }
await b.close();
