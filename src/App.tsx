import { canLearn } from './sim/powers';
import { saveFile } from './install';
import { useEffect, useRef, useState } from 'react';
import { BUILDINGS } from './data/buildings';
import { natName } from './data/countries';
import { gamesT, hostOf, isWar } from './data/methods';
import { SPORTS } from './data/sports';
import * as G from './sim/game';
import type { Game, Toast } from './sim/types';
import { MONTHS, monthOf, yearOf } from './sim/world';
import { Version } from './ui/version';
import { lookQuietly, news } from './version';
import { S, act, begin, bump, monthPart, readSave, running, saveChecked, saveClosing, saveNow, setSpeed, skipAhead, tick, ui, useStore, waking, type Brush, type Panel } from './store';
import { Campus, type GhostInfo } from './three/campus';
import { live } from './three/live';
import { freshStart, mayRetry, noteRetry } from './three/health';
import { lighter, measure, quality, setQuality, type Quality } from './three/quality';
import { todo } from './sim/story';
import { VOLUMES, ambience, isMuted, setMuted, setVolume, sfx, volume } from './audio';
import { Bench, Bubbles, LENS, WorkBar } from './ui/bubbles';
import { carryFrom } from './ui/carry';
import { loadPeople, whenPeople } from './three/people';
import { AFace, Btn, Coin, Flag, Icon, Seg, outlook } from './ui/bits';
import { GamesView } from './ui/games';
import { ModalView } from './ui/modals';
import { PanelView } from './ui/panels';
import { Start } from './ui/start';
import { PLACES, openPlace, placeOf, waits } from './ui/side';
import { Lines } from './ui/scenes';
import { keepStars, takeStars, withStars } from './progress';

let campus: Campus | null = null, view: Campus['spot'] | null = null;
export function App() {
  const s = useStore(), g = s.g, cv = useRef<HTMLCanvasElement>(null), [flat, setFlat] = useState(false), [stand, setStand] = useState(0), [gone, setGone] = useState<'' | 'again' | 'ask'>(''), [hover, setHover] = useState<{ text: string; sx: number; sy: number } | null>(null);
  useEffect(() => {
    let c: Campus; try { c = new Campus(cv.current!, {
      pick: (k, id) => { if (S.ui.screen !== 'play') return; if (k === 'none') return ui({ panel: null, work: null }); if (k === 'athlete' && id < 0) id = S.g!.athletes.find((a) => a.team)?.id ?? 0; sfx.click(); ui({ panel: { k, id } as Panel, work: null }); },
      ghost: (i: GhostInfo | null) => { const p = S.ui.placing; if (p && i) { Object.assign(p, i); bump(); } },
      lift: (id) => { const b = S.g?.buildings.find((q) => q.id === id); if (!b || S.ui.screen !== 'play' || S.ui.panel || S.g!.modals.length || BUILDINGS[b.b].brush || b.wip > 0) return false; sfx.click(); ui({ placing: { b: b.b, move: id, ok: true, why: null, helps: [] }, panel: null }); return true; },
      grab: (id, pointer, x, y) => { const a = S.g?.athletes.find((q) => q.id === id); if (!a || a.team || S.ui.screen !== 'play' || S.g!.modals.length || S.ui.placing || S.ui.brush !== null) return false; carryFrom(id, pointer, x, y); return true; },
      paint: (l) => { const w = S.ui.brush; if (w === null) return; const n = act((q) => l.filter(([x, z]) => G.paint(q, w, x, z)).length); if (n) sfx.click(); },
      place: (x, z, r) => { const p = S.ui.placing; if (!p) return; const e = act((q) => (p.move ? G.moveBuilding(q, p.move, x, z, r) : G.build(q, p.b, x, z, r))); if (e) { sfx.bad(); return ui({ placing: { ...p, why: e, ok: false } }); } sfx.build(); ui({ placing: null }); },
      cancel: () => ui({ placing: null, brush: null }), hover: setHover,
    }); } catch (e) { if (stand && mayRetry()) { noteRetry('refused'); const w = window.setTimeout(() => setStand((n) => n + 1), 1500); return () => clearTimeout(w); } if (stand) return setGone('ask'); console.warn('No 3D here:', e); live.flat = true; setFlat(true); }
    campus = c! ?? null; live.campus = campus; live.stand = stand; if (campus && view) campus.view(view, true); if (campus) setGone(''); if (import.meta.env.DEV) Object.assign(window, { campus, S, begin }); let raf = 0, t0 = performance.now(), drift = 0, since = 0, redo = false;
    const loop = (t: number) => { raf = requestAnimationFrame(loop); const real = (t - t0) / 1000, dt = Math.min(0.05, real), c = campus; t0 = t; tick(dt); ambience(dt, S.ui.screen === 'play' && !!S.g && !S.g.games && !S.g.modals.length && S.ui.speed < 3); if (c && S.g && !S.g.games) { measure(real); if (S.ui.screen === 'start') { drift += dt; c.view({ yaw: 0.35 + Math.sin(drift * 0.05) * 0.3, x: 52, z: 54, dist: 118, pitch: 0.55 }); } if (!c.lost) try { c.frame(dt, S.ui.screen === 'start' || running() || !S.ui.speed); } catch (e) { console.error(e); c.lost = `fault: ${(e as Error).message}`; }
        // the tablet took the picture away: draw all of it again, a step lighter if it happens twice in a row
        if (c.lost && !since) { since = t; view = c.spot; if (mayRetry()) { if (noteRetry(c.lost)) lighter(); redo = true; setGone('again'); } else setGone('ask'); } else if (redo && t - since > 250) { redo = false; setStand((n) => n + 1); } } }; raf = requestAnimationFrame(loop);
    const awake = () => { if (document.visibilityState === 'visible') campus?.wake(); }; document.addEventListener('visibilitychange', awake);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', awake); campus?.dispose(); campus = live.campus = null; };
  }, [stand]);
  useEffect(() => {
    const save = () => { if (document.visibilityState === 'hidden') saveClosing(); else { void waking(); lookQuietly(); } }, shown = (e: PageTransitionEvent) => { if (e.persisted) void waking(); }; document.addEventListener('visibilitychange', save); document.addEventListener('freeze', saveClosing); window.addEventListener('pagehide', saveClosing); window.addEventListener('pageshow', shown); lookQuietly();
    // fingers and mice can both be there: follow whichever was used last
    const way = (e: PointerEvent) => { const t = e.pointerType === 'touch'; if (t !== S.ui.touch) ui({ touch: t }); }; window.addEventListener('pointerdown', way, true);
    return () => { window.removeEventListener('pointerdown', way, true); document.removeEventListener('visibilitychange', save); document.removeEventListener('freeze', saveClosing); window.removeEventListener('pagehide', saveClosing); window.removeEventListener('pageshow', shown); };
  }, []);
  const [, arrived] = useState(0); useEffect(() => { loadPeople(); return whenPeople(() => arrived(1)); }, []);
  useEffect(() => { if (g && campus && !g.games) campus.sync(g); });
  const pl = s.ui.placing, pk = pl ? `${pl.b}${pl.move ?? ''}` : ''; useEffect(() => { if (pl) campus?.startGhost(pl.b, pl.move, pl.move ? g?.buildings.find((b) => b.id === pl.move)?.r : 0); else campus?.stopGhost(); }, [pk, stand]); // eslint-disable-line
  const p = s.ui.panel, sel = p?.k === 'building' || p?.k === 'athlete' ? `${p.k}${p.id}` : ''; useEffect(() => { campus?.select(p?.k === 'building' || p?.k === 'athlete' ? { kind: p.k, id: p.id } : null); }, [sel, stand]); // eslint-disable-line
  useEffect(() => { if (s.ui.screen === 'play') campus?.home(); }, [s.ui.screen, g?.seed]);
  const away = !!g?.games; useEffect(() => { if (away) campus?.nap(); }, [away, stand]);
  const br = s.ui.brush; useEffect(() => { campus?.setBrush(br !== null); }, [br !== null, g?.land, stand]); // eslint-disable-line
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (S.ui.screen !== 'play' || !S.g || S.g.games || /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === 'Escape') { if (S.ui.placing || S.ui.brush !== null) ui({ placing: null, brush: null }); else if (S.ui.menu) ui({ menu: false }); else if (S.ui.panel) ui({ panel: null }); else if (!S.g.modals.length) ui({ menu: true }); return; }
      if (S.g.modals.length || S.ui.menu) return;
      if (e.key === ' ') { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); setSpeed(S.ui.speed ? 0 : S.ui.last); } else if (['1', '2', '3'].includes(e.key)) setSpeed(+e.key as 1); else { const q = ({ b: 'build', o: 'office', t: 'trials', c: 'coaches' } as Record<string, string>)[e.key.toLowerCase()]; if (q) ui({ panel: S.ui.panel?.k === q ? null : ({ k: q } as Panel), placing: null, brush: null }); else if (e.key.toLowerCase() === 'n') skipAhead(); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  // a star that can no longer be lost is written down at once
  useEffect(() => { if (S.ui.screen === 'play' && g?.sc?.grade) keepStars(g.sc.id, g.sc.grade); }, [g?.sc?.grade, g?.sc?.id]);
  const play = s.ui.screen === 'play' && g;
  return <div className={`app ${s.ui.touch ? 'touch' : ''}`}><canvas key={stand} ref={cv} className={`campus ${play ? 'playing' : ''}`} aria-label="Your sports campus" style={{ visibility: play && g.games ? 'hidden' : 'visible' }} />
    {gone === 'again' && !g?.games && <p className="noview" role="status">Drawing the campus again...</p>}
    {gone === 'ask' && !g?.games && !(play && g.modals.length) && <div className="noview"><p>The tablet stopped the 3D picture. Your game is fine.</p><Btn kind="main" on={() => { freshStart(); lighter(); setStand((n) => n + 1); }}>Draw it again</Btn></div>}
    {flat && <p className="noview">This browser cannot draw 3D. The game still works: use the buttons below.</p>}
    {!play && <Start />}
    {play && !g.games && <>{!flat && !pl && !g.modals.length && <Bubbles g={g} />}<Top g={g} /><Goal g={g} />{!pl && br === null && !s.ui.work && !g.modals.length && <Bench g={g} />}{!pl && br === null && !p && s.ui.work && !g.modals.length && <WorkBar g={g} />}<Dock g={g} />{!pl && br === null && <PanelView g={g} />}{pl && <Placing g={g} flat={flat} />}{br !== null && <Painting g={g} />}{!flat && !p && !s.ui.carry && <Zoom />}{s.ui.unsaved && <button type="button" className="unsaved" role="alert" onClick={() => ui({ menu: true })}>The browser is not saving your game. Save a copy to a file.</button>}{news.next && !s.ui.menu && !g.modals.length && <button type="button" className="newer" onClick={() => ui({ menu: true })}>New version ready</button>}{hover && !pl && !g.modals.length && <div className="tip" style={{ left: hover.sx + 14, top: hover.sy + 12 }}>{hover.text}</div>}<Toasts g={g} /><ModalView g={g} />{s.ui.menu && <Menu g={g} />}</>}
    {play && g.games && <GamesView key={g.games.name} g={g} />}
    <div className="upright"><b>Turn the tablet sideways</b><span>World of Sport needs the width.</span></div></div>;
}

// ---------- the scoreboard ----------
function Top({ g }: { g: Game }) {
  const y = yearOf(g), m = monthOf(g), L = G.ledger(g), from = g.from > g.next - 4 ? (g.from - 1893) * 12 : gamesT(g.next - 4), start = 1893 + Math.floor(from / 12), to = gamesT(g.next), left = to - g.t, bar = useRef<HTMLElement>(null), h = hostOf(g.next), war = isWar(y, m);
  useEffect(() => { let r = 0; const f = () => { if (bar.current) bar.current.style.left = `${Math.min(100, ((g.t + monthPart() - from) / (to - from)) * 100)}%`; r = requestAnimationFrame(f); }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r); }, [g, from, to]);
  const yrs: number[] = []; for (let q = start + 1; (q - 1893) * 12 <= to; q++) yrs.push(q);
  return <header className="top"><span className="nat"><Flag c={g.nat} w={40} /><b>{natName(g.nat, y)}</b></span>
    <span className="date" aria-label={`${MONTHS[m]} ${y}`}><span className="plate mo">{MONTHS[m].slice(0, 3)}</span>{String(y).split('').map((d, i) => <span key={i} className="plate">{d}</span>)}</span>
    <div className="lane" title={`The ${g.next} Games in ${h.city}`}><div className="track">{yrs.map((q) => <i key={q} style={{ left: `${(((q - 1893) * 12 - from) / (to - from)) * 100}%` }}><small>{q}</small></i>)}<b ref={bar} className="run" /></div></div>
    <span className="host"><Flag c={h.nat} w={30} /><span><b>{h.city}</b><small>{war ? 'War' : left <= 0 ? 'Now' : left < 12 ? `${left} month${left === 1 ? '' : 's'} to go` : `${Math.floor(left / 12)} year${left >= 24 ? 's' : ''}${left % 12 ? ` ${left % 12} mo` : ''} to go`}</small></span></span>
    <button type="button" className="fund" onClick={() => { sfx.click(); ui({ panel: { k: 'money' } }); }}><b><Coin v={g.money} /></b><small className={L.net < 0 ? 'neg' : ''}><Coin v={L.net} plus /> a month</small></button>{!!g.trip && <button type="button" className="fund kept" title="Kept aside for the trip" onClick={() => { sfx.click(); ui({ panel: { k: 'money' } }); }}><b><Icon n="lock" s={16} />{Math.round(g.trip)}</b><small>for the trip</small></button>}
    {!G.inShort(g) && <button type="button" className="fund stand" title="Trust learns powers. Fame uses them." onClick={() => { sfx.click(); ui({ panel: { k: 'powers' } }); }}><span><small>Trust</small><b>{Math.round(g.trust)}</b></span><span><small>Fame</small><b>{Math.round(g.fame)}</b></span>{canLearn(g).length > 0 && <i className="dot" title="A new power can be learnt" />}</button>}
    <button type="button" className="ib" onClick={() => ui({ menu: true })} aria-label="Menu"><Icon n="menu" /></button></header>;
}
/** The one thing to aim for, and in the first years, what to do next. */
function Goal({ g }: { g: Game }) {
  const held = Object.keys(g.trialLog).length > 0, trial = g.jobs.some((j) => j.k === 'trial'), star = [...g.athletes].sort((a, b) => outlook(g, b).d - outlook(g, a).d)[0], first = !g.history.length && (g.next === 1896 || !!g.sc), has = (b: string) => g.buildings.some((q) => q.b === b);
  const open = g.pact.sports.find((s) => has(SPORTS[s].home)), lack = g.pact.sports.find((s) => !has(SPORTS[s].home)), sp = open ?? lack ?? 'athletics', home = SPORTS[sp].home, venue = BUILDINGS[home].name.toLowerCase(), at = g.buildings.find((b) => b.b === home), n = G.peopleOf(g), nat = g.nats.length > 0 || g.natLog.length > 0, room = G.placesLeft(g) > 0, wait = g.wanted.find((w) => { const y = G.signWhy(g, w.p); return !y || (y.k === 'venue' && g.pact.sports.includes(w.p.a.sport)); })?.p;
  // everybody who could have a coach has one, or every coach is full
  const alone = g.athletes.some((a) => !a.team && a.coach === undefined) && g.coaches.some((c) => G.usedBy(g, c) < G.roomOf(c));
  const steps: Array<[string, boolean, Panel]> = [
    [`Build the ${venue}`, !!at, { k: 'build', tab: 'venue' }],
    [`Draw a road from the gate to the ${venue}`, !!at && (at.b === 'gym' || G.linked(g, at)), { k: 'building', id: at?.id ?? 0 }],
    [`Press play: the ${venue} will be ready soon`, !!at?.lv, null],
    ...(wait ? [G.signWhy(g, wait) ? (has(SPORTS[wait.a.sport].home) ? [`${wait.a.name} joins when the ${BUILDINGS[SPORTS[wait.a.sport].home].name.toLowerCase()} can be used`, false, null] : [`${wait.a.name} would join you: build the ${BUILDINGS[SPORTS[wait.a.sport].home].name.toLowerCase()}`, false, { k: 'build', tab: 'venue' }]) : [`${wait.a.name} is waiting to join`, false, { k: 'trials' }]] as Array<[string, boolean, Panel]> : []),
    ...(n ? [] : [['Plan your first trials', trial || held, { k: 'trials' }], ['Press play until the day of the trials', held, null], ['Sign somebody: hold more trials', false, { k: 'trials' }]] as Array<[string, boolean, Panel]>),
    [star ? `Pull ${star.name} onto a building to train` : 'Hold trials for another event', !!star && g.tips.includes('train'), star ? { k: 'athlete', id: star.id, tab: 'training' } : { k: 'trials' }],
    ['Hire a coach who suits your athletes', g.coaches.length > 0, { k: 'coaches', tab: 'hire' }],
    ['Give every athlete a coach', !alone, { k: 'coaches' }],
    ['Organise your national championships', nat, { k: 'nationals', sport: star?.sport }],
    ...(room ? (held || trial || !n ? [['Build a residence for people from far away', has('dorm'), { k: 'build', tab: 'support' }], ['Fill your last places: invite the whole country', false, { k: 'trials' }]] : [[`Hold trials: ${G.placesLeft(g)} place${G.placesLeft(g) > 1 ? 's' : ''} left`, false, { k: 'trials' }]]) as Array<[string, boolean, Panel]> : []),
  ], now = steps.find((x) => !x[1]);
  const next = first ? null : todo(g).find((x) => x.tone === 'bad' || x.tone === 'warn' || x.go.k === 'powers');
  useEffect(() => { if (first && S.ui.panel?.k === 'athlete' && S.ui.panel.tab === 'training' && !g.tips.includes('train')) act((x) => { x.tips.push('train'); }); });
  if (g.modals.length) return null;
  return <div className="goal"><small>{phase(g)}</small>{g.sc && !g.sc.end ? <><b>{G.sceneNow(g)?.name}</b><Lines g={g} /></> : <b>{g.goal?.text}</b>}<button type="button" className="lim" onClick={() => { sfx.click(); ui({ panel: { k: 'office', tab: 'pact' } }); }}><Icon n="squad" s={18} /> {n} of {g.pact.places} athletes, {g.pact.sports.length} of {g.pact.max} sports</button>{first && now && <button type="button" onClick={() => { sfx.click(); if (now[2]) ui({ panel: now[2] }); else setSpeed(2); }}><span><Icon n="play" s={16} /></span>{now[0]}</button>}{next && <button type="button" className="alert" onClick={() => { sfx.click(); ui({ panel: next.go as unknown as Panel }); }}><span>!</span>{next.t}</button>}</div>;
}
/** Where we are in the four years. */
function phase(g: Game): string {
  const m = G.monthsToGames(g); return m <= 2 ? `${g.next}: the Games are here` : m <= 12 ? `${g.next}: the year of the Games` : m <= 24 ? `${g.next}: earn the places` : m <= 36 ? `${g.next}: compete and compare` : `${g.next}: build and recruit`;
}
function Dock({ g }: { g: Game }) {
  const cur = placeOf(S.ui.panel?.k)?.id, sp = S.ui.speed;
  // a dot means: something here is waiting for you
  const jobs = todo(g), dot = (waits.dot = { office: jobs.some((x) => x.tone === 'bad') && 'Something is wrong', coaches: g.athletes.length > 0 && g.athletes.some((a) => a.coach === undefined) && g.coaches.some((c) => G.usedBy(g, c) < G.roomOf(c)) && 'Someone has no coach', trials: g.wanted.some((w) => !G.signWhy(g, w.p)) ? 'Someone is ready to join' : !g.jobs.length && G.placesLeft(g) > 0 && g.t - Math.max(-6, ...Object.values(g.trialLog)) > 20 && 'No trials for a long time', research: G.canStudy(g) && !g.study.length && G.projects(g).some((m) => !G.studyWhy(g, m)) && 'Nobody is researching' } as typeof waits.dot);
  return <nav className="dock"><div className="tabs">{PLACES.map((q) => { const hit = q.tabs.find((t) => dot[t[0]]); return <button type="button" key={q.id} className={cur === q.id ? 'on' : ''} aria-pressed={cur === q.id} onClick={() => { sfx.click(); if (cur === q.id) ui({ panel: null }); else openPlace(q, hit?.[0]); }}><Icon n={q.icon} s={28} />{q.name}{hit && <i className="dot" title={dot[hit[0]] as string} />}</button>; })}</div>
    <div className="time"><button type="button" className={`go ${sp ? 'going' : ''}`} onClick={() => { sfx.click(); setSpeed(sp ? 0 : S.ui.last); }} aria-label={sp ? 'Pause' : 'Play'}><Icon n={sp ? 'pause' : 'play'} s={30} /></button><div className="speeds" role="radiogroup" aria-label="Speed">{([1, 2, 3] as const).map((n) => <button type="button" key={n} role="radio" aria-checked={sp === n} className={sp === n ? 'on' : ''} onClick={() => { sfx.click(); setSpeed(n); }} aria-label={`Speed ${n}`}>{'›'.repeat(n)}</button>)}<button type="button" onClick={() => { sfx.click(); skipAhead(); }} aria-label="Straight to the next decision" title="Straight to the next decision (N)"><Icon n="next" s={24} /></button></div></div></nav>;
}
/** The bar under the building that is being placed: big enough for thumbs, and it never moves. */
function Placing({ g, flat }: { g: Game; flat: boolean }) {
  const p = S.ui.placing!, d = BUILDINGS[p.b], touch = S.ui.touch, name = d.name.toLowerCase(), tip = useRef<HTMLDivElement>(null), move = !!p.move;
  useEffect(() => { let r = 0; const f = () => { const q = campus?.ghostAt(); if (tip.current && q) tip.current.style.transform = `translate(calc(${q.x}px - 50%), ${Math.max(84, q.y - 40)}px)`; r = requestAnimationFrame(f); }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r); }, []);
  const auto = () => { const q = G.autoSpot(g, p.b, p.move); if (!q) return sfx.bad(); const e = act((x) => (p.move ? G.moveBuilding(x, p.move, ...q) : G.build(x, p.b, ...q))); if (e) { sfx.bad(); return; } sfx.build(); ui({ placing: null }); };
  return <><div className="placing"><span className="who"><b>{move ? 'Move the' : 'Place the'} {name}</b>{!flat && <small>{d.lake ? 'It goes on the lake shore. ' : ''}{touch ? 'One finger moves it, two move the map' : 'Click where you want it'}</small>}</span>{!d.lake && d.w !== d.d && !flat && <Btn on={() => campus?.turnGhost()}><Icon n="turn" s={20} /> Turn</Btn>}{flat && <Btn kind="main" sound={null} on={auto}>Choose a spot</Btn>}{!flat && p.why === 'Something is already here' && <Btn cls="big" on={() => campus?.freeSpot()}>Nearest free spot</Btn>}{!flat && p.why !== 'Something is already here' && <Btn kind="main" cls="big" sound={null} off={!p.ok} on={() => campus?.confirmGhost()}><Icon n="check" s={22} /> {move ? 'Leave it here' : <>Build <Coin v={G.placeCost(g, p.b)} /></>}</Btn>}<Btn on={() => ui({ placing: null })}>Cancel</Btn></div>
    {!flat && (p.why || p.helps.length > 0) && <div ref={tip} className={`ghosttip ${p.ok ? 'good' : 'bad'}`}>{p.why ?? `Works with the ${[...new Set(p.helps)].slice(0, 2).join(' and ').toLowerCase()}`}</div>}</>;
}
const BRUSHES: Array<[Brush, string, string]> = [[0, 'Gravel path', 'path'], [1, 'Paved road', 'road'], ['tree', 'Trees', 'tree'], ['hedge', 'Hedge', 'hedge'], ['flowers', 'Flowers', 'flower'], ['bench', 'Bench', 'bench'], ['lamp', 'Lamps', 'lamp'], ['flags', 'Flags', 'flag'], ['wipe', 'Eraser', 'wipe']];
/** Roads, trees and the like: choose one and draw. */
function Painting({ g }: { g: Game }) {
  const b = S.ui.brush!, cost = (k: Brush) => (k === 'wipe' ? 0 : typeof k === 'number' ? G.roadCost(k) : G.placeCost(g, k));
  return <div className="placing paint"><div className="brushes" role="radiogroup" aria-label="What to draw">{BRUSHES.map(([k, n, i]) => <button type="button" key={n} role="radio" aria-checked={b === k} className={b === k ? 'on' : ''} onClick={() => { sfx.click(); ui({ brush: k }); }}><Icon n={i} s={26} /><b>{n}</b><small>{k === 'wipe' ? 'Full refund' : <Coin v={cost(k)} />}</small></button>)}</div><Btn kind="main" cls="big" on={() => ui({ brush: null })}>Done</Btn></div>;
}
const Zoom = () => <><div className="zoom"><button type="button" aria-label="Map views" title="Map views" aria-pressed={!!S.ui.lens} className={S.ui.lens ? 'on' : ''} onClick={() => { sfx.click(); ui({ lens: S.ui.lens ? null : 'room' }); }}><Icon n="map" s={24} /></button>{([['plus', 'Closer', () => campus?.zoom(0.72)], ['minus', 'Further away', () => campus?.zoom(1.38)], ['turn', 'Turn the view', () => campus?.spin(Math.PI / 4)], ['home', 'Back to the middle', () => campus?.home()]] as Array<[string, string, () => void]>).map(([i, n, f]) => <button type="button" key={i} aria-label={n} title={n} onClick={f}><Icon n={i} s={24} /></button>)}</div>{S.ui.lens && <div className="lensbar" role="radiogroup" aria-label="Map view">{LENS.map(([k, n]) => <button type="button" key={k} role="radio" aria-checked={S.ui.lens === k} className={S.ui.lens === k ? 'on' : ''} onClick={() => { sfx.click(); ui({ lens: k }); }}>{n}</button>)}<button type="button" aria-label="Close the map view" onClick={() => ui({ lens: null })}><Icon n="close" s={18} /></button><small>{LENS.find((x) => x[0] === S.ui.lens)![2]}</small></div>}</>;
function Toasts({ g }: { g: Game }) {
  const [now, setNow] = useState<Toast[]>([]), seen = useRef(g.toasts.at(-1)?.id ?? 0), who = useRef(g);
  if (who.current !== g) { who.current = g; seen.current = g.toasts.at(-1)?.id ?? 0; }
  const last = g.toasts.at(-1)?.id;
  useEffect(() => { const add = g.toasts.filter((t) => t.id > seen.current); if (!add.length) return; seen.current = add.at(-1)!.id; if (add.some((t) => t.tone === 'good')) sfx.good(); else if (add.some((t) => t.tone === 'bad')) sfx.bad(); setNow((x) => [...x, ...add].slice(S.ui.speed === 3 ? -2 : -3)); add.forEach((t) => setTimeout(() => setNow((x) => x.filter((q) => q.id !== t.id)), 7000)); }, [last]); // eslint-disable-line
  return <div className="toasts" aria-live="polite">{now.map((t) => { const a = g.athletes.find((x) => x.id === t.ath); return <button type="button" key={t.id} className={t.tone} onClick={() => { setNow((x) => x.filter((q) => q.id !== t.id)); if (a) ui({ panel: { k: 'athlete', id: a.id } }); }}>{a && <AFace g={g} a={a} s={40} />}<span>{t.text}</span></button>; })}</div>;
}
function Menu({ g }: { g: Game }) {
  const [m, setM] = useState(isMuted()), [q, setQ] = useState<Quality>(quality()), [msg, setMsg] = useState(''), [seen, setSeen] = useState(''), s = useStore(), file = useRef<HTMLInputElement>(null);
  const clock = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const out = () => void saveFile(withStars(JSON.stringify(g)), `world-of-sport-${g.nat}-${yearOf(g)}`);
  return <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) ui({ menu: false }); }}><div className="modal small pause" role="dialog" aria-modal="true" aria-label="Menu"><h2>Paused</h2><div className="mbody menu"><Btn kind="main" on={() => ui({ menu: false })}>Back to the campus</Btn><div className="two"><div><Btn on={() => { setMuted(!m); setM(!m); }}><Icon n={m ? 'mute' : 'sound'} s={20} /> Sound {m ? 'off' : 'on'}</Btn>
    {!m && <ul className="vols">{VOLUMES.map(([k, n]) => <li key={k}><label>{n}<input type="range" min={0} max={100} defaultValue={Math.round(volume(k) * 100)} onChange={(e) => setVolume(k, +e.target.value / 100)} onPointerUp={() => (k === 'crowd' ? sfx.crowd() : sfx.click())} /></label></li>)}</ul>}
    <div className="pic"><small>Picture</small><Seg label="Picture quality" v={q} set={(v) => { setQuality(v); setQ(v); }} opts={[{ v: 'auto' as Quality, l: 'Automatic' }, { v: 'high' as Quality, l: 'Sharp' }, { v: 'low' as Quality, l: 'Fast' }]} /></div></div><div><Btn on={() => { setMsg(''); setSeen('Saving...'); void saveChecked().then((ok) => { setSeen(ok ? 'Saved and checked just now' : ''); if (!ok) setMsg('The browser refused to save. Save a copy to a file.'); }); }}>Save now</Btn><p className="saved" role="status">{seen || (s.ui.savedAt ? `Saved at ${clock(s.ui.savedAt)}, slot ${s.ui.slot}` : 'Not saved yet')}</p><Btn on={out}>Save a copy to a file</Btn><Btn on={() => file.current?.click()}>Load a file here</Btn><input ref={file} type="file" accept=".json" hidden onChange={async (e) => { const t = await e.target.files?.[0]?.text(), r = t ? readSave(t) : null; if (r?.ok) begin(takeStars(r.g), S.ui.slot); else setMsg(r?.why === 'newer' ? 'That file was made by a newer version of the game. Close the game, open it again and retry.' : 'That file is not a World of Sport save, or it is damaged.'); }} /><Btn on={() => { void saveNow().then((ok) => { if (ok) ui({ screen: 'start', menu: false, speed: 0, panel: null }); else setMsg('The browser refused to save. Save a copy to a file first.'); }); }}>Quit to the title</Btn>{msg && <p className="note bad" role="alert">{msg}</p>}<Version playing /></div></div></div>
    <p className="hint">The game saves by itself after every change. {S.ui.touch ? 'Drag to move, pinch to zoom, twist two fingers to turn. Hold a building to pick it up.' : 'Drag to move, right-drag to turn, scroll to zoom. Hold a building to pick it up. Space pauses, 1 to 3 set the speed, N goes to the next decision, B builds.'}</p></div></div>;
}
