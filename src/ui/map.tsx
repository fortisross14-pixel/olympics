import { useEffect, useRef, useState } from 'react';
import { country } from '../data/countries';
import { CAMPAIGNS, sceneOf, type Scene } from '../data/scenes';
import { GATES, campOpen, lockOf, lockText, nextUp, starsOf, type Stars } from '../sim/ladder';
import type { Game } from '../sim/types';
import { MONTHS, monthOf, yearOf } from '../sim/world';
import { S } from '../store';
import type { Atlas } from '../three/atlas';
import { live } from '../three/live';
import { sfx } from '../audio';
import type { Found, Slot } from '../save';
import { Btn, Flag, Icon } from './bits';
import { Rate } from './scenes';

type Shelf = Array<Found<Game> | null>;
const PANEL = 372, HEAD = 92, GAP = { x: 80, y: 84 };
/** Move the pins apart until none covers another, staying as near to their places as they can. */
function spread(at: Array<{ x: number; y: number }>, pin: Array<[number, number]>, w: number, h: number): Array<{ x: number; y: number }> {
  const l = at.map((p, i) => ({ x: p.x + pin[i][0], y: p.y + pin[i][1] })), home = l.map((p) => ({ ...p })), N = 160;
  for (let k = 0; k < N; k++) { const pull = 0.06 * (1 - k / N); l.forEach((p, i) => { p.x += (home[i].x - p.x) * pull; p.y += (home[i].y - p.y) * pull; });
    for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const dx = l[i].x - l[j].x, dy = l[i].y - l[j].y, ox = GAP.x - Math.abs(dx), oy = GAP.y - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; if (ox / GAP.x < oy / GAP.y) { const m = (ox / 2) * (dx < 0 ? -1 : 1); l[i].x += m; l[j].x -= m; } else { const m = (oy / 2) * (dy < 0 ? -1 : 1); l[i].y += m; l[j].y -= m; } }
    for (const p of l) { p.x = Math.max(46, Math.min(w - 42, p.x)); p.y = Math.max(HEAD + 46, Math.min(h - 48, p.y)); } }
  return l;
}
/** The campaign: a map with twelve levels, and the chosen one explained on the right. */
export function CampaignMap({ got, shelf, back, home, go, resume }: { got: Stars; shelf: Shelf; back: () => void; /** to the list of saved games */ home: () => void; go: (s: Scene, slot: Slot, top: number) => void; resume: (n: Slot) => void }) {
  const cameFrom = S.ui.level, first = Math.max(0, CAMPAIGNS.findIndex((x) => x.stops.some((s) => s.id === cameFrom))), [c, setC] = useState(campOpen(got, first) ? first : 0), [i, setI] = useState(() => nextUp(got, campOpen(got, first) ? first : 0)), [sure, setSure] = useState(false), box = useRef<HTMLDivElement>(null);
  const C = CAMPAIGNS[c], s = sceneOf(C.stops[i].id)!, lock = lockOf(got, c, i), fresh = S.ui.opened, key = JSON.stringify(got);
  const atlas = useRef<Atlas | null>(null), lines = useRef<SVGSVGElement>(null), chosen = useRef(i); chosen.current = i;
  // the 3D scene may still be waking up, so ask again until it is there
  useEffect(() => { let t = 0; const show = () => { if (!live.campus) { t = window.setTimeout(show, 120); return; } atlas.current = live.campus.showMap({ region: CAMPAIGNS[c].v, got, right: PANEL, top: HEAD + 34 }); atlas.current?.choose(chosen.current); }; show(); return () => { clearTimeout(t); atlas.current = null; live.campus?.showMap(null); }; }, [c, key, live.stand]); // eslint-disable-line
  useEffect(() => { atlas.current?.choose(i); }, [i]);
  // pins float above their country and push each other aside, so every one can be tapped; a line shows where it belongs
  useEffect(() => { let r = 0; const f = () => { const q = atlas.current, el = box.current; r = requestAnimationFrame(f); if ((!q && !live.flat) || !el) return; const w = innerWidth, h = innerHeight, at = CAMPAIGNS[c].stops.map((_, n) => (q ? q.port(n, w, h) : { x: 120 + (n % 4) * ((w - PANEL - 240) / 3), y: 260 + Math.floor(n / 4) * ((h - 380) / 2) })), l = spread(at, CAMPAIGNS[c].stops.map((x) => x.pin), w - PANEL, h);
    [...(el.children as unknown as HTMLElement[])].forEach((n, k) => { if (l[k]) { n.style.visibility = 'visible'; n.style.transform = `translate(${l[k].x.toFixed(1)}px, ${l[k].y.toFixed(1)}px)`; } }); [...(lines.current?.children ?? [])].forEach((n, k) => { if (l[k]) { n.setAttribute('x1', at[k].x.toFixed(1)); n.setAttribute('y1', at[k].y.toFixed(1)); n.setAttribute('x2', l[k].x.toFixed(1)); n.setAttribute('y2', (l[k].y + 4).toFixed(1)); } }); }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r); }, [c]);
  const choose = (n: number) => { sfx.click(); setI(n); setSure(false); }, turn = (n: number) => { sfx.click(); setC(n); setI(nextUp(got, n)); setSure(false); };
  // a level that is still being played, and the place where a new one goes: over a finished level first, then a free slot
  const open = shelf.find((x) => x?.game?.sc?.id === s.id && !x.game.sc.end), done = shelf.find((x) => x?.game?.sc?.end && x.game.modals.some((m) => m.k === 'scene')), gap = shelf.findIndex((x) => !x), slot: { n: Slot; top: number } | null = open ? { n: open.slot, top: open.top } : done ? { n: done.slot, top: done.top } : gap >= 0 ? { n: (gap + 1) as Slot, top: 0 } : null, play = () => { if (slot) go(s, slot.n, slot.top); };
  return <main className="start atlas"><header><Btn cls="big" on={back}>Back</Btn>
    <div className="camps" role="tablist" aria-label="Campaigns">{CAMPAIGNS.map((x, n) => { const on = campOpen(got, n); return <button type="button" role="tab" key={x.v} aria-selected={n === c} disabled={!on} className={n === c ? 'on' : ''} onClick={() => turn(n)}><b>{!on && <Icon n="lock" s={17} />}{x.name}</b><small>{on ? <><Icon n="star" s={14} />{starsOf(got, n)} of 36</> : lockText({ k: 'camp' }, n, 0)}</small></button>; })}</div></header>
    <svg className="strings" ref={lines} aria-hidden="true">{C.stops.map((x) => <line key={x.id} />)}</svg>
    <div className="pins" ref={box}>{C.stops.map((x, n) => { const l = lockOf(got, c, n), sc = sceneOf(x.id)!, gate = GATES[n]; return <button type="button" key={x.id} aria-pressed={n === i} aria-label={`Level ${n + 1}, ${sc.name}${l ? ', locked' : `, ${got[x.id] ?? 0} of 3 stars`}`} className={`pin ${l ? 'shut' : got[x.id] ? 'won' : 'open'} ${n === i ? 'on' : ''} ${gate ? 'gate' : ''} ${fresh?.includes(x.id) ? 'new' : ''}`} onClick={() => choose(n)}><span className="tab"><i>{n + 1}</i>{l ? <Icon n="lock" s={20} /> : sc.any ? <Icon n="world" s={26} /> : <Flag c={sc.nat} w={38} />}</span>{l ? gate ? <em><Icon n="star" s={14} />{gate}</em> : null : <Rate n={got[x.id] ?? 0} s={16} />}</button>; })}</div>
    <section className="level" aria-live="polite"><small>Level {i + 1} of 12</small><h2>{s.name}</h2><p className="where">{s.any ? <Icon n="world" s={30} /> : <Flag c={s.nat} w={44} />}<b>{s.any ? 'Any country' : country(s.nat).name}</b>{s.from} to {s.last}</p>
      <ul className="asks">{s.goals.map((q) => <li key={q.grade}><Icon n="star" s={22} /><span>{q.text}</span></li>)}</ul>
      {got[s.id] ? <p className="best">Your best <Rate n={got[s.id]} s={24} /></p> : null}
      <div className="do">{lock ? <p className="shutwhy"><Icon n="lock" s={22} />{lockText(lock, c, i)}</p>
        : open?.game ? <>{sure ? <p className="note">This erases what you have played of it.</p> : <p className="hint">You are in {MONTHS[monthOf(open.game)]} {yearOf(open.game)}.</p>}{sure ? <><Btn kind="main" cls="big" sound={null} on={play}>Start again</Btn><Btn on={() => setSure(false)}>Keep it</Btn></> : <><Btn kind="main" cls="big" sound={null} on={() => resume(open.slot)}>Continue</Btn><Btn on={() => setSure(true)}>Start again</Btn></>}</>
        : slot ? <Btn kind="main" cls="big" sound={null} on={play}>{s.any ? 'Choose your country' : got[s.id] ? 'Play again' : 'Play'}</Btn>
        : <><p className="note bad">All three save slots are full.</p><Btn on={home}>Go to your games</Btn></>}</div></section></main>;
}
