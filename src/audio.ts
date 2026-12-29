/** Small synthesised sounds; nothing to download. */
let ctx: AudioContext | null = null, out: GainNode, noise: AudioBuffer, bus: Record<Bus, GainNode>;
export type Bus = 'effects' | 'crowd' | 'place';
export const VOLUMES: Array<[Bus, string]> = [['effects', 'Sounds'], ['crowd', 'Crowds'], ['place', 'Birds and wind']];
const vol: Record<Bus, number> = { effects: 0.8, crowd: 0.8, place: 0.5 };
let muted = false;
try { muted = localStorage.getItem('wos-mute') === '1'; const v = JSON.parse(localStorage.getItem('wos-volume') ?? 'null') as Partial<typeof vol> | null; if (v) for (const [k] of VOLUMES) if (typeof v[k] === 'number') vol[k] = Math.max(0, Math.min(1, v[k]!)); } catch { /* private mode */ }
export const isMuted = () => muted;
export const volume = (b: Bus) => vol[b];
/** Sliders feel even when loudness follows the square of the position. */
export function setVolume(b: Bus, v: number): void { vol[b] = v; try { localStorage.setItem('wos-volume', JSON.stringify(vol)); } catch { /* fine */ } if (ctx) bus[b].gain.setTargetAtTime(v * v * 1.5, ctx.currentTime, 0.03); }
export function setMuted(m: boolean): void { muted = m; try { localStorage.setItem('wos-mute', m ? '1' : '0'); } catch { /* fine */ } if (ctx) out.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.05); }
function ready(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return null; }
    out = ctx.createGain(); out.gain.value = 0.5; const c = ctx.createDynamicsCompressor(); out.connect(c).connect(ctx.destination);
    bus = Object.fromEntries(VOLUMES.map(([k]) => { const g = ctx!.createGain(); g.gain.value = vol[k] ** 2 * 1.5; g.connect(out); return [k, g]; })) as Record<Bus, GainNode>;
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume(); return ctx;
}
/** A little life on the campus: a bird now and then, a breath of wind. Silent while months fly by. */
let quiet = 4;
export function ambience(dt: number, on: boolean): void {
  if (!on || !ctx || muted || ctx.state !== 'running' || vol.place === 0) return; quiet -= dt; if (quiet > 0) return; quiet = 3 + Math.random() * 6;
  if (Math.random() < 0.3) hiss(0, 4, 0.05, 420, 0.4, 1.6, 'place'); else { const f = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(f * (1 + Math.random() * 0.1), i * 0.13, 0.09, 0.025, 'sine', f * 1.25, 'place'); }
}
function tone(f: number, t: number, len: number, vol = 0.15, type: OscillatorType = 'triangle', to?: number, to2: Bus = 'effects'): void {
  const c = ctx!, o = c.createOscillator(), g = c.createGain(), a = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, a); if (to) o.frequency.exponentialRampToValueAtTime(to, a + len); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, a + len); o.connect(g).connect(bus[to2]); o.start(a); o.stop(a + len + 0.05);
}
function hiss(t: number, len: number, vol: number, freq: number, q = 0.7, rise = 0.01, to2: Bus = 'effects'): void {
  const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), a = c.currentTime + t; s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + rise); g.gain.exponentialRampToValueAtTime(0.0008, a + len); s.connect(f).connect(g).connect(bus[to2]); s.start(a, Math.random()); s.stop(a + len + 0.05);
}
/** An original little fanfare for brass. */
const FANFARE: Array<[number, number, number]> = [[392, 0, 0.18], [523, 0.2, 0.18], [659, 0.4, 0.18], [784, 0.6, 0.5], [698, 1.12, 0.16], [784, 1.3, 0.9]];
export const sfx = {
  click: () => { if (ready()) tone(620, 0, 0.05, 0.05, 'triangle', 480); },
  open: () => { if (ready()) { tone(440, 0, 0.07, 0.05); tone(660, 0.05, 0.09, 0.05); } },
  build: () => { if (ready()) { hiss(0, 0.16, 0.5, 260); tone(130, 0, 0.18, 0.3, 'sine', 70); hiss(0.17, 0.1, 0.3, 900); } },
  /** Somebody is put down: a thud, then one to three rising notes, and a last one in harmony when a partner is there. */
  put: (n = 0, two = false) => { if (ready()) { hiss(0, 0.13, 0.4, 260); tone(130, 0, 0.16, 0.26, 'sine', 70); [523, 659, 784].slice(0, n).forEach((f, i) => tone(f, 0.09 + i * 0.08, 0.14, 0.09)); if (two && n) { tone(1047, 0.12 + n * 0.08, 0.26, 0.07); tone(1319, 0.12 + n * 0.08, 0.26, 0.05); } } },
  star: () => { if (ready()) [659, 784, 988, 1319].forEach((f, i) => tone(f, i * 0.08, i === 3 ? 0.45 : 0.14, 0.09)); },
  coin: () => { if (ready()) { tone(988, 0, 0.09, 0.08, 'square'); tone(1319, 0.08, 0.22, 0.07, 'square'); } },
  good: () => { if (ready()) { tone(523, 0, 0.12, 0.09); tone(659, 0.1, 0.12, 0.09); tone(784, 0.2, 0.25, 0.09); } },
  bad: () => { if (ready()) { tone(311, 0, 0.18, 0.09); tone(233, 0.16, 0.32, 0.09); } },
  gun: () => { if (ready()) { hiss(0, 0.22, 0.9, 1400, 0.4, 0.002); hiss(0.02, 0.5, 0.2, 500); } },
  whistle: () => { if (ready()) for (let i = 0; i < 7; i++) tone(2300 + (i % 2) * 130, i * 0.045, 0.06, 0.05, 'square'); },
  crowd: (big = false) => { if (ready()) { hiss(0, big ? 3.6 : 1.8, big ? 0.5 : 0.22, 900, 0.5, 0.35, 'crowd'); hiss(0.1, big ? 3.2 : 1.4, big ? 0.3 : 0.1, 1800, 0.6, 0.4, 'crowd'); } },
  fanfare: () => { if (ready()) for (const [f, t, l] of FANFARE) { tone(f, t, l, 0.1, 'sawtooth'); tone(f / 2, t, l, 0.07, 'sawtooth'); tone(f * 0.75, t, l, 0.045, 'sawtooth'); } },
};
