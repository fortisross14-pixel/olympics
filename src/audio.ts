/** Small synthesised sounds; nothing to download. */
let ctx: AudioContext | null = null, out: GainNode, noise: AudioBuffer, muted = false;
try { muted = localStorage.getItem('wos-mute') === '1'; } catch { /* private mode */ }
export const isMuted = () => muted;
export function setMuted(m: boolean): void { muted = m; try { localStorage.setItem('wos-mute', m ? '1' : '0'); } catch { /* fine */ } if (ctx) out.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.05); }
function ready(): AudioContext | null {
  if (muted) return null;
  if (!ctx) { try { ctx = new AudioContext(); } catch { return null; } out = ctx.createGain(); out.gain.value = 0.5; const c = ctx.createDynamicsCompressor(); out.connect(c).connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ctx.state === 'suspended') void ctx.resume(); return ctx;
}
function tone(f: number, t: number, len: number, vol = 0.15, type: OscillatorType = 'triangle', to?: number): void {
  const c = ctx!, o = c.createOscillator(), g = c.createGain(), a = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, a); if (to) o.frequency.exponentialRampToValueAtTime(to, a + len); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, a + len); o.connect(g).connect(out); o.start(a); o.stop(a + len + 0.05);
}
function hiss(t: number, len: number, vol: number, freq: number, q = 0.7, rise = 0.01): void {
  const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), a = c.currentTime + t; s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + rise); g.gain.exponentialRampToValueAtTime(0.0008, a + len); s.connect(f).connect(g).connect(out); s.start(a, Math.random()); s.stop(a + len + 0.05);
}
/** An original little fanfare for brass. */
const FANFARE: Array<[number, number, number]> = [[392, 0, 0.18], [523, 0.2, 0.18], [659, 0.4, 0.18], [784, 0.6, 0.5], [698, 1.12, 0.16], [784, 1.3, 0.9]];
export const sfx = {
  click: () => { if (ready()) tone(620, 0, 0.05, 0.05, 'triangle', 480); },
  open: () => { if (ready()) { tone(440, 0, 0.07, 0.05); tone(660, 0.05, 0.09, 0.05); } },
  build: () => { if (ready()) { hiss(0, 0.16, 0.5, 260); tone(130, 0, 0.18, 0.3, 'sine', 70); hiss(0.17, 0.1, 0.3, 900); } },
  coin: () => { if (ready()) { tone(988, 0, 0.09, 0.08, 'square'); tone(1319, 0.08, 0.22, 0.07, 'square'); } },
  good: () => { if (ready()) { tone(523, 0, 0.12, 0.09); tone(659, 0.1, 0.12, 0.09); tone(784, 0.2, 0.25, 0.09); } },
  bad: () => { if (ready()) { tone(311, 0, 0.18, 0.09); tone(233, 0.16, 0.32, 0.09); } },
  gun: () => { if (ready()) { hiss(0, 0.22, 0.9, 1400, 0.4, 0.002); hiss(0.02, 0.5, 0.2, 500); } },
  whistle: () => { if (ready()) for (let i = 0; i < 7; i++) tone(2300 + (i % 2) * 130, i * 0.045, 0.06, 0.05, 'square'); },
  crowd: (big = false) => { if (ready()) { hiss(0, big ? 3.6 : 1.8, big ? 0.5 : 0.22, 900, 0.5, 0.35); hiss(0.1, big ? 3.2 : 1.4, big ? 0.3 : 0.1, 1800, 0.6, 0.4); } },
  fanfare: () => { if (ready()) for (const [f, t, l] of FANFARE) { tone(f, t, l, 0.1, 'sawtooth'); tone(f / 2, t, l, 0.07, 'sawtooth'); tone(f * 0.75, t, l, 0.045, 'sawtooth'); } },
};
