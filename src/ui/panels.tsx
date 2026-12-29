import { PowersPanel } from './powers';
import { Talents } from './talent';
import { useState } from 'react';
import { BUILDINGS, BUILDING_LIST, LAND, LEVEL_FROM, standardLevel } from '../data/buildings';
import { SPORTS, SPORT_LIST, eventLabel, eventOf, eventsIn, eventsSoon, goldLevel, type BuildingId, type SportId } from '../data/sports';
import { live } from '../three/live';
import { coachTitle } from '../data/coaching';
import { ageOf, appeal, beds, boarders, eraDiff, forecast, homeOf, openSports, placesOf, quality, qualityParts, standardOf, stipend, touching, worldRank } from '../sim/athletes';
import { LOADS, blockOf } from '../data/training';
import { grounds, roadTo, sizeOf } from '../sim/ground';
import * as G from '../sim/game';
import { TRAITS, type Athlete, type Game } from '../sim/types';
import { fmt, markValue, yearOf } from '../sim/world';
import { S, act, ui } from '../store';
import { sfx } from '../audio';
import { TILE } from '../three/kit';
import { buildingPic } from '../three/portrait';
import { AFace, Btn, Coin, Fit, Flag, GoldBar, Icon, Medals, Meter, Place, Seg, StarRange, Switch, outlook, tired } from './bits';
import { Asks, CFace, CoachesPanel } from './coaches';
import { FAIR, soundOf, stateName, wears, wornBy } from '../data/care';
import { RepairBox } from './budget';
import { MoneyPanel } from './money';
import { NationalsPanel } from './nationals';
import { OfficePanel } from './office';
import { SeasonPanel } from './season';
import { SquadPanel } from './squad';
import { WorldPanel } from './world';
import { ResearchPanel } from './research';
import { Side } from './side';
import { Abilities, MarksTab, TrainingTab, lovesText } from './training';
import { TrialsPanel } from './trials';

// ---------- build ----------
export function BuildPanel({ g, tab }: { g: Game; tab?: 'venue' | 'wing' | 'support' | 'looks' }) {
  const y = yearOf(g), [t, setT] = useState<'venue' | 'wing' | 'support' | 'looks'>(tab ?? 'venue'), list = BUILDING_LIST.filter((b) => b.group === t && b.id !== 'hq' && !b.brush && b.from <= y + 12);
  const rank = (b: (typeof list)[0]) => { const w = G.whyNot(g, b.id); return !w ? (b.id === 'track' && !g.buildings.some((q) => q.b === 'track') ? -1 : 0) : w === 'Not enough money' ? 1 : w.startsWith('The sport') || w.startsWith('Opens') ? 3 : w.startsWith('Not in') ? 2.8 : w.startsWith('Research') ? 2 : w.startsWith('Needs') ? 2.4 : 2.5; }, n = LAND[g.land + 1];
  return <Side title="Build">
    <Seg label="Kind of building" v={t} set={setT} opts={[{ v: 'venue', l: 'Venues' }, { v: 'wing', l: 'Annexes' }, { v: 'support', l: 'Support' }, { v: 'looks', l: 'Grounds' }]} />
    {t === 'wing' && <p className="hint">An annex stands beside its venue: two more places, and its athletes learn technique {Math.round(G.WING.tech * 100)}% faster.</p>}
    {t !== 'looks' && <RepairBox g={g} />}
    {G.worksNow(g).length > 0 && t !== 'looks' && <p className={`note ${G.worksNow(g).length >= G.gangs(g) ? 'warn' : ''}`}>{G.worksNow(g).length} of {G.gangs(g)} building gangs at work.{G.worksNow(g).length >= G.gangs(g) ? ' New works wait their turn. A better headquarters brings another gang.' : ''}</p>}
    {t === 'looks' && <><button type="button" className="drawit" onClick={() => { sfx.click(); ui({ brush: 0, panel: null }); }}><span className="four2"><Icon n="path" s={26} /><Icon n="tree" s={26} /><Icon n="flower" s={26} /><Icon n="bench" s={26} /></span><span className="who"><b>Draw roads and greenery</b><small>Paths, trees, hedges, flowers, benches, lamps and flags, painted with your finger</small></span></button><p className="hint">A venue without a road from the gate has only half its places. Green surroundings lift morale and draw people.</p></>}
    <div className="plans">{list.sort((a, b) => rank(a) - rank(b) || a.cost - b.cost).map((b) => { const w = G.whyNot(g, b.id), lab = w?.startsWith('Research'), off = !!w && !lab; return <button type="button" key={b.id} className="plan" disabled={off} onPointerDown={(e) => { if (!off && !lab) dragOut(e, b.id); }} onClick={() => { sfx.click(); if (lab) ui({ panel: { k: 'research', id: b.tech } }); else ui({ placing: { b: b.id, ok: false, why: null, helps: [] }, panel: null }); }}>
      <img src={buildingPic(b.id, Math.min(b.max, G.maxLevelNow(g)), g.nat)} width={132} height={88} alt="" draggable={false} /><span><b>{b.name}</b><small>{b.does}</small><em>{w && w !== 'Not enough money' ? w : <><Coin v={G.placeCost(g, b.id)} />{w && <span className="no">Not enough money</span>}</>}</em>{b.group !== 'looks' && (!w || w === 'Not enough money') && <span className="spec"><i>{b.w} by {b.d} plots</i><i>{G.buildTime(b.id, 1)} months</i>{b.upkeep > 0 && <i>costs {G.upkeepOf(g, b.id)} a month</i>}{b.room && <i className="pos">{b.room[0]} places</i>}{b.id === 'dorm' && <i className="pos">4 beds</i>}{b.helps && <i className="pos">+{G.WING.places} places</i>}{b.serves && <i className="pos">for {b.serves[0]} athletes</i>}{b.many && b.group !== 'wing' && g.buildings.some((q) => q.b === b.id) && <i>you have {g.buildings.filter((q) => q.b === b.id).length}</i>}</span>}</span></button>; })}</div>
    {t === 'looks' && n && <section className="land"><h3>More land</h3><p>Move the hedge out: {n.w} by {n.d} plots instead of {LAND[g.land].w} by {LAND[g.land].d}.</p><Btn kind="main" off={g.money < n.cost} sound="build" on={() => act(G.buyLand)}>Buy land <Coin v={n.cost} /></Btn></section>}
  </Side>;
}
/** Pull a card sideways out of the menu and the building hangs on the finger. Up and down still scrolls the list. */
function dragOut(e: React.PointerEvent, b: BuildingId): void {
  if (e.pointerType !== 'touch' || !live.campus) return; const x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
  const end = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
  const move = (q: PointerEvent) => { if (q.pointerId !== id) return; const dx = q.clientX - x0, dy = q.clientY - y0; if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) return end(); if (dx > -22) return; end(); sfx.click(); ui({ placing: { b, ok: false, why: null, helps: [] }, panel: null }); requestAnimationFrame(() => live.campus?.carry(id, q.clientX, q.clientY)); };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
}
export function BuildingPanel({ g, id }: { g: Game; id: number }) {
  const b = g.buildings.find((x) => x.id === id), [err, setErr] = useState<string | null>(null); if (!b) return null;
  const d = BUILDINGS[b.b], q = quality(g, b), why = G.upgradeWhy(g, b), here = g.athletes.filter((a) => (d.joins ? G.annexFor(g, a)?.id === id : d.sports?.includes(a.sport) && (a.team || G.homeFor(g, a)?.id === id))), std = standardLevel(yearOf(g));
  const near = d.sports ? (['canteen', 'clinic', 'lab'] as const).filter((k) => !BUILDINGS[k].tech || G.known(g, BUILDINGS[k].tech!)).map((k) => ({ k, on: touching(g, b, k) > 0 })) : [], wing = d.joins ? G.wingOf(g, b) : undefined, wings = d.sports ? BUILDING_LIST.filter((x) => x.joins?.includes(b.b) && x.from <= yearOf(g)) : [], mine = G.wingsAt(g, b), sv = d.serves ? G.service(g, b.b) : null, road = G.linked(g, b), sound = soundOf(b);
  return <Side title={d.name}>
    <div className="bpic"><img src={buildingPic(b.b, Math.max(1, b.lv), g.nat)} width={380} height={253} alt="" /></div>
    {b.who ? <p className="lead">{b.who.name}, Olympic champion.</p> : <p className="lead">{d.does}</p>}
    {G.waiting(g, b) && <p className="note warn">Waiting for builders. Your {G.gangs(g)} gangs are busy; a better headquarters brings another.</p>}{b.wip > 0 && !G.waiting(g, b) && <p className="note good">Building works: {b.wip} month{b.wip > 1 ? 's' : ''} to go.{b.lv > 0 && d.sports ? ' Training is a little disturbed.' : ''}</p>}
    {d.max > 1 && b.lv > 0 && <><div className="levels" aria-label={`Level ${b.lv} of 5`}>{[1, 2, 3, 4, 5].map((i) => <span key={i} className={`${i <= b.lv ? 'on' : ''} ${i === std ? 'std' : ''}`}><b>{i}</b><small>{LEVEL_FROM[i]}</small></span>)}</div>
      <div className="facts2"><p className={`num ${q < 1.04 ? 'neg' : ''}`}>{Math.round((q / 1.05) * 100)}% <small>{d.sports ? 'training quality' : 'as good as it could be'}</small></p><ul>{qualityParts(g, b).map((x) => <li key={x.t}><span>{x.t}</span><b className={x.v < 0 ? 'neg' : x.v ? 'pos' : ''}>{x.v > 0 ? `+${x.v}%` : x.v < 0 ? `−${-x.v}%` : 'as expected'}</b></li>)}</ul></div>
      {G.forks(b) && b.lv < d.max && (!why || why === 'Not enough money') ? <><h3>Upgrade to level {b.lv + 1} <Coin v={G.upgradePrice(g, b)} /></h3><div className="two">{([['big', 'Extend it', 'Room for two more athletes'], ['fine', 'Finer equipment', 'Everyone here trains 6% better']] as const).map(([k, t, s]) => <button type="button" key={k} className="opt" disabled={!!why} onClick={() => { sfx.build(); setErr(act((x) => G.upgrade(x, id, k))); }}><b>{t}</b><small>{s}</small></button>)}</div></>
      : <Btn kind="main" cls="wide" off={!!why} sound="build" on={() => setErr(act((x) => G.upgrade(x, id)))}>{b.lv >= d.max ? 'Fully upgraded' : why && why !== 'Not enough money' ? why : <>Upgrade to level {b.lv + 1} <Coin v={G.upgradePrice(g, b)} /></>}</Btn>}{why === 'Not enough money' && <p className="hint">Not enough money yet.</p>}{why?.startsWith('Research') && <Btn on={() => ui({ panel: { k: 'research', id: `plans${b.lv + 1}` } })}>Open research</Btn>}</>}
    {wears(b) && !b.wip && <div className={`tripbox repair ${sound >= FAIR ? 'fine' : ''}`}><Icon n="wrench" s={26} /><span className="who"><b>{stateName(sound)}</b><small>{sound >= FAIR ? 'Works as it should' : `Everything here works ${Math.round(wornBy(b))}% worse`}</small></span>{sound <= 96 && <Btn kind={sound < FAIR ? 'main' : 'plain'} sound="build" off={!!G.mendWhy(g, b)} on={() => setErr(act((x) => G.mend(x, id)))}>Repair <Coin v={G.mendCost(g, b)} /></Btn>}</div>}
    {d.room && b.lv > 0 && <div className="draws"><span><b>{here.length} of {G.seats(g, b)}</b><small>training places used</small></span></div>}
    {sv && b.lv > 0 && <div className="draws"><span><b>{sv.need} of {sv.of}</b><small>{sv.share < 1 ? `too many: everyone gets ${Math.round(sv.share * 100)}% of the help. Extend it or build another` : 'athletes looked after'}</small></span></div>}
    {d.joins && b.lv > 0 && <p className={`note ${wing ? 'good' : 'bad'}`}>{wing ? `Works for the ${BUILDINGS[wing.b].name.toLowerCase()} next door.${d.helps ? ` Two more places, and technique ${Math.round(G.WING.tech * 100)}% faster.` : ''}` : 'Too far from its venue: move it back beside it.'}</p>}
    {wings.length > 0 && b.lv > 0 && <section><h3>Annexes</h3><ul className="near">{wings.map((x) => { const on = mine.some((m) => m.b === x.id); return <li key={x.id} className={on ? 'on' : ''}><Icon n={on ? 'check' : 'plus'} s={16} />{on ? x.name : <button type="button" className="link" onClick={() => ui({ panel: { k: 'build', tab: 'wing' } })}>{x.name}</button>}</li>; })}</ul></section>}
    {d.group !== 'looks' && <section><h3>Surroundings</h3><ul className="near"><li className={G.linked(g, b) ? 'on' : ''}><Icon n={G.linked(g, b) ? 'check' : 'close'} s={16} />{road ? 'Road to the gate' : d.room ? 'No road to the gate: only half the places' : sv ? 'No road to the gate: helps only half as many' : 'No road to the gate: works 5% worse'}</li><li className={grounds(g, b) > 0.3 ? 'on' : ''}><Icon n={grounds(g, b) > 0.3 ? 'check' : 'close'} s={16} />{grounds(g, b) > 0.7 ? 'Lovely grounds' : grounds(g, b) > 0.3 ? 'Some greenery' : 'Bare grounds'}</li></ul>
      <div className="picks">{!G.linked(g, b) && <Btn kind="main" sound="build" on={() => setErr(act((x) => G.connect(x, id)))}>Build the road <Coin v={(roadTo(g, b)?.length ?? 0) * G.roadCost(0)} /></Btn>}<Btn on={() => { if (!G.linked(g, b)) { const L = LAND[g.land], s = sizeOf(b), gx = (Math.floor(L.w / 2) + 0.5) * TILE, gz = L.d * TILE, bx = (b.x + s.w / 2) * TILE, bz = (b.z + s.d / 2) * TILE; live.campus?.view({ x: (gx + bx) / 2, z: (gz + bz) / 2, dist: Math.max(80, Math.hypot(gx - bx, gz - bz) * 1.9), yaw: 0.2, pitch: 0.95 }); } ui({ brush: G.linked(g, b) ? 'tree' : 0, panel: null }); }}>{G.linked(g, b) ? 'Plant trees' : 'Draw it myself'}</Btn></div></section>}
    {near.length > 0 && <section><h3>Next door</h3><ul className="near">{near.map((n) => <li key={n.k} className={n.on ? 'on' : ''}><Icon n={n.on ? 'check' : 'close'} s={16} />{BUILDINGS[n.k].name}</li>)}</ul><p className="hint">These help most when they stand right beside a venue.</p></section>}
    {here.length > 0 && <section><h3>Training here</h3><div className="mini">{here.map((a) => <button type="button" key={a.id} title={a.name} onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}><AFace g={g} a={a} s={52} /></button>)}</div></section>}
    {b.b === 'dorm' && <p className="note">{boarders(g)} of {beds(g)} beds taken on campus. People from far away only join if there is a bed.</p>}
    <footer><Btn on={() => ui({ placing: { b: b.b, move: id, ok: false, why: null, helps: [] }, panel: null })} off={b.wip > 0}>Move it</Btn>{b.b !== 'hq' && <Btn kind="quiet" on={() => { const e = act((x) => G.demolish(x, id)); if (e) setErr(e); else ui({ panel: null }); }}>Demolish</Btn>}</footer>
    {err && <p className="note bad" role="alert">{err}</p>}
  </Side>;
}

// ---------- athletes ----------
const flags = (g: Game, a: Athlete): Array<[string, 'bad' | 'warn' | 'good']> => {
  const o: Array<[string, 'bad' | 'warn' | 'good']> = [];
  if (a.inj > 0) o.push([`Injured, ${Math.ceil(a.inj)} mo`, 'bad']); if (a.up && a.up > g.t) o.push(['Unavailable', 'bad']); const t = tired(a); if (t && !a.inj) o.push([t, 'warn']);
  if (a.sport === 'rowing' && !a.partner) o.push(['Needs a partner', 'warn']); if (a.sport === 'equestrian' && !a.horse) o.push(['Needs a horse', 'warn']);
  if (yearOf(g) >= g.next - 1 && !a.team && a.inj === 0) o.push(([['Needs your nationals', 'warn'], ['Goes to the qualifier', 'warn'], ['Going to the Games', 'good']] as const)[G.stage(g, a)] as [string, 'warn' | 'good']);
  return o;
};
/** The number people talk about in this sport. */
export function headline(g: Game, a: Athlete): { big: string; l: string; goal?: string } {
  const e = eventOf(a.ev), y = g.next;
  if (a.sport === 'tennis') return { big: `No. ${worldRank(a)}`, l: 'world ranking', goal: y >= 1924 ? 'top 16 are invited' : 'the best get kind draws' };
  if (a.sport === 'gymnastics') return { big: `Level ${a.diff}`, l: 'routine', goal: `level ${Math.round(eraDiff(y))} wins these days` };
  if (e.gold && e.unit !== 'pts') return { big: G.pbOf(a)?.mark ?? 'No mark yet', l: G.pbOf(a) ? 'personal best' : 'compete to set one', goal: `about ${fmt(e, markValue(e, goldLevel(y), y))} wins in ${y}` };
  if (a.sport === 'equestrian') return { big: a.horse?.name ?? 'No horse', l: a.horse ? `horse, quality ${a.horse.q}` : 'buy one below' };
  if (a.sport === 'football') return { big: `${Math.round(a.g)}%`, l: a.squad ? `youth system. Average age ${Math.round(a.squad.age)}, teamwork ${Math.round(a.squad.chem)}%` : 'youth system' };
  return { big: `${Math.round(a.g)}`, l: SPORTS[a.sport].gauge.toLowerCase() };
}
/** The road to the Games in three steps. */
export function Path({ g, a }: { g: Game; a: Athlete }) {
  if (a.team) return null; const old = g.next < 1924, s = old ? (G.stage(g, a) === 2 ? 2 : 0) : G.stage(g, a), tennis = !old && a.sport === 'tennis';
  return <div className="path"><ol>{(tennis ? ['World top 16', 'The Games'] : old ? ['Your nationals, top 3', `${g.next}`] : ['Your nationals, top 3', 'Qualifier, top 4', `${g.next}`]).map((t, i) => { const on = tennis || old ? s === 2 : s > i || s === 2; return <li key={t} className={on ? 'on' : i === s ? 'here' : ''}><i>{on ? <Icon n="check" s={14} /> : i + 1}</i><small>{t}</small></li>; })}</ol>{s < 2 && <small>{G.qualWhy(g, a, g.next)}.</small>}{s === 0 && !tennis && !G.natOf(g, a.sport) && <Btn on={() => ui({ panel: { k: 'nationals', sport: a.sport } })}>Organise the nationals</Btn>}</div>;
}
type ATab = 'overview' | 'training' | 'marks' | 'career';
export function AthletePanel({ g, id, at }: { g: Game; id: number; at?: ATab }) {
  const a = g.athletes.find((x) => x.id === id), [bye, setBye] = useState(false); if (!a) return null; const tab = at ?? 'overview';
  const y = yearOf(g), e = eventOf(a.ev), o = outlook(g, a), age = ageOf(g, a);
  const all = [...g.athletes].sort((p, q) => outlook(g, q).d - outlook(g, p).d), i = all.indexOf(a), step = (n: number) => ui({ panel: { k: 'athlete', id: all[(i + n + all.length) % all.length].id, tab } });
  return <Side mid title={a.name} back={{ k: 'squad' }} tools={all.length > 1 && <span className="tool"><button type="button" className="ib" onClick={() => step(-1)} aria-label="Previous athlete"><span className="lft"><Icon n="up" /></span></button><button type="button" className="ib" onClick={() => step(1)} aria-label="Next athlete"><span className="rgt"><Icon n="up" /></span></button></span>}>
    <div className="hero small"><AFace g={g} a={a} s={76} /><div className="who"><b>{eventLabel(e, y)}{a.team ? '' : `, ${age}`}</b><em className={o.c}>{o.t}</em>{flags(g, a).length > 0 && <p className="flags">{flags(g, a).map(([t, c]) => <em key={t} className={`tag ${c}`}>{t}</em>)}</p>}</div><Medals m={a.medals} /></div>
    <div className="atabs" role="tablist">{([['overview', 'Overview'], ['training', 'Training'], ...(a.team ? [] : [['marks', 'Marks']]), ['career', 'Career']] as Array<[ATab, string]>).map(([k, n]) => <button type="button" role="tab" key={k} aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { sfx.click(); ui({ panel: { k: 'athlete', id, tab: k } }); }}>{n}</button>)}</div>
    {tab === 'overview' ? <Overview g={g} a={a} /> : tab === 'training' ? <TrainingTab key={a.id} g={g} a={a} /> : tab === 'marks' && !a.team ? <MarksTab key={a.id} g={g} a={a} /> : <Career g={g} a={a} />}
    {tab === 'overview' && !a.team && <footer>{bye ? <><span>Let {a.name} go for good?</span><Btn kind="main" on={() => { act((x) => G.leave(x, x.athletes.find((z) => z.id === id)!)); ui({ panel: { k: 'squad' } }); }}>Release</Btn><Btn on={() => setBye(false)}>Keep</Btn></> : <><span className="hint">Costs <Coin v={stipend(g, a)} /> a month</span><Btn kind="quiet" on={() => setBye(true)}>Release athlete</Btn></>}</footer>}
  </Side>;
}
function Overview({ g, a }: { g: Game; a: Athlete }) {
  const d = SPORTS[a.sport], h = headline(g, a), c = G.coachOf(g, a), auto = g.auto[a.sport] && !a.team, r = a.team ? null : G.starRange(g, a);
  return <><div className="now2"><span><small>{h.l}</small><b>{h.big}</b>{h.goal && <small>{h.goal}</small>}</span>{r && <span><small>Potential</small><StarRange r={r} s={24} /><small>{r[0] === r[1] ? 'We are sure of it' : 'Pale stars: perhaps'}</small></span>}</div>
    {a.due && <Talents g={g} a={a} />}
    <GoldBar g={g} a={a} big />
    <Path g={g} a={a} />
    {!a.team && <Abilities g={g} a={a} />}
    <button type="button" className="planline" onClick={() => { sfx.click(); ui({ panel: { k: 'athlete', id: a.id, tab: 'training' } }); }}>{!a.team && <i style={{ background: blockOf(a.block).color }} />}<span className="who"><b>{a.team ? 'Team programme' : a.hold ? 'Getting sharp for the big day' : `${blockOf(a.block).name}${a.block === 'rest' ? '' : `, ${LOADS[a.load].toLowerCase()}`}`}</b><small>{c ? c.name : 'No coach'}{auto || a.led ? ', planned by the coach' : ''}</small></span>{c && <Fit v={G.fit(c, a.ev)} />}<span className="rgt"><Icon n="up" s={18} /></span></button>
    {!a.due && <Talents g={g} a={a} />}
    <h3>Condition</h3>
    <div className="meters">{!a.team && <><Meter l="Form" v={a.form} to={forecast(g, a).form} hint="Current sharpness. Competitions raise it, tiredness lowers it." /><Meter l="Tired" v={a.fat} tone={a.fat > 62 ? 'bad' : a.fat > 45 ? 'warn' : 'good'} /><Meter l="Morale" v={a.mor} tone={a.mor < 35 ? 'bad' : undefined} /><Meter l="Nerve" v={a.nerve} hint="Grows by competing. Below 62 it costs them at the Games." /></>}{a.sport !== 'football' && <Meter l={d.gauge} v={a.g} hint={d.gaugeHint} tone={a.g > 60 ? 'good' : a.g < 35 ? 'warn' : undefined} />}</div>
    <p className="keyline" style={{ borderColor: d.color }}><b>{d.key}.</b> {d.gaugeHint}</p>
    {!a.team && <p className="hint">{lovesText(a)}.{a.trait !== 'none' && <> <b>{TRAITS[a.trait].name}</b>: {TRAITS[a.trait].does.toLowerCase()}.</>}</p>}</>;
}
function Career({ g, a }: { g: Game; a: Athlete }) {
  const std = g.next >= 1924 && !a.team && a.sport !== 'tennis' && eventOf(a.ev).gold && eventOf(a.ev).unit !== 'pts' ? fmt(eventOf(a.ev), markValue(eventOf(a.ev), standardOf(g.next), g.next)) : '';
  return <><p className="hint">On campus since {Math.floor(1893 + a.since / 12)}.{a.games.length ? ` Games: ${a.games.join(', ')}.` : ''}{std ? ` Olympic standard ${std}.` : ''}</p>
    {a.story.length > 0 && <><h3>Story</h3><ol className="story">{[...a.story].reverse().map((s, i) => <li key={i}><b>{s.y}</b><span>{s.t}</span></li>)}</ol></>}
    {a.vs.length > 0 && <><h3>Rivals</h3><ul className="vs">{a.vs.slice(0, 5).map((v) => <li key={v.id}><Flag c={v.c} w={24} /><span className="who">{v.n}</span><b className={v.w > v.l ? 'good' : v.w < v.l ? 'no' : ''}>{v.w} : {v.l}</b></li>)}</ul></>}
    <h3>Results</h3>{a.log.length ? <table className="tbl"><tbody>{[...a.log].reverse().slice(0, 40).map((l, i) => <tr key={i} className={l.k === 'games' ? 'hot' : ''}><td>{l.y}</td><td>{l.what}{l.ev !== a.ev && <small> {eventOf(l.ev).name}</small>}</td><td className="r">{l.mark ?? ''}</td><td><Place n={l.place} /></td></tr>)}</tbody></table> : <p className="hint">No big competitions yet.</p>}</>;
}

// ---------- sports ----------
export function SportsPanel({ g }: { g: Game }) {
  const y = yearOf(g), open = openSports(g), soon = new Set(eventsSoon(y).map((e) => e.sport)), l = SPORT_LIST.filter((s) => soon.has(s.id)).sort((a, b) => Number(open.includes(b.id)) - Number(open.includes(a.id)) || Number(G.agreed(g, b.id)) - Number(G.agreed(g, a.id)) || g.athletes.filter((q) => q.sport === b.id).length - g.athletes.filter((q) => q.sport === a.id).length);
  return <Side title="Sports" tools={<span className="tool">{eventsIn(g.next).length} events in {g.next}</span>}>
    <ul className="sports">{l.map((s) => { const on = open.includes(s.id), who = g.athletes.filter((a) => a.sport === s.id), c = who.filter((a) => a.coach !== undefined).length; return <li key={s.id} className={on ? '' : 'shut'}><button type="button" onClick={() => ui({ panel: { k: 'sport', id: s.id } })}><i style={{ background: s.color }} /><span className="who"><b>{s.name}</b><small>{s.key}</small></span>{on ? <span className="faces">{who.slice(0, 3).map((a) => <AFace key={a.id} g={g} a={a} s={34} />)}{who.length > 3 && <em>+{who.length - 3}</em>}{!who.length && <small>No athletes</small>}{g.auto[s.id] ? <em className="tag good">Coaches run it</em> : who.length && c < who.length ? <em className="tag warn">{who.length - c} without coach</em> : null}</span> : <span className="faces"><Icon n="lock" s={16} /><small>{G.agreed(g, s.id) ? `Needs a ${BUILDINGS[s.home].name.toLowerCase()}` : (G.inShort(g) ? 'Not in this scenario' : 'Not in your agreement')}</small></span>}</button></li>; })}</ul>
  <p className="hint">A selection of the real programme.{g.next < 1924 ? ' Women first competed in 1900; their events join here from 1924.' : ''}</p>
  </Side>;
}
export function SportPanel({ g, id }: { g: Game; id: SportId }) {
  const s = SPORTS[id], y = yearOf(g), home = homeOf(g, id), evs = eventsSoon(y).filter((e) => e.sport === id), [err, setErr] = useState<string | null>(null), cs = g.coaches.map((q) => { const l = g.athletes.filter((a) => a.sport === id && a.coach === q.id); return { q, n: l.length, v: l.reduce((n, a) => n + G.fit(q, a.ev), 0) / Math.max(1, l.length) }; }).filter((x) => x.n);
  return <Side title={s.name} back={{ k: 'sports' }}>
    <p className="keyline" style={{ borderColor: s.color }}><b>{s.key}.</b> {s.how}</p>
    {!G.agreed(g, id) ? <div className="note bad">{G.inShort(g) ? 'Not a sport of this scenario.' : `Not in your agreement for ${g.next}.`} {g.pact.sports.length < g.pact.max && G.pactSports(g).includes(id) ? <Btn kind="quiet" on={() => setErr(act((x) => G.addSport(x, id)))}>Add it, there is room</Btn> : G.inShort(g) ? '' : 'The next one comes after the Games.'}</div> : !home && <div className="note bad">Needs a {BUILDINGS[s.home].name.toLowerCase()}. {BUILDINGS[s.home].from <= y ? <Btn kind="quiet" on={() => ui({ panel: { k: 'build' } })}>Open the build menu</Btn> : `The sport arrives in ${BUILDINGS[s.home].from}.`}</div>}
    {home && id !== 'football' && <div className="draws"><span><b>{appeal(g, id).total}</b><small>appeal to talent</small></span><span><b>{placesOf(g, id).used}/{placesOf(g, id).of}</b><small>training places</small></span><Btn on={() => ui({ panel: { k: 'nationals', sport: id } })}>Nationals</Btn><Btn on={() => ui({ panel: { k: 'trials', sport: id } })}>Hold trials</Btn></div>}
    {home && <><h3>Coaching</h3><ul className="teach">{cs.map(({ q, n, v }) => <li key={q.id}><button type="button" onClick={() => ui({ panel: { k: 'coaches', id: q.id } })}><CFace g={g} c={q} s={44} /><span className="who"><b>{q.name}</b><small>{coachTitle(q.sk)}, {n} here</small></span><Fit v={v} /></button></li>)}{!cs.length && <li className="hint">Nobody coaches this sport. Progress is slow.</li>}</ul><Btn on={() => ui({ panel: { k: 'coaches' } })}>Assign coaches</Btn>
      {id !== 'football' && <Switch on={!!g.auto[id]} set={() => (g.coaches.length ? act((x) => { if (x.auto[id]) delete x.auto[id]; else x.auto[id] = true; }) : setErr('Hire a coach first.'))} t="Let the coaches run it" s="They recruit each March, assign, plan and compete. A little less effective than you." />}</>}
    {err && <p className="note bad" role="alert">{err}</p>}
    <h3>Events</h3>
    <ul className="evs">{evs.map((e) => { const who = g.athletes.filter((a) => a.ev === e.id); return <li key={e.id}><span><b>{eventLabel(e, g.next)}</b><small>{e.from > y ? `New in ${e.from}. ` : ''}{e.gold && e.unit !== 'pts' ? `About ${fmt(e, markValue(e, goldLevel(g.next), g.next))} wins. ` : ''}<Asks ev={e.id} /></small></span><span className="faces">{who.map((a) => <button type="button" key={a.id} title={a.name} onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}><AFace g={g} a={a} s={40} /></button>)}{!who.length && <small>Nobody yet</small>}</span></li>; })}</ul>
  </Side>;
}

export function PanelView({ g }: { g: Game }) {
  const p = S.ui.panel; if (!p) return null;
  switch (p.k) { case 'powers': return <PowersPanel key={p.id ?? ''} g={g} id={p.id} />; case 'build': return <BuildPanel key={p.tab ?? ''} g={g} tab={p.tab} />; case 'office': return <OfficePanel g={g} />; case 'nationals': return <NationalsPanel key={p.sport ?? ''} g={g} sport={p.sport} />; case 'season': return <SeasonPanel key={p.key ?? ''} g={g} at={p.key} />; case 'coaches': return <CoachesPanel key={`${p.id ?? ''}${(p as { tab?: string }).tab ?? ''}`} g={g} id={p.id} tab={(p as { tab?: string }).tab} />; case 'squad': return <SquadPanel key={p.sport ?? ''} g={g} sport={p.sport} />; case 'athlete': return <AthletePanel key={p.id} g={g} id={p.id} at={p.tab} />; case 'sports': return <SportsPanel g={g} />; case 'sport': return <SportPanel key={p.id} g={g} id={p.id} />; case 'money': return <MoneyPanel key={p.tab ?? ''} g={g} tab={p.tab} />; case 'trials': return <TrialsPanel key={p.sport ?? ''} g={g} sport={p.sport} />; case 'research': return <ResearchPanel key={p.id ?? ''} g={g} id={p.id} />; case 'world': return <WorldPanel key={`${p.tab ?? ''}${p.ev ?? ''}`} g={g} tab={p.tab} ev={p.ev} />; case 'building': return <BuildingPanel key={p.id} g={g} id={p.id} />; }
}
