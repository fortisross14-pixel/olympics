import { useState } from 'react';
import { BUILDINGS, BUILDING_LIST, LAND, LEVEL_FROM, standardLevel } from '../data/buildings';
import { hostOf } from '../data/methods';
import { SPORTS, SPORT_LIST, eventLabel, eventOf, eventsIn, eventsSoon, goldLevel, type SportId } from '../data/sports';
import { coachTitle } from '../data/coaching';
import { PROGS, ageOf, appeal, beds, boarders, costScale, eligible, eraDiff, forecast, homeOf, openSports, pair, placesOf, quality, setEvent, standardOf, stipend, touching, worldRank } from '../sim/athletes';
import * as G from '../sim/game';
import { TRAITS, type Athlete, type Comp, type Game, type ProgId } from '../sim/types';
import { fmt, markValue, yearOf } from '../sim/world';
import { follow } from '../sim/athletes';
import { S, act, ui } from '../store';
import { sfx } from '../audio';
import { buildingPic } from '../three/portrait';
import { AFace, Btn, Coin, Fit, Flag, GoldBar, Icon, Line, Medals, Meter, Place, Seg, Switch, outlook, tired } from './bits';
import { Asks, CFace, CoachPick, CoachesPanel } from './coaches';
import { MoneyPanel } from './money';
import { OfficePanel } from './office';
import { SeasonPanel } from './season';
import { SquadPanel } from './squad';
import { WorldPanel } from './world';
import { ResearchPanel } from './research';
import { Side } from './side';
import { Abilities, Week, lovesText } from './training';
import { TrialsPanel } from './trials';

// ---------- build ----------
export function BuildPanel({ g, tab }: { g: Game; tab?: 'venue' | 'support' }) {
  const y = yearOf(g), [t, setT] = useState<'venue' | 'support' | 'looks'>(tab ?? 'venue'), list = BUILDING_LIST.filter((b) => b.group === t && b.id !== 'hq' && b.from <= y + 12);
  const rank = (b: (typeof list)[0]) => { const w = G.whyNot(g, b.id); return !w ? 0 : w === 'Not enough money' ? 1 : w.startsWith('The sport') ? 3 : w.startsWith('Research') ? 2 : 2.5; }, n = LAND[g.land + 1];
  return <Side title="Build">
    <Seg label="Kind of building" v={t} set={setT} opts={[{ v: 'venue', l: 'Venues' }, { v: 'support', l: 'Support' }, { v: 'looks', l: 'Grounds' }]} />
    <div className="plans">{list.sort((a, b) => rank(a) - rank(b) || a.cost - b.cost).map((b) => { const w = G.whyNot(g, b.id), lab = w?.startsWith('Research'), off = !!w && !lab; return <button type="button" key={b.id} className="plan" disabled={off} onClick={() => (lab ? ui({ panel: { k: 'research', id: b.tech } }) : ui({ placing: { b: b.id, ok: false, why: null, helps: [], sx: 0, sy: 0 }, panel: null }))}>
      <img src={buildingPic(b.id, Math.min(b.max, G.maxLevelNow(g)), g.nat)} width={132} height={88} alt="" /><span><b>{b.name}</b><small>{b.does}</small><em>{w && w !== 'Not enough money' ? w : <><Coin v={G.placeCost(g, b.id)} />{w && <span className="no">Not enough money</span>}</>}</em></span></button>; })}</div>
    {t === 'looks' && n && <section className="land"><h3>More land</h3><p>Move the hedge out and gain room for {(n.w * n.d - LAND[g.land].w * LAND[g.land].d)} more plots.</p><Btn kind="main" off={g.money < n.cost} sound="build" on={() => act(G.buyLand)}>Buy land <Coin v={n.cost} /></Btn></section>}
  </Side>;
}
export function BuildingPanel({ g, id }: { g: Game; id: number }) {
  const b = g.buildings.find((x) => x.id === id), [err, setErr] = useState<string | null>(null); if (!b) return null;
  const d = BUILDINGS[b.b], q = quality(g, b), why = G.upgradeWhy(g, b), here = g.athletes.filter((a) => d.sports?.includes(a.sport)), std = standardLevel(yearOf(g));
  const near = d.sports ? (['canteen', 'clinic', 'lab', 'garden'] as const).filter((k) => !BUILDINGS[k].tech || G.known(g, BUILDINGS[k].tech!)).map((k) => ({ k, on: touching(g, b, k) > 0 })) : [];
  return <Side title={d.name}>
    <div className="bpic"><img src={buildingPic(b.b, Math.max(1, b.lv), g.nat)} width={380} height={253} alt="" /></div>
    {b.who ? <p className="lead">{b.who.name}, Olympic champion.</p> : <p className="lead">{d.does}</p>}
    {b.wip > 0 && <p className="note good">Building works: {b.wip} month{b.wip > 1 ? 's' : ''} to go.{b.lv > 0 && d.sports ? ' Training is a little disturbed.' : ''}</p>}
    {d.max > 1 && b.lv > 0 && <><div className="levels" aria-label={`Level ${b.lv} of 5`}>{[1, 2, 3, 4, 5].map((i) => <span key={i} className={`${i <= b.lv ? 'on' : ''} ${i === std ? 'std' : ''}`}><b>{i}</b><small>{LEVEL_FROM[i]}</small></span>)}</div>
      <p className={`note ${q < 1 ? 'bad' : q > 1 ? 'good' : ''}`}>{q < 1 ? `Outdated. The world now expects level ${std}, so this works at ${Math.round(q * 100)}% and draws fewer people.` : q > 1 ? `Ahead of its time: works at ${Math.round(q * 100)}% and draws better people.` : 'Up to the standard of the day.'}</p>
      {G.forks(b) && b.lv < d.max && (!why || why === 'Not enough money') ? <><h3>Upgrade to level {b.lv + 1} <Coin v={G.upgradePrice(g, b)} /></h3><div className="two">{([['big', 'Extend it', 'Room for two more athletes'], ['fine', 'Finer equipment', 'Everyone here trains 6% better']] as const).map(([k, t, s]) => <button type="button" key={k} className="opt" disabled={!!why} onClick={() => { sfx.build(); setErr(act((x) => G.upgrade(x, id, k))); }}><b>{t}</b><small>{s}</small></button>)}</div></>
      : <Btn kind="main" cls="wide" off={!!why} sound="build" on={() => setErr(act((x) => G.upgrade(x, id)))}>{b.lv >= d.max ? 'Fully upgraded' : why && why !== 'Not enough money' ? why : <>Upgrade to level {b.lv + 1} <Coin v={G.upgradePrice(g, b)} /></>}</Btn>}{why === 'Not enough money' && <p className="hint">Not enough money yet.</p>}{why?.startsWith('Research') && <Btn on={() => ui({ panel: { k: 'research', id: `plans${b.lv + 1}` } })}>Open research</Btn>}</>}
    {near.length > 0 && <section><h3>Next door</h3><ul className="near">{near.map((n) => <li key={n.k} className={n.on ? 'on' : ''}><Icon n={n.on ? 'check' : 'close'} s={16} />{BUILDINGS[n.k].name}</li>)}</ul><p className="hint">These help most when they stand right beside a venue.</p></section>}
    {here.length > 0 && <section><h3>Training here</h3><div className="mini">{here.map((a) => <button type="button" key={a.id} title={a.name} onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}><AFace g={g} a={a} s={52} /></button>)}</div></section>}
    {b.b === 'dorm' && <p className="note">{boarders(g)} of {beds(g)} beds taken on campus. People from far away only join if there is a bed.</p>}
    <footer><Btn on={() => ui({ placing: { b: b.b, move: id, ok: false, why: null, helps: [], sx: 0, sy: 0 }, panel: null })} off={g.money < G.moveCost(g, b) || b.wip > 0}>Move <Coin v={G.moveCost(g, b)} /></Btn>{b.b !== 'hq' && <Btn kind="quiet" on={() => { const e = act((x) => G.demolish(x, id)); if (e) setErr(e); else ui({ panel: null }); }}>Demolish</Btn>}</footer>
    {err && <p className="note bad" role="alert">{err}</p>}
  </Side>;
}

// ---------- athletes ----------
const flags = (g: Game, a: Athlete): Array<[string, 'bad' | 'warn' | 'good']> => {
  const o: Array<[string, 'bad' | 'warn' | 'good']> = [];
  if (a.inj > 0) o.push([`Injured, ${Math.ceil(a.inj)} mo`, 'bad']); if (a.up && a.up > g.t) o.push(['Unavailable', 'bad']); const t = tired(a); if (t && !a.inj) o.push([t, 'warn']);
  if (a.sport === 'rowing' && !a.partner) o.push(['Needs a partner', 'warn']); if (a.sport === 'equestrian' && !a.horse) o.push(['Needs a horse', 'warn']);
  if (yearOf(g) >= g.next - 1 && g.next >= 1924 && !a.team && a.inj === 0) o.push(G.qualified(g, a, g.next) ? ['Qualified', 'good'] : ['Not qualified', 'warn']);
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
/** Teams have no weekly plan, and somebody without a partner or a horse needs that first. */
const a0 = (g: Game, id: number) => { const a = g.athletes.find((x) => x.id === id); return !!a && (!!a.team || (a.sport === 'equestrian' && !a.horse)); };
export function AthletePanel({ g, id }: { g: Game; id: number }) {
  const a = g.athletes.find((x) => x.id === id), [bye, setBye] = useState(false), [tab, setTab] = useState<'train' | 'plan' | 'career'>(a0(g, id) ? 'plan' : 'train'), [err, setErr] = useState<string | null>(null); if (!a) return null;
  const y = yearOf(g), d = SPORTS[a.sport], e = eventOf(a.ev), o = outlook(g, a), h = headline(g, a), auto = !!g.auto[a.sport] && !a.team, age = ageOf(g, a), evs = eventsSoon(y).filter((x) => eligible(a, x));
  const mate = g.athletes.find((x) => x.id === a.partner), free = a.sport === 'rowing' ? g.athletes.filter((x) => x.id !== a.id && x.sport === 'rowing' && x.sex === a.sex && x.id !== a.partner) : [];
  const set = (f: (q: Athlete) => void) => act((x) => { const q = x.athletes.find((z) => z.id === id)!; f(q); });
  const all = [...g.athletes].sort((p, q) => outlook(g, q).d - outlook(g, p).d), at = all.indexOf(a), step = (n: number) => ui({ panel: { k: 'athlete', id: all[(at + n + all.length) % all.length].id } }), two = G.secondOf(g, a);
  return <Side title={a.name} back={{ k: 'squad' }} tools={all.length > 1 && <span className="tool"><button type="button" className="ib" onClick={() => step(-1)} aria-label="Previous athlete"><span className="lft"><Icon n="up" /></span></button><button type="button" className="ib" onClick={() => step(1)} aria-label="Next athlete"><span className="rgt"><Icon n="up" /></span></button></span>}>
    <div className="hero"><AFace g={g} a={a} s={108} /><div><p>{eventLabel(e, y)}{a.team ? '' : `, ${age} years old`}</p><p className="num">{h.big}</p><p className="sub">{h.l}{h.goal && <><br />{h.goal}</>}</p><Medals m={a.medals} /></div></div>
    <div className="outl"><em className={o.c}>{o.t}</em>{!a.team && <span>{lovesText(a)}{a.trait !== 'none' && <>. <b title={TRAITS[a.trait].does}>{TRAITS[a.trait].name}</b></>}</span>}</div>
    <GoldBar g={g} a={a} big />
    {flags(g, a).length > 0 && <p className="flags">{flags(g, a).map(([t, c]) => <em key={t} className={`tag ${c}`}>{t}</em>)}</p>}
    <Seg label="View" v={tab} set={setTab} opts={[...(a.team ? [] : [{ v: 'train' as const, l: 'Training' }]), { v: 'plan' as const, l: a.team ? 'Programme' : 'Competing' }, { v: 'career' as const, l: 'Career' }]} />
    {auto && tab !== 'career' && <div className="note good">The coach runs this programme. <Btn kind="quiet" on={() => act((x) => { delete x.auto[a.sport]; })}>Take over</Btn></div>}
    {tab === 'career' ? <Career g={g} a={a} /> : tab === 'train' && !a.team ? <><CoachPick g={g} id={id} /><Abilities g={g} a={a} />
      {!auto && <><h3>Plan <small>{a.prog ? PROGS.find((p) => p.id === a.prog)!.does : 'You set every week yourself'}</small></h3><div className="chips" role="group" aria-label="Standing plan">{PROGS.map((p) => <button type="button" key={p.id} title={p.does} aria-pressed={a.prog === p.id} className={a.prog === p.id ? 'on' : ''} onClick={() => { sfx.click(); act((x) => { const q = x.athletes.find((z) => z.id === id)!; q.prog = p.id as ProgId; follow(x, q); }); }}>{p.name}</button>)}<button type="button" aria-pressed={!a.prog} className={!a.prog ? 'on' : ''} onClick={() => set((q) => { q.prog = undefined; })}>By hand</button></div></>}
      <Week g={g} a={a} off={auto || !!a.prog} /></> : <>
      {a.team && <CoachPick g={g} id={id} />}
      <p className="keyline" style={{ borderColor: d.color }}><b>{d.key}.</b> {d.how}</p>
      <fieldset disabled={auto || (!!a.prog && !a.team)}>
        {a.prog && !auto && !a.team && <p className="hint">The {PROGS.find((p) => p.id === a.prog)!.name.toLowerCase()} plan decides this. Choose “By hand” under Training to change it.</p>}
        <h3>Local meetings <small><Coin v={[0, 0.5, 1.25][a.comp] * costScale(y) * (a.team ? 2 : 1)} /> a month</small></h3><Seg label="Competitions" v={a.comp} set={(v: Comp) => set((q) => { q.comp = v; })} opts={[{ v: 0, l: 'Stay home' }, { v: 1, l: 'Some' }, { v: 2, l: 'Full season' }]} />
        {d.levers.length > 0 && <><h3>{({ gymnastics: 'Routine', cycling: 'The bike', wrestling: 'Sparring', archery: 'Where to practise', football: 'Youth clubs', judo: 'Weight', triathlon: 'Focus', climbing: 'Style' } as Partial<Record<SportId, string>>)[a.sport]}</h3><Seg label="Focus" v={a.lever} set={(v) => set((q) => { q.lever = v; })} opts={d.levers.map((l) => ({ v: l.id, l: l.label, h: <>{l.hint}{l.cost ? <> <Coin v={l.cost * 0.55 * costScale(y)} /></> : null}</> }))} /></>}
        {a.sport === 'climbing' && <p className="hint">{y >= g.next - 1 ? `The ${g.next} routes will reward ${['power', 'balance', 'endurance'][g.route]}.` : 'The route style is announced the year before the Games.'}</p>}
        {a.sport === 'archery' && <p className="hint">{hostOf(g.next).city} is {hostOf(g.next).wind > 0.55 ? 'a windy place' : hostOf(g.next).wind > 0.35 ? 'breezy at times' : 'a calm place'}.</p>}
        {a.sport === 'rowing' && <><h3>In the boat with</h3>{mate && <p className="mate"><AFace g={g} a={mate} s={44} /> {mate.name}</p>}{free.length ? <div className="picks">{free.map((f) => <Btn key={f.id} on={() => act((x) => { for (const q of x.athletes) if (q.partner === a.id || q.partner === f.id) q.partner = undefined; pair(x.athletes.find((q) => q.id === a.id)!, x.athletes.find((q) => q.id === f.id)!); })}>{mate ? 'Switch to' : 'Pair with'} {f.name}</Btn>)}</div> : !mate && <p className="hint">Sign a second rower to make a pair.</p>}</>}
        {a.sport === 'equestrian' && <><h3>{a.horse ? 'Change horse' : 'Buy a horse'}</h3><div className="picks">{G.HORSES.map((q, i) => { const c = Math.round((q.cost * costScale(y)) / 5) * 5; return <Btn key={q.n} off={g.money < c} sound="coin" on={() => setErr(act((x) => G.buyHorse(x, x.athletes.find((z) => z.id === id)!, i)))}>{q.n} <Coin v={c} /></Btn>; })}</div></>}
        {a.squad && <><h3>Selection</h3><Seg label="Selection" v={a.squad.pol} set={(v) => set((q) => { q.squad!.pol = v; })} opts={[{ v: 'renew', l: 'Bring in youngsters', h: 'Younger, but strangers' }, { v: 'blend', l: 'Mix', h: 'A bit of both' }, { v: 'keep', l: 'Same eleven', h: 'Know each other, get older' }]} /><p className="hint">A team is best around 27 years old and when it has played together for long.</p></>}
        {evs.length > 1 && <label className="field">Main event <select value={a.ev} onChange={(q) => set((z) => setEvent(z, q.target.value))}>{evs.map((x) => <option key={x.id} value={x.id}>{eventLabel(x, y)}</option>)}</select></label>}
        {evs.length > 1 && !a.team && !['rowing', 'tennis', 'equestrian'].includes(a.sport) && <label className="field">Second event <select value={a.second === null ? 'none' : a.second ?? 'auto'} onChange={(q) => set((z) => { z.second = q.target.value === 'none' ? null : q.target.value === 'auto' ? undefined : q.target.value; })}><option value="auto">Coach decides{a.second === undefined ? ` (${two ? two.name : 'none'})` : ''}</option><option value="none">None</option>{evs.filter((x) => x.id !== a.ev).map((x) => <option key={x.id} value={x.id}>{eventLabel(x, y)}</option>)}</select></label>}
      </fieldset>
      <h3>Condition</h3>
      <div className="meters">{a.sport !== 'football' && <Meter l={d.gauge} v={a.g} hint={d.gaugeHint} tone={a.g > 60 ? 'good' : a.g < 35 ? 'warn' : undefined} />}{!a.team && <><Meter l="Nerve" v={a.nerve} hint="Grows by competing. Below 62 it costs them at the Games." /><Meter l="Form" v={a.form} to={forecast(g, a).form} hint="Current sharpness. Competitions and Steady training raise it." /></>}</div>
      <p className="hint">{d.gaugeHint}</p>
      {!a.team && <footer>{bye ? <><span>Let {a.name} go for good?</span><Btn kind="main" on={() => { act((x) => G.leave(x, x.athletes.find((z) => z.id === id)!)); ui({ panel: { k: 'squad' } }); }}>Release</Btn><Btn on={() => setBye(false)}>Keep</Btn></> : <><span className="hint">Costs <Coin v={stipend(g, a)} /> a month</span><Btn kind="quiet" on={() => setBye(true)}>Release athlete</Btn></>}</footer>}
      {err && <p className="note bad" role="alert">{err}</p>}
    </>}
  </Side>;
}
function Career({ g, a }: { g: Game; a: Athlete }) {
  const evs = Object.entries(a.bests), std = g.next >= 1924 && !a.team && a.sport !== 'tennis' && eventOf(a.ev).gold && eventOf(a.ev).unit !== 'pts' ? fmt(eventOf(a.ev), markValue(eventOf(a.ev), standardOf(g.next), g.next)) : '';
  return <><p className="hint">On campus since {Math.floor(1893 + a.since / 12)}.{a.games.length ? ` Games: ${a.games.join(', ')}.` : ''}{std ? ` Olympic standard ${std}.` : ''}</p>
    {evs.length > 0 && <ul className="pbs">{evs.map(([e, b]) => <li key={e}><small>{eventLabel(eventOf(e), yearOf(g))}</small><b>{b.mark}</b><small>{b.y}</small></li>)}</ul>}
    {a.hist.length > 1 && <><h3>Level over the years <small>dashed: what wins in {g.next}</small></h3><div className="chart"><Line pts={a.hist} mark={goldLevel(g.next)} label={`From ${Math.round(a.hist[0][1])} to ${Math.round(a.skill)}`} /><span><b>{1893 + Math.floor(a.hist[0][0] / 12)}</b><b>{yearOf(g)}</b></span></div></>}
    {a.story.length > 0 && <><h3>Story</h3><ol className="story">{[...a.story].reverse().map((s, i) => <li key={i}><b>{s.y}</b><span>{s.t}</span></li>)}</ol></>}
    {a.vs.length > 0 && <><h3>Rivals</h3><ul className="vs">{a.vs.slice(0, 5).map((v) => <li key={v.id}><Flag c={v.c} w={24} /><span className="who">{v.n}</span><b className={v.w > v.l ? 'good' : v.w < v.l ? 'no' : ''}>{v.w} : {v.l}</b></li>)}</ul></>}
    <h3>Results</h3>{a.log.length ? <table className="tbl"><tbody>{[...a.log].reverse().slice(0, 40).map((l, i) => <tr key={i} className={l.k === 'games' ? 'hot' : ''}><td>{l.y}</td><td>{l.what}{l.ev !== a.ev && <small> {eventOf(l.ev).name}</small>}</td><td className="r">{l.mark ?? ''}</td><td><Place n={l.place} /></td></tr>)}</tbody></table> : <p className="hint">No big competitions yet.</p>}</>;
}

// ---------- sports ----------
export function SportsPanel({ g }: { g: Game }) {
  const y = yearOf(g), open = openSports(g), soon = new Set(eventsSoon(y).map((e) => e.sport)), l = SPORT_LIST.filter((s) => soon.has(s.id)).sort((a, b) => Number(open.includes(b.id)) - Number(open.includes(a.id)) || g.athletes.filter((q) => q.sport === b.id).length - g.athletes.filter((q) => q.sport === a.id).length);
  return <Side title="Sports" tools={<span className="tool">{eventsIn(g.next).length} events in {g.next}</span>}>
    <ul className="sports">{l.map((s) => { const on = open.includes(s.id), who = g.athletes.filter((a) => a.sport === s.id), c = who.filter((a) => a.coach !== undefined).length; return <li key={s.id} className={on ? '' : 'shut'}><button type="button" onClick={() => ui({ panel: { k: 'sport', id: s.id } })}><i style={{ background: s.color }} /><span className="who"><b>{s.name}</b><small>{s.key}</small></span>{on ? <span className="faces">{who.slice(0, 3).map((a) => <AFace key={a.id} g={g} a={a} s={34} />)}{who.length > 3 && <em>+{who.length - 3}</em>}{!who.length && <small>No athletes</small>}{g.auto[s.id] ? <em className="tag good">Coaches run it</em> : who.length && c < who.length ? <em className="tag warn">{who.length - c} without coach</em> : null}</span> : <span className="faces"><Icon n="lock" s={16} /><small>{BUILDINGS[s.home].name}</small></span>}</button></li>; })}</ul>
  <p className="hint">A selection of the real programme.{g.next < 1924 ? ' Women first competed in 1900; their events join here from 1924.' : ''}</p>
  </Side>;
}
export function SportPanel({ g, id }: { g: Game; id: SportId }) {
  const s = SPORTS[id], y = yearOf(g), home = homeOf(g, id), evs = eventsSoon(y).filter((e) => e.sport === id), [err, setErr] = useState<string | null>(null), cs = g.coaches.map((q) => { const l = g.athletes.filter((a) => a.sport === id && a.coach === q.id); return { q, n: l.length, v: l.reduce((n, a) => n + G.fit(q, a.ev), 0) / Math.max(1, l.length) }; }).filter((x) => x.n);
  return <Side title={s.name} back={{ k: 'sports' }}>
    <p className="keyline" style={{ borderColor: s.color }}><b>{s.key}.</b> {s.how}</p>
    {!home && <div className="note bad">Needs a {BUILDINGS[s.home].name.toLowerCase()}. {BUILDINGS[s.home].from <= y ? <Btn kind="quiet" on={() => ui({ panel: { k: 'build' } })}>Open the build menu</Btn> : `The sport arrives in ${BUILDINGS[s.home].from}.`}</div>}
    {home && id !== 'football' && <div className="draws"><span><b>{appeal(g, id).total}</b><small>appeal to talent</small></span><span><b>{placesOf(g, id).used}/{placesOf(g, id).of}</b><small>training places</small></span><Btn on={() => ui({ panel: { k: 'trials', sport: id } })}>Hold trials</Btn></div>}
    {home && <><h3>Coaching</h3><ul className="teach">{cs.map(({ q, n, v }) => <li key={q.id}><button type="button" onClick={() => ui({ panel: { k: 'coaches', id: q.id } })}><CFace g={g} c={q} s={44} /><span className="who"><b>{q.name}</b><small>{coachTitle(q.sk)}, {n} here</small></span><Fit v={v} /></button></li>)}{!cs.length && <li className="hint">Nobody coaches this sport. Progress is slow.</li>}</ul><Btn on={() => ui({ panel: { k: 'coaches' } })}>Assign coaches</Btn>
      {id !== 'football' && <Switch on={!!g.auto[id]} set={() => (g.coaches.length ? act((x) => { if (x.auto[id]) delete x.auto[id]; else x.auto[id] = true; }) : setErr('Hire a coach first.'))} t="Let the coaches run it" s="They recruit each March, assign, plan and compete. A little less effective than you." />}</>}
    {err && <p className="note bad" role="alert">{err}</p>}
    <h3>Events</h3>
    <ul className="evs">{evs.map((e) => { const who = g.athletes.filter((a) => a.ev === e.id); return <li key={e.id}><span><b>{eventLabel(e, g.next)}</b><small>{e.from > y ? `New in ${e.from}. ` : ''}{e.gold && e.unit !== 'pts' ? `About ${fmt(e, markValue(e, goldLevel(g.next), g.next))} wins. ` : ''}<Asks ev={e.id} /></small></span><span className="faces">{who.map((a) => <button type="button" key={a.id} title={a.name} onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}><AFace g={g} a={a} s={40} /></button>)}{!who.length && <small>Nobody yet</small>}</span></li>; })}</ul>
  </Side>;
}

export function PanelView({ g }: { g: Game }) {
  const p = S.ui.panel; if (!p) return null;
  switch (p.k) { case 'build': return <BuildPanel key={p.tab ?? ''} g={g} tab={p.tab} />; case 'office': return <OfficePanel g={g} />; case 'season': return <SeasonPanel key={p.key ?? ''} g={g} at={p.key} />; case 'coaches': return <CoachesPanel key={`${p.id ?? ''}${(p as { tab?: string }).tab ?? ''}`} g={g} id={p.id} tab={(p as { tab?: string }).tab} />; case 'squad': return <SquadPanel key={p.sport ?? ''} g={g} sport={p.sport} />; case 'athlete': return <AthletePanel key={p.id} g={g} id={p.id} />; case 'sports': return <SportsPanel g={g} />; case 'sport': return <SportPanel key={p.id} g={g} id={p.id} />; case 'money': return <MoneyPanel key={p.tab ?? ''} g={g} tab={p.tab} />; case 'trials': return <TrialsPanel key={p.sport ?? ''} g={g} sport={p.sport} />; case 'research': return <ResearchPanel key={p.id ?? ''} g={g} id={p.id} />; case 'world': return <WorldPanel key={`${p.tab ?? ''}${p.ev ?? ''}`} g={g} tab={p.tab} ev={p.ev} />; case 'building': return <BuildingPanel key={p.id} g={g} id={p.id} />; }
}
