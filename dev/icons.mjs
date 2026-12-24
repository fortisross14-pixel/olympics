// Draws the app icons into public/: node dev/icons.mjs
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const { chromium } = createRequire('/')('playwright'), out = new URL('../public/', import.meta.url).pathname;
// a gold medal whose face is a running track
const art = (r, k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${r}" fill="#123047"/><g transform="translate(256 256) scale(${k}) translate(-256 -256)"><path d="M118 28h96l70 150h-96z" fill="#d2482c"/><path d="M394 28h-96l-70 150h96z" fill="#ea6a45"/><circle cx="256" cy="316" r="164" fill="#b9801c"/><circle cx="256" cy="310" r="160" fill="#f0bd45"/><circle cx="256" cy="310" r="134" fill="#dca02c"/><rect x="146" y="242" width="220" height="136" rx="68" fill="#c9472b"/><rect x="163" y="259" width="186" height="102" rx="51" fill="none" stroke="#f7ead8" stroke-width="6"/><rect x="181" y="277" width="150" height="66" rx="33" fill="#5f9a48"/></g></svg>`;
writeFileSync(out + 'icon.svg', art(112, 1)); const b = await chromium.launch(), p = await b.newPage();
for (const [name, size, svg] of [['icon-192', 192, art(112, 1)], ['icon-512', 512, art(112, 1)], ['icon-mask-512', 512, art(0, 0.72)], ['apple-touch-icon', 180, art(0, 0.86)]]) { await p.setViewportSize({ width: size, height: size }); await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`); await p.screenshot({ path: `${out}${name}.png`, omitBackground: true }); }
await b.close();
