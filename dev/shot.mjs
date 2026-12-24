import { createRequire } from 'module'; const { chromium } = createRequire('/')('playwright');
const [url, out, w = 1440, h = 900, wait = 0] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 300)); });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message, e.stack?.slice(0, 500)));
await p.goto(url); await p.waitForFunction('window.done===true', { timeout: 60000 }).catch(() => console.log('timeout'));
await p.waitForTimeout(+wait); await p.screenshot({ path: out }); await b.close();
