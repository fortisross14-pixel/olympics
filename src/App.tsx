import { useEffect, useRef, useState } from 'react';
import { BUILDINGS } from './data/buildings';
import { country } from './data/countries';
import { hostOf, isWar } from './data/methods';
import { SPORTS } from './data/sports';
import * as G from './sim/game';
import type { Game, Toast } from './sim/types';
import { MONTHS, monthOf, yearOf } from './sim/world';
import { S, act, begin, bump, monthPart, readSave, running, saveClosing, saveNow, setSpeed, tick, ui, useStore, type Panel } from './store';
import { Campus, type GhostInfo } from './three/campus';
import { isMuted, setMuted, sfx } from './audio';
import { AFace, Btn, Coin, Flag, Icon, outlook } from './ui/bits';
import { GamesView } from './ui/games';
import { ModalView } from './ui/modals';
import { PanelView } from './ui/panels';
import { Start } from './ui/start';

let campus: Campus | null = null;
export function App() {
  const s = useStore(), g = s.g, cv = useRef<HTMLCanvasElement>(null), [hover, setHover] = useState<{ text: string; sx: number; sy: number } | null>(null);
  useEffect(() => {
    const c = new Campus(cv.current!, {
      pick: (k, id) => { if (S.ui.screen !== 'play') return; if (k === 'none') return ui({ panel: null }); if (k === 'athlete' && id < 0) id = S.g!.athletes.find((a) => a.team)?.id ?? 0; sfx.click(); ui({ panel: { k, id } as Panel }); },
      ghost: (i: GhostInfo | null) => { const p = S.ui.placing; if (p && i) { Object.assign(p, i); bump(); } },
      place: (x, z, r) => { const p = S.ui.placing; if (!p) return; const e = act((q) => (p.move ? G.moveBuilding(q, p.move, x, z, r) : G.build(q, p.b, x, z, r))); if (e) { sfx.bad(); return ui({ placing: { ...p, why: e, ok: false } }); } sfx.build(); ui({ placing: BUILDINGS[p.b].group === 'looks' && !p.move && !G.whyNot(S.g!, p.b) ? { ...p } : null }); },
      cancel: () => ui({ placing: null }), hover: setHover,
    });
    campus = c; if (import.meta.env.DEV) Object.assign(window, { campus: c, S, begin }); let raf = 0, t0 = performance.now(), drift = 0;
    const loop = (t: number) => { const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; tick(dt); if (S.g && !S.g.games) { if (S.ui.screen === 'start') { drift += dt; c.view({ yaw: 0.35 + Math.sin(drift * 0.05) * 0.3, x: 22, z: 34, dist: 118, pitch: 0.55 }); } c.frame(dt, S.ui.screen === 'start' || running() || !S.ui.speed); } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
    const save = () => { if (document.visibilityState === 'hidden') saveClosing(); }; document.addEventListener('visibilitychange', save); window.addEventListener('pagehide', saveClosing);
    return () => { cancelAnimationFrame(raf); c.dispose(); campus = null; document.removeEventListener('visibilitychange', save); window.removeEventListener('pagehide', saveClosing); };
  }, []);
  useEffect(() => { if (g && campus && !g.games) campus.sync(g); });
  const pl = s.ui.placing, pk = pl ? `${pl.b}${pl.move ?? ''}` : ''; useEffect(() => { if (pl) campus?.startGhost(pl.b, pl.move, pl.move ? g?.buildings.find((b) => b.id === pl.move)?.r : 0); else campus?.stopGhost(); }, [pk]); // eslint-disable-line
  const p = s.ui.panel, sel = p?.k === 'building' || p?.k === 'athlete' ? `${p.k}${p.id}` : ''; useEffect(() => { campus?.select(p?.k === 'building' || p?.k === 'athlete' ? { kind: p.k, id: p.id } : null); }, [sel]); // eslint-disable-line
  useEffect(() => { if (s.ui.screen === 'play') campus?.view({ x: 48, z: 36, dist: 100, yaw: 0.42, pitch: 0.72 }); }, [s.ui.screen]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (S.ui.screen !== 'play' || !S.g || S.g.games || /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === 'Escape') { if (S.ui.placing) ui({ placing: null }); else if (S.ui.menu) ui({ menu: false }); else if (S.ui.panel) ui({ panel: null }); else if (!S.g.modals.length) ui({ menu: true }); return; }
      if (S.g.modals.length || S.ui.menu) return;
      if (e.key === ' ') { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); setSpeed(S.ui.speed ? 0 : S.ui.last); } else if (['1', '2', '3'].includes(e.key)) setSpeed(+e.key as 1); else if (e.key.toLowerCase() === 'b') ui({ panel: { k: 'build' }, placing: null });
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  const play = s.ui.screen === 'play' && g;
  return <><canvas ref={cv} className={`campus ${play ? 'playing' : ''}`} aria-label="Your sports campus" style={{ visibility: play && g.games ? 'hidden' : 'visible' }} />
    {!play && <Start />}
    {play && !g.games && <><Top g={g} /><Goal g={g} /><Dock g={g} />{!pl && <PanelView g={g} />}{pl && <Placing g={g} />}{hover && !pl && !g.modals.length && <div className="tip" style={{ left: hover.sx + 14, top: hover.sy + 12 }}>{hover.text}</div>}<Toasts g={g} /><ModalView g={g} />{s.ui.menu && <Menu g={g} />}</>}
    {play && g.games && <GamesView g={g} />}</>;
}

// ---------- the scoreboard ----------
function Top({ g }: { g: Game }) {
  const y = yearOf(g), m = monthOf(g), L = G.ledger(g), start = g.next - (g.next === 1896 ? 3 : 4), from = (start - 1893) * 12 + (g.next === 1896 ? 0 : 6), to = (g.next - 1893) * 12 + 6, left = to - g.t, bar = useRef<HTMLElement>(null), h = hostOf(g.next), war = isWar(y, m);
  useEffect(() => { let r = 0; const f = () => { if (bar.current) bar.current.style.left = `${Math.min(100, ((g.t + monthPart() - from) / (to - from)) * 100)}%`; r = requestAnimationFrame(f); }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r); }, [g, from, to]);
  const yrs: number[] = []; for (let q = start + 1; q < g.next + 0.4; q++) yrs.push(q);
  return <header className="top"><span className="nat"><Flag c={g.nat} w={40} /><b>{country(g.nat).name}</b></span>
    <span className="date" aria-label={`${MONTHS[m]} ${y}`}><span className="plate mo">{MONTHS[m].slice(0, 3)}</span>{String(y).split('').map((d, i) => <span key={i} className="plate">{d}</span>)}</span>
    <div className="lane" title={`The ${g.next} Games in ${h.city}`}><div className="track">{yrs.map((q) => <i key={q} style={{ left: `${(((q - 1893) * 12 - from) / (to - from)) * 100}%` }}><small>{q}</small></i>)}<b ref={bar} className="run" /></div></div>
    <span className="host"><Flag c={h.nat} w={30} /><span><b>{h.city}</b><small>{war ? 'War in Europe' : left <= 0 ? 'Now' : left < 12 ? `${left} month${left === 1 ? '' : 's'} to go` : `${Math.floor(left / 12)} year${left >= 24 ? 's' : ''}${left % 12 ? ` ${left % 12} mo` : ''} to go`}</small></span></span>
    <button type="button" className="fund" onClick={() => { sfx.click(); ui({ panel: { k: 'money' } }); }}><b><Coin v={g.money} /></b><small className={L.net < 0 ? 'neg' : ''}><Coin v={L.net} plus /> a month</small></button>
    <span className="trust" title="How much the committee believes in you. It sets the size of the state grant."><small>Trust</small><i><b style={{ width: `${g.trust}%` }} /></i><em>{Math.round(g.trust)}</em></span>
    <button type="button" className="ib" onClick={() => ui({ menu: true })} aria-label="Menu"><Icon n="menu" /></button></header>;
}
/** The one thing to aim for, and in the first years, what to do next. */
function Goal({ g }: { g: Game }) {
  const star = [...g.athletes].sort((a, b) => outlook(g, b).d - outlook(g, a).d)[0], first = g.next === 1896, has = (b: string) => g.buildings.some((q) => q.b === b), held = Object.keys(g.trialLog).length > 0, steps: Array<[string, boolean, Panel]> = [
    ['Build a running track', has('track'), { k: 'build', tab: 'venue' }],
    ['Press play until the track opens', !!g.buildings.find((b) => b.b === 'track')?.lv, null],
    ['Pick an event and hold local trials', !!g.trial || held, { k: 'trials' }],
    ['Press play until people arrive', held, null],
    [star ? `Set up ${star.name}’s training for the season` : 'Hold trials for another event', !!star && g.tips.includes('train'), star ? { k: 'athlete', id: star.id } : { k: 'trials' }],
    ['Build a residence for people from far away', has('dorm'), { k: 'build', tab: 'support' }],
    ['Hold national trials: more people, better ones', Object.keys(g.trialLog).some((k) => k.startsWith('national')) || g.trial?.k === 'national', { k: 'trials' }],
    ['Hire a coach', Object.keys(g.coaches).length > 0, star ? { k: 'sport', id: star.sport } : { k: 'sports' }],
    ['Choose something to research', g.study.length + g.methods.length > 0, { k: 'research' }],
  ], now = steps.find((x) => !x[1]);
  useEffect(() => { if (first && S.ui.panel?.k === 'athlete' && !g.tips.includes('train')) act((x) => { x.tips.push('train'); }); });
  if (g.modals.length) return null;
  return <div className="goal"><small>Target for {g.next}</small><b>{g.goal?.text}</b>{first && now && <button type="button" onClick={() => { sfx.click(); if (now[2]) ui({ panel: now[2] }); else setSpeed(2); }}><span>{steps.indexOf(now) + 1}</span>{now[0]}</button>}</div>;
}
function Dock({ g }: { g: Game }) {
  const p = S.ui.panel?.k, sp = S.ui.speed, group: Record<string, string> = { athlete: 'squad', sport: 'sports' }, cur = p ? group[p] ?? p : '';
  const it: Array<['build' | 'trials' | 'squad' | 'sports' | 'research' | 'records', string]> = [['build', 'Build'], ['trials', 'Trials'], ['squad', 'Athletes'], ['sports', 'Sports'], ['research', 'Research'], ['records', 'Records']];
  // a dot means: something here is waiting for you
  const dot: Record<string, string | false> = { trials: g.wanted.some((w) => !G.signWhy(g, w.p)) ? 'Someone is ready to join' : !g.trial && g.t - Math.max(-6, ...Object.values(g.trialLog)) > 20 && 'No trials for a long time', research: Object.keys(g.trialLog).length > 0 && !g.study.length && G.projects(g).some((m) => !G.studyWhy(g, m)) && 'Nobody is researching' };
  const l = [...g.athletes].sort((a, b) => outlook(g, b).d - outlook(g, a).d), max = Math.max(4, Math.floor((window.innerWidth - 880) / 62));
  return <nav className="dock"><div className="tabs">{it.map(([k, n]) => <button type="button" key={k} className={cur === k ? 'on' : ''} aria-pressed={cur === k} onClick={() => { sfx.click(); ui({ panel: cur === k ? null : ({ k } as Panel), placing: null }); }}><Icon n={k} s={26} />{n}{dot[k] && <i className="dot" title={dot[k] as string} />}</button>)}</div>
    <div className="squad">{l.slice(0, max).map((a) => { const bad = a.inj > 0 || !!(a.up && a.up > g.t), tir = a.fat > 60, o = outlook(g, a); return <button type="button" key={a.id} className={`${o.c} ${S.ui.panel?.k === 'athlete' && S.ui.panel.id === a.id ? 'on' : ''}`} title={`${a.name}, ${SPORTS[a.sport].name}. ${bad ? 'Out of action' : tir ? 'Exhausted' : o.t}`} onClick={() => { sfx.click(); ui({ panel: { k: 'athlete', id: a.id } }); }}><AFace g={g} a={a} s={54} />{bad ? <i className="bad"><Icon n="hurt" s={14} /></i> : tir ? <i className="warn">!</i> : null}</button>; })}{l.length > max && <button type="button" className="more" onClick={() => ui({ panel: { k: 'squad' } })}>+{l.length - max}</button>}</div>
    <div className="time"><button type="button" className={`go ${sp ? 'run' : ''}`} onClick={() => { sfx.click(); setSpeed(sp ? 0 : S.ui.last); }} aria-label={sp ? 'Pause' : 'Play'}><Icon n={sp ? 'pause' : 'play'} s={30} /></button><div className="speeds" role="radiogroup" aria-label="Speed">{([1, 2, 3] as const).map((n) => <button type="button" key={n} role="radio" aria-checked={sp === n} className={sp === n ? 'on' : ''} onClick={() => { sfx.click(); setSpeed(n); }} aria-label={`Speed ${n}`}>{'›'.repeat(n)}</button>)}</div></div></nav>;
}
function Placing({ g }: { g: Game }) {
  const p = S.ui.placing!, d = BUILDINGS[p.b], up = p.sy > 170;
  return <><div className="placing"><b>{p.move ? 'Move the' : 'Place the'} {d.name.toLowerCase()}</b><span>Click to {p.move ? 'move' : 'build'}{d.lake ? ' on the lake shore' : ''}</span>{!d.lake && d.w !== d.d && <Btn on={() => campus?.turnGhost()}><Icon n="turn" s={18} /> Turn (R)</Btn>}<Btn on={() => ui({ placing: null })}>Cancel</Btn></div>
    {(p.why || p.helps.length > 0) && <div className={`ghosttip ${p.ok ? 'good' : 'bad'}`} style={{ left: p.sx, top: up ? p.sy - 30 : p.sy + 90 }}>{p.why ?? `Works with the ${[...new Set(p.helps)].slice(0, 2).join(' and ').toLowerCase()}`}</div>}{g && null}</>;
}
function Toasts({ g }: { g: Game }) {
  const [now, setNow] = useState<Toast[]>([]), seen = useRef(g.toasts.at(-1)?.id ?? 0), who = useRef(g);
  if (who.current !== g) { who.current = g; seen.current = g.toasts.at(-1)?.id ?? 0; }
  const last = g.toasts.at(-1)?.id;
  useEffect(() => { const add = g.toasts.filter((t) => t.id > seen.current); if (!add.length) return; seen.current = add.at(-1)!.id; if (add.some((t) => t.tone === 'good')) sfx.good(); else if (add.some((t) => t.tone === 'bad')) sfx.bad(); setNow((x) => [...x, ...add].slice(-4)); add.forEach((t) => setTimeout(() => setNow((x) => x.filter((q) => q.id !== t.id)), 7000)); }, [last]); // eslint-disable-line
  return <div className="toasts" aria-live="polite">{now.map((t) => { const a = g.athletes.find((x) => x.id === t.ath); return <button type="button" key={t.id} className={t.tone} onClick={() => { setNow((x) => x.filter((q) => q.id !== t.id)); if (a) ui({ panel: { k: 'athlete', id: a.id } }); }}>{a && <AFace g={g} a={a} s={40} />}<span>{t.text}</span></button>; })}</div>;
}
function Menu({ g }: { g: Game }) {
  const [m, setM] = useState(isMuted()), [msg, setMsg] = useState(''), file = useRef<HTMLInputElement>(null);
  const out = () => { const u = URL.createObjectURL(new Blob([JSON.stringify(g)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `world-of-sport-${g.nat}-${yearOf(g)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); };
  return <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) ui({ menu: false }); }}><div className="modal small" role="dialog" aria-modal="true" aria-label="Menu"><h2>Paused</h2><div className="mbody menu"><Btn kind="main" on={() => ui({ menu: false })}>Back to the campus</Btn><Btn on={() => { setMuted(!m); setM(!m); }}><Icon n={m ? 'mute' : 'sound'} s={20} /> Sound {m ? 'off' : 'on'}</Btn><Btn on={out}>Save a copy to a file</Btn><Btn on={() => file.current?.click()}>Load a file</Btn><input ref={file} type="file" accept=".json" hidden onChange={async (e) => { const t = await e.target.files?.[0]?.text(), q = t ? readSave(t) : null; if (q) begin(q); else setMsg('That file is not a World of Sport save.'); }} /><Btn on={() => { void saveNow().then((ok) => { if (ok) ui({ screen: 'start', menu: false, speed: 0, panel: null }); else setMsg('The browser refused to save. Save a copy to a file first.'); }); }}>Quit to the title</Btn>{msg && <p className="note bad" role="alert">{msg}</p>}</div>
    <p className="hint">The game saves by itself. Drag to move, right-drag to turn, scroll to zoom. Space pauses, 1 to 3 set the speed, B builds.</p></div></div>;
}
