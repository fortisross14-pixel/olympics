import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** The version is the number of changes published so far, and when this one was built. */
const count = () => { try { return +execSync('git rev-list --count HEAD', { cwd: __dirname }).toString(); } catch { return 0; } };
const BUILD = { n: count(), at: new Date().toISOString() };
/** Writes version.json, which the game asks for to see if it is still the newest, and sw.js with the list of built files, so the installed game works offline. */
const offline = (): Plugin => ({
  name: 'offline', apply: 'build',
  closeBundle() {
    const dir = join(__dirname, 'dist'); writeFileSync(join(dir, 'version.json'), JSON.stringify(BUILD)); const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name).slice(dir.length + 1).replace(/\\/g, '/')).filter((f) => f !== 'sw.js' && f !== 'version.json' && !f.endsWith('.woff')).sort();
    const src = readFileSync(join(__dirname, 'src/sw.js'), 'utf8'), h = createHash('sha256').update(src); for (const f of files) h.update(f).update(readFileSync(join(dir, f)));
    writeFileSync(join(dir, 'sw.js'), src.replace('__VERSION__', h.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(files.map((f) => (f === 'index.html' ? './' : f)))));
  },
});
export default defineConfig({
  plugins: [react(), offline()],
  base: '/olympics/',
  define: { __BUILD__: JSON.stringify(BUILD) },
  build: { chunkSizeWarningLimit: 1500, assetsInlineLimit: 2048 },
});
