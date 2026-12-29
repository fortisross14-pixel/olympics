import { useEffect, useMemo, useRef, useState } from 'react';
import { BUILDINGS, standardLevel } from '../data/buildings';
import { FAIR, soundOf, stateName, wears } from '../data/care';
import { SPORTS } from '../data/sports';
import { SIGN, TONE } from '../data/tones';
import { LOADS, blockOf, type BlockId } from '../data/training';
import { ahead, beds, boarders, choose, touching } from '../sim/athletes';
import * as G from '../sim/game';
import { bestAt, better, crowd, dropWhy, whereOf, worksAt, worksFor } from '../sim/place';
import type { Athlete, Building, Game, Load } from '../sim/types';
import { yearOf } from '../sim/world';
import { S, act, ui, type Panel } from '../store';
import { live } from '../three/live';
import { sfx } from '../audio';
import { AFace, Btn, Icon, outlook } from './bits';
import { pull } from './carry';
import { Beside } from './talent';
import { bondOn } from '../sim/bond';

export const WORK: Record<BlockId, string> = { all: 'w-all', str: 'b-lift', fit: 'w-fit', tech: 'b-target', race: 'b-run', rest: 'bed' };
/** How much good something does, as one to three arrows. */
export const Arrows = ({ n }: { n: 0 | 1 | 2 | 3 }) => <span className={`arrows a${n}`} aria-label={['No gain', 'Some gain', 'Good gain', 'Best gain'][n]}>{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>;
type Fly = { id: number; at: 'p' | 'b'; who: number; text: string; color: string };
let fly = 0;
/** What floats above the campus: a sign over every building, a face over whoever needs you, and the gains of the month. */
export function Bubbles({ g }: { g: Game }) {
  const box = useRef<HTMLDivElement>(null), c = S.ui.carry, [air, setAir] = useState<Fly[]>([]), last = useRef<{ g: Game; t: number; skill: Map<number, number>; money: number }>({ g, t: g.t, skill: new Map(), money: g.money });
  useEffect(() => { let r = 0; const f = () => { const q = live.campus, el = box.current; if (q && el) { const hide = q.visiting; el.style.visibility = hide ? 'hidden' : ''; if (!hide) for (const n of el.children as unknown as HTMLElement[]) { const id = +n.dataset.id!, p = n.dataset.at === 'b' ? q.roof(id) : q.over(id); if (!p || (n.dataset.at === 'p' && p.far > 125)) { n.style.display = 'none'; continue; } const s = Math.max(0.68, Math.min(1, 96 / p.far)); n.style.display = ''; n.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${s.toFixed(3)})`; } } r = requestAnimationFrame(f); }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r); }, []);
  // once a month: what everybody gained, and the money that came in
  useEffect(() => {
    const L = last.current, now = new Map(g.athletes.map((a) => [a.id, a.skill])); if (L.g !== g || g.t < L.t) { last.current = { g, t: g.t, skill: now, money: g.money }; return; } if (g.t === L.t) return;
    const out: Fly[] = []; if (S.ui.speed < 3) { for (const a of g.athletes) { const was = L.skill.get(a.id), up = was === undefined ? 0 : a.skill - was; if (Math.abs(up) >= 0.05 && out.length < 12) out.push({ id: ++fly, at: 'p', who: a.id, text: `${up > 0 ? '+' : '−'}${Math.abs(up).toFixed(1)}`, color: up > 0 ? blockOf(a.block).color : '#8a2413' }); } const hq = g.buildings.find((b) => b.b === 'hq'), net = Math.round(G.ledger(g).net); if (hq && net) out.push({ id: ++fly, at: 'b', who: hq.id, text: `${net > 0 ? '+' : '−'}${Math.abs(net)}`, color: net > 0 ? '#a87400' : '#8a2413' }); }
    last.current = { g, t: g.t, skill: now, money: g.money }; if (out.length) { setAir((x) => [...x, ...out].slice(-24)); const ids = new Set(out.map((x) => x.id)); setTimeout(() => setAir((x) => x.filter((q) => !ids.has(q.id))), 2100); }
  }, [g, g.t]);
  const who = c ? g.athletes.find((a) => a.id === c.id) : undefined, W = useMemo(() => (who ? worksFor(g, who) : null), [who, g.t]); // eslint-disable-line
  const std = standardLevel(yearOf(g)), houses = g.buildings.filter((b) => BUILDINGS[b.b].group !== 'looks'), bed = who && whereOf(g, { ...who, block: 'rest' });
  const busy = crowd(g), homes = new Map<number, number>(); for (const a of g.athletes) { const h = a.team ? undefined : G.homeFor(g, a); if (h) homes.set(h.id, (homes.get(h.id) ?? 0) + 1); }
  return <div className={`bubbles ${c ? 'carrying' : ''}`} ref={box}>
    {houses.map((b) => {
      const d = BUILDINGS[b.b];
      if (who && W) { const on = c!.over === b.id, w0 = bestAt(g, who, b, W), w = w0 === 'rest' && !on && b.id !== bed?.id ? null : w0, why = dropWhy(g, who, b); const mate = w && !why && w !== 'rest' ? bondOn(g, who, w) : null; return <div key={b.id} data-at="b" data-id={b.id} className={`bub offer ${w && !why ? 'yes' : 'no'} ${on ? 'on' : ''}`}><span className="pop" style={{ ['--tone' as string]: w && !why ? W[w].color : '#8a949a' }}><i className="ico"><Icon n={w && !why ? WORK[w] : SIGN[b.b]} s={26} /></i>{w && !why ? <em>{W[w].name}{w === 'rest' ? null : <Arrows n={W[w].arrows} />}</em> : on ? <em>{why}</em> : null}{mate?.who && mate.k >= 0.05 && <i className="mate"><AFace g={g} a={mate.who} s={on ? 46 : 36} /></i>}</span></div>; }
      const L = S.ui.lens; if (L) { const x = look(g, b, L); return <button type="button" key={b.id} data-at="b" data-id={b.id} className={`bub lens ${x?.c ?? 'dim'}`} aria-label={`${d.name}${x ? `: ${x.t}` : ''}`} onClick={() => { sfx.click(); ui({ panel: { k: 'building', id: b.id } }); }}><span className="pop"><i className="ico"><Icon n={SIGN[b.b]} s={x ? 24 : 18} /></i>{x && <em>{x.t}</em>}</span></button>; }
      const n = d.sports ? busy.get(b.id) ?? 0 : 0, used = d.room ? homes.get(b.id) ?? 0 : 0, full = !!d.room && b.lv > 0 && used > G.seats(g, b), idle = b.lv > 0 && !!d.joins && !G.wingOf(g, b), hold = G.waiting(g, b), dry = b.lv > 0 && !G.linked(g, b), old = b.lv > 0 && d.max > 1 && b.lv < std && b.wip === 0, bust = !b.wip && wears(b) && soundOf(b) < FAIR;
      return <button type="button" key={b.id} data-at="b" data-id={b.id} className="bub" aria-label={`${d.name}${b.wip ? `, ${b.wip} months of building work` : ''}${n ? `, ${n} training` : ''}${dry ? ', no road' : ''}`} onClick={() => { sfx.click(); ui({ panel: { k: 'building', id: b.id } }); }}><span className="pop" style={{ ['--tone' as string]: TONE[b.b] }}><i className="ico"><Icon n={SIGN[b.b]} s={26} /></i>{b.wip > 0 ? <em className="wip"><Icon n={hold ? 'clock' : 'b-crane'} s={18} />{hold ? 'waits' : `${b.wip} mo`}</em> : n > 0 ? <em className={full ? 'full' : ''}>{n}</em> : null}{(dry || idle) && <u className="bad" title={dry ? 'No road' : 'Too far from its venue'}><Icon n="road" s={16} /></u>}{old && !bust && <u className="old" title="Out of date"><Icon n="up" s={16} /></u>}{bust && <u className="bad" title="Needs repairs"><Icon n="wrench" s={16} /></u>}</span></button>;
    })}
    {!c && g.athletes.filter((a) => !a.team).map((a) => { const m = mood(g, a); return m ? <button type="button" key={`a${a.id}`} data-at="p" data-id={a.id} className={`emo ${m.c}`} title={`${a.name}: ${m.t}`} aria-label={`${a.name}: ${m.t}`} onClick={() => { sfx.click(); ui({ panel: { k: 'athlete', id: a.id, tab: m.go } as Panel }); }}><span><Icon n={m.i} s={20} /></span></button> : null; })}
    {S.ui.hit && g.buildings.some((b) => b.id === S.ui.hit!.b) && <div key={`h${S.ui.hit.n}`} data-at="b" data-id={S.ui.hit.b} className={`hit s${S.ui.hit.stars}`} role="status"><span><b style={{ color: S.ui.hit.color }}>{S.ui.hit.up === null ? 'Rest' : S.ui.hit.up >= 0.05 ? `+${S.ui.hit.up.toFixed(1)}` : 'No gain'}</b><small>{S.ui.hit.up === null ? 'Fresh again soon' : S.ui.hit.up >= 0.05 ? 'in four months' : 'Nothing more to win here'}</small>{S.ui.hit.note && <em>{S.ui.hit.note}</em>}</span></div>}
    {air.map((f) => <div key={`f${f.id}`} data-at={f.at} data-id={f.who} className="fly"><b style={{ color: f.color }}>{f.at === 'b' && <i className="coinlet" />}{f.text}</b></div>)}
  </div>;
}
export type Lens = 'wear' | 'road' | 'room' | 'care' | 'works';
export const LENS: Array<[Lens, string, string]> = [['road', 'Roads', 'Green reaches the gate'], ['room', 'Places', 'Athletes and training places'], ['care', 'Care', 'Meals, doctors, science and beds'], ['works', 'Works', 'What is being built, and what is out of date'], ['wear', 'Repairs', 'How sound every building is']];
/** One question asked of every building at once. */
function look(g: Game, b: Building, l: Lens): { t: string; c: 'good' | 'warn' | 'bad' } | null {
  const d = BUILDINGS[b.b], on = G.linked(g, b); if (l === 'works') { if (b.wip) return G.waiting(g, b) ? { t: 'Waits for builders', c: 'warn' } : { t: `${b.wip} months`, c: 'good' }; const old = d.max > 1 ? standardLevel(yearOf(g)) - b.lv : 0; return old > 0 ? { t: old > 1 ? 'Far behind' : 'Out of date', c: old > 1 ? 'bad' : 'warn' } : null; }
  if (b.lv < 1) return null; if (l === 'wear') { if (!wears(b)) return null; const c = soundOf(b); return { t: stateName(c), c: c >= FAIR ? 'good' : c >= 45 ? 'warn' : 'bad' }; } if (l === 'road') return on ? { t: 'Connected', c: 'good' } : { t: d.room ? 'No road: half the places' : 'No road', c: 'bad' };
  if (l === 'room') { if (d.joins) return G.wingOf(g, b) ? null : { t: 'Too far from its venue', c: 'bad' }; if (!d.room) return null; const n = g.athletes.filter((a) => !a.team && G.homeFor(g, a)?.id === b.id).length, of = G.seats(g, b); return { t: `${n} of ${of}`, c: n > of ? 'bad' : n === of ? 'warn' : 'good' }; }
  if (b.b === 'dorm') { const n = boarders(g), of = beds(g); return { t: `${n} of ${of} beds`, c: n >= of ? 'warn' : 'good' }; } if (d.serves) { const s = G.service(g, b.b); return { t: `${s.need} of ${s.of}`, c: s.share < 0.7 ? 'bad' : s.share < 1 ? 'warn' : 'good' }; }
  if (d.sports && !d.joins) { const k = (['canteen', 'clinic', 'lab'] as const).filter((x) => touching(g, b, x)), have = (['canteen', 'clinic', 'lab'] as const).filter((x) => g.buildings.some((q) => q.b === x && q.lv)); return !have.length ? null : k.length ? { t: `Next to ${k.map((x) => BUILDINGS[x].name.split(' ').pop()!.toLowerCase()).join(', ')}`, c: 'good' } : { t: 'Nothing next door', c: 'warn' }; } return null;
}
/** The one thing an athlete would tell you, if anything. */
export function mood(g: Game, a: Athlete): { i: string; c: string; t: string; go: string } | null {
  if (a.due) return { i: 'star', c: 'gold due', t: 'has a breakthrough: choose a talent', go: 'overview' };
  if (a.inj > 0) return { i: 'hurt', c: 'bad', t: `hurt, back in ${a.inj} month${a.inj > 1 ? 's' : ''}`, go: 'overview' };
  if (a.fat > 60 && a.block !== 'rest') return { i: 'e-tired', c: 'bad', t: 'exhausted, needs rest', go: 'training' };
  if (a.mor < 30) return { i: 'e-sad', c: 'bad', t: 'unhappy', go: 'overview' };
  if (a.block !== 'all' && a.block !== 'rest' && a.block !== 'race' && a.bt >= 6 && !a.led && !g.auto[a.sport]) return { i: 'e-bored', c: 'warn', t: 'has done this for too long', go: 'training' };
  if (a.block === 'rest' && a.fat < 14) return { i: 'e-ready', c: 'good', t: 'rested, ready to train again', go: 'training' };
  if (a.form > 80) return { i: 'star', c: 'gold', t: 'in top form', go: 'overview' };
  return null;
}
/** Everybody we have, in a row above the buttons: tap a face to open it, pull it out to put them to work. */
export function Bench({ g }: { g: Game }) {
  const l = [...g.athletes].sort((a, b) => outlook(g, b).d - outlook(g, a).d), fresh = !g.tips.includes('train'), c = S.ui.carry; if (!l.length) return null;
  return <div className={`bench ${c ? 'out' : ''}`}>{fresh && !c && <p className="nudge"><Icon n="up" s={20} /> Pull a face onto a building to train</p>}
    <div className="facerow">{l.map((a) => { const m = mood(g, a), b = blockOf(a.block); return <button type="button" key={a.id} className={`${S.ui.panel?.k === 'athlete' && S.ui.panel.id === a.id ? 'on' : ''} ${c?.id === a.id ? 'gone' : ''}`} style={{ ['--tone' as string]: a.team ? '#48606c' : b.color }} title={`${a.name}, ${SPORTS[a.sport].name}. ${a.team ? '' : b.name}`} aria-label={`${a.name}, ${SPORTS[a.sport].name}, ${b.name}`} onPointerDown={(e) => { if (!a.team && !g.modals.length) pull(e, a.id); }} onContextMenu={(e) => e.preventDefault()} onClick={() => { sfx.click(); ui({ panel: { k: 'athlete', id: a.id }, work: null }); }}><AFace g={g} a={a} s={56} /><i className="w"><Icon n={a.team ? 'b-ball' : WORK[a.block]} s={16} /></i>{m && <i className={`m ${m.c}`}><Icon n={m.i} s={15} /></i>}</button>; })}</div></div>;
}
const HARD: Record<Load, string> = { 1: '#3d8f58', 2: '#3d8f58', 3: '#c98a00', 4: '#c4452a' };
/** After somebody is put down: what they do there, and how hard. */
export function WorkBar({ g }: { g: Game }) {
  const w = S.ui.work!, a = g.athletes.find((x) => x.id === w.id), b = g.buildings.find((x) => x.id === w.b), W = useMemo(() => (a ? worksFor(g, a) : null), [a, g.t, a?.load, a?.block]); // eslint-disable-line
  if (!a || !b || !W) return null; const l = worksAt(g, a, b), P = a.hold ?? a, rest = P.block === 'rest', set = (f: (q: Athlete) => void) => act((x) => f(x.athletes.find((z) => z.id === a.id)!)), first = a.name.split(' ')[0], tip = better(g, a), coach = G.coachOf(g, a);
  const risk = (n: Load) => ahead(g, { ...a, block: P.block, bt: P.bt, load: n }).risk, cur = rest ? 0 : risk(P.load as Load), F = rest ? null : ahead(g, { ...a, block: P.block, bt: P.bt, load: P.load });
  return <div className="workbar" role="dialog" aria-label={`Work for ${a.name}`}><span className="face"><AFace g={g} a={a} s={74} /></span><span className="who"><b>{a.name}</b><small>{BUILDINGS[b.b].name}, {coach ? `with ${coach.name}` : 'no coach'}</small></span>
    <div className="works" role="radiogroup" aria-label="Work on">{l.map((id) => <button type="button" key={id} role="radio" aria-checked={P.block === id} className={P.block === id ? 'on' : ''} style={{ ['--tone' as string]: W[id].color }} onClick={() => { sfx.click(); set((q) => choose(q, { block: id })); }}><i><Icon n={WORK[id]} s={28} /></i><b>{W[id].name}</b>{id === 'rest' ? <small>Recover</small> : <Arrows n={W[id].arrows} />}</button>)}</div>
    {!rest && <div className="hard" role="radiogroup" aria-label="How hard"><small>{LOADS[P.load]}<em className={cur < 0.05 ? 'good' : cur < 0.14 ? 'warn' : 'bad'}>{cur < 0.05 ? 'safe' : cur < 0.14 ? 'some risk' : 'injuries'}</em></small><span>{([1, 2, 3, 4] as Load[]).map((n) => <button type="button" key={n} role="radio" aria-checked={P.load === n} aria-label={LOADS[n]} className={n <= P.load ? 'on' : ''} style={{ ['--c' as string]: HARD[P.load as Load], height: 20 + n * 8 }} onClick={() => { sfx.click(); set((q) => choose(q, { load: n })); }} />)}</span></div>}
    {!rest && <Beside g={g} a={a} />}<p className="say">{rest ? 'Back to work when the tiredness is gone.' : tip && !l.includes(tip) ? <>{first} would gain most from <b>{blockOf(tip).name.toLowerCase()}</b>.</> : F && F.fat > 62 ? <>{first} will be <b>exhausted</b> in four months.</> : tip && tip !== P.block && W[P.block as BlockId].arrows < 3 ? <><b>{blockOf(tip).name}</b> brings more.</> : <>Good choice. {coach ? '' : 'A coach would help.'}</>}</p>
    <Btn kind="main" cls="big" on={() => ui({ work: null })}><Icon n="check" s={22} /> Done</Btn></div>;
}

