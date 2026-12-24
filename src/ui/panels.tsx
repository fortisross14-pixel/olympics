import { useState } from 'react';
import { BUILDINGS, BUILDING_LIST, LAND, LEVEL_FROM, standardLevel } from '../data/buildings';
import { country } from '../data/countries';
import { hostOf } from '../data/methods';
import { SPORTS, SPORT_LIST, eventLabel, eventOf, eventsIn, eventsSoon, goldLevel, type SportId } from '../data/sports';
import { ageOf, appeal, beds, boarders, coachFee, coachWage, costScale, eligible, eraDiff, forecast, homeOf, openSports, pair, placesOf, qualified, quality, setEvent, standardOf, stipend, touching, worldRank } from '../sim/athletes';
import * as G from '../sim/game';
import { TRAITS, type Athlete, type Comp, type Game } from '../sim/types';
import { fmt, markValue, yearOf } from '../sim/world';
import { S, act, ui } from '../store';
import { buildingPic } from '../three/portrait';
import { AFace, Btn, Coin, Face, Flag, GoldBar, Icon, tint, Medals, Meter, Place, Seg, Stars, outlook, tired } from './bits';
import { ResearchPanel } from './research';
import { Side } from './side';
import { Abilities, Week, lovesText, specialtyText } from './training';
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
    {b.wip > 0 && <p className="note good">Building works: {b.wip} month{b.wip > 1 ? 's' : ''} to go.</p>}
    {d.max > 1 && b.lv > 0 && <><div className="levels" aria-label={`Level ${b.lv} of 5`}>{[1, 2, 3, 4, 5].map((i) => <span key={i} className={`${i <= b.lv ? 'on' : ''} ${i === std ? 'std' : ''}`}><b>{i}</b><small>{LEVEL_FROM[i]}</small></span>)}</div>
      <p className={`note ${q < 1 ? 'bad' : q > 1 ? 'good' : ''}`}>{q < 1 ? `Outdated. The world now expects level ${std}, so this works at ${Math.round(q * 100)}% and draws fewer people.` : q > 1 ? `Ahead of its time: works at ${Math.round(q * 100)}% and draws better people.` : 'Up to the standard of the day.'}</p>
      <Btn kind="main" cls="wide" off={!!why} sound="build" on={() => setErr(act((x) => G.upgrade(x, id)))}>{b.lv >= d.max ? 'Fully upgraded' : why && why !== 'Not enough money' ? why : <>Upgrade to level {b.lv + 1} <Coin v={G.upgradePrice(g, b)} /></>}</Btn>{why === 'Not enough money' && <p className="hint">Not enough money yet.</p>}{why?.startsWith('Research') && <Btn on={() => ui({ panel: { k: 'research', id: `plans${b.lv + 1}` } })}>Open research</Btn>}</>}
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
  if (yearOf(g) >= g.next - 1 && g.next >= 1924 && !a.team && a.inj === 0) o.push(qualified(g, a, g.next) ? ['Qualified', 'good'] : ['Not qualified', 'warn']);
  return o;
};
export function SquadPanel({ g }: { g: Game }) {
  const y = yearOf(g), l = [...g.athletes].sort((a, b) => outlook(g, b).d - outlook(g, a).d);
  return <Side title="Athletes" tools={<span className="tool"><Icon n="bed" s={18} /> {boarders(g)}/{beds(g)} beds</span>}>
    {!l.length && <><p className="lead">Nobody trains here yet.</p><Btn kind="main" on={() => ui({ panel: { k: 'trials' } })}>Hold trials</Btn></>}
    <ul className="rows">{l.map((a) => { const o = outlook(g, a); return <li key={a.id}><button type="button" onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}><AFace g={g} a={a} s={56} /><span className="who"><b>{a.name}</b><small>{eventLabel(eventOf(a.ev), y)}{a.team ? '' : `, ${ageOf(g, a)}`}</small><GoldBar g={g} a={a} /></span><span className="st"><em className={o.c}>{o.t}</em>{flags(g, a).slice(0, 1).map(([t, c]) => <em key={t} className={`tag ${c}`}>{t}</em>)}<Medals m={a.medals} /></span></button></li>; })}</ul>
    {l.length > 0 && <p className="hint">The gold post on each bar marks what usually wins in {g.next}. The pale part is how far the scouts think they can go.</p>}
  </Side>;
}
/** The number people talk about in this sport. */
export function headline(g: Game, a: Athlete): { big: string; l: string; goal?: string } {
  const e = eventOf(a.ev), y = g.next;
  if (a.sport === 'tennis') return { big: `No. ${worldRank(a)}`, l: 'world ranking', goal: y >= 1924 ? 'top 16 are invited' : 'the best get kind draws' };
  if (a.sport === 'gymnastics') return { big: `Level ${a.diff}`, l: 'routine', goal: `level ${Math.round(eraDiff(y))} wins these days` };
  if (e.gold && e.unit !== 'pts') return { big: a.pb?.mark ?? 'No mark yet', l: a.pb ? 'personal best' : 'compete to set one', goal: `about ${fmt(e, markValue(e, goldLevel(y), y))} wins in ${y}` };
  if (a.sport === 'equestrian') return { big: a.horse?.name ?? 'No horse', l: a.horse ? `horse, quality ${a.horse.q}` : 'buy one below' };
  if (a.sport === 'football') return { big: `${Math.round(a.g)}%`, l: 'youth system' };
  return { big: `${Math.round(a.g)}`, l: SPORTS[a.sport].gauge.toLowerCase() };
}
/** Teams have no weekly plan, and somebody without a partner or a horse needs that first. */
const a0 = (g: Game, id: number) => { const a = g.athletes.find((x) => x.id === id); return !!a && (!!a.team || (a.sport === 'equestrian' && !a.horse)); };
export function AthletePanel({ g, id }: { g: Game; id: number }) {
  const a = g.athletes.find((x) => x.id === id), [bye, setBye] = useState(false), [tab, setTab] = useState<'train' | 'plan' | 'career'>(a0(g, id) ? 'plan' : 'train'), [err, setErr] = useState<string | null>(null); if (!a) return null;
  const y = yearOf(g), d = SPORTS[a.sport], e = eventOf(a.ev), o = outlook(g, a), h = headline(g, a), auto = !!g.auto[a.sport] && !a.team, age = ageOf(g, a), evs = eventsSoon(y).filter((x) => eligible(a, x));
  const mate = g.athletes.find((x) => x.id === a.partner), free = a.sport === 'rowing' ? g.athletes.filter((x) => x.id !== a.id && x.sport === 'rowing' && x.sex === a.sex && x.id !== a.partner) : [];
  const set = (f: (q: Athlete) => void) => act((x) => { const q = x.athletes.find((z) => z.id === id)!; f(q); });
  return <Side title={a.name} back={{ k: 'squad' }}>
    <div className="hero"><AFace g={g} a={a} s={108} /><div><p>{eventLabel(e, y)}{a.team ? '' : `, ${age} years old`}</p><p className="num">{h.big}</p><p className="sub">{h.l}{h.goal && <><br />{h.goal}</>}</p><Medals m={a.medals} /></div></div>
    <div className="outl"><em className={o.c}>{o.t}</em>{!a.team && <span>{lovesText(a)}{a.trait !== 'none' && <>. <b title={TRAITS[a.trait].does}>{TRAITS[a.trait].name}</b></>}</span>}</div>
    <GoldBar g={g} a={a} big />
    {flags(g, a).length > 0 && <p className="flags">{flags(g, a).map(([t, c]) => <em key={t} className={`tag ${c}`}>{t}</em>)}</p>}
    <Seg label="View" v={tab} set={setTab} opts={[...(a.team ? [] : [{ v: 'train' as const, l: 'Training' }]), { v: 'plan' as const, l: a.team ? 'Programme' : 'Competing' }, { v: 'career' as const, l: 'Career' }]} />
    {auto && tab !== 'career' && <div className="note good">The coach runs this programme. <Btn kind="quiet" on={() => act((x) => { delete x.auto[a.sport]; })}>Take over</Btn></div>}
    {tab === 'career' ? <Career g={g} a={a} /> : tab === 'train' && !a.team ? <><Abilities g={g} a={a} /><Week g={g} a={a} off={auto} /></> : <>
      <p className="keyline" style={{ borderColor: d.color }}><b>{d.key}.</b> {d.how}</p>
      <fieldset disabled={auto}>
        <h3>Competitions <small><Coin v={[0, 0.5, 1.25][a.comp] * costScale(y) * (a.team ? 2 : 1)} /> a month</small></h3><Seg label="Competitions" v={a.comp} set={(v: Comp) => set((q) => { q.comp = v; })} opts={[{ v: 0, l: 'Stay home' }, { v: 1, l: 'Some' }, { v: 2, l: 'Full season' }]} />
        {d.levers.length > 0 && <><h3>{({ gymnastics: 'Routine', cycling: 'The bike', wrestling: 'Sparring', archery: 'Where to practise', football: 'Youth clubs', judo: 'Weight', triathlon: 'Focus', climbing: 'Style' } as Partial<Record<SportId, string>>)[a.sport]}</h3><Seg label="Focus" v={a.lever} set={(v) => set((q) => { q.lever = v; })} opts={d.levers.map((l) => ({ v: l.id, l: l.label, h: <>{l.hint}{l.cost ? <> <Coin v={l.cost * 0.55 * costScale(y)} /></> : null}</> }))} /></>}
        {a.sport === 'climbing' && <p className="hint">{y >= g.next - 1 ? `The ${g.next} routes will reward ${['power', 'balance', 'endurance'][g.route]}.` : 'The route style is announced the year before the Games.'}</p>}
        {a.sport === 'archery' && <p className="hint">{hostOf(g.next).city} is {hostOf(g.next).wind > 0.55 ? 'a windy place' : hostOf(g.next).wind > 0.35 ? 'breezy at times' : 'a calm place'}.</p>}
        {a.sport === 'rowing' && <><h3>In the boat with</h3>{mate && <p className="mate"><AFace g={g} a={mate} s={44} /> {mate.name}</p>}{free.length ? <div className="picks">{free.map((f) => <Btn key={f.id} on={() => act((x) => { for (const q of x.athletes) if (q.partner === a.id || q.partner === f.id) q.partner = undefined; pair(x.athletes.find((q) => q.id === a.id)!, x.athletes.find((q) => q.id === f.id)!); })}>{mate ? 'Switch to' : 'Pair with'} {f.name}</Btn>)}</div> : !mate && <p className="hint">Sign a second rower to make a pair.</p>}</>}
        {a.sport === 'equestrian' && <><h3>{a.horse ? 'Change horse' : 'Buy a horse'}</h3><div className="picks">{G.HORSES.map((q, i) => { const c = Math.round((q.cost * costScale(y)) / 5) * 5; return <Btn key={q.n} off={g.money < c} sound="coin" on={() => setErr(act((x) => G.buyHorse(x, x.athletes.find((z) => z.id === id)!, i)))}>{q.n} <Coin v={c} /></Btn>; })}</div></>}
        {evs.length > 1 && <label className="field">Main event <select value={a.ev} onChange={(q) => set((z) => setEvent(z, q.target.value))}>{evs.map((x) => <option key={x.id} value={x.id}>{eventLabel(x, y)}</option>)}</select></label>}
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
  return <><p className="hint">On campus since {Math.floor(1893 + a.since / 12)}.{a.games.length ? ` Games: ${a.games.join(', ')}.` : ''}{a.pb ? ` Personal best ${a.pb.mark} in ${a.pb.y}.` : ''}{g.next >= 1924 && !a.team && a.sport !== 'tennis' && eventOf(a.ev).gold && eventOf(a.ev).unit !== 'pts' ? ` Olympic standard ${fmt(eventOf(a.ev), markValue(eventOf(a.ev), standardOf(g.next), g.next))}.` : ''}</p>
    {a.log.length ? <table className="tbl"><tbody>{[...a.log].reverse().map((l, i) => <tr key={i} className={l.what.includes('Games') ? 'hot' : ''}><td>{l.y}</td><td>{l.what}</td><td className="r">{l.mark ?? ''}</td><td><Place n={l.place} /></td></tr>)}</tbody></table> : <p className="lead">No big competitions yet.</p>}</>;
}

// ---------- sports ----------
export function SportsPanel({ g }: { g: Game }) {
  const y = yearOf(g), open = openSports(g), soon = new Set(eventsSoon(y).map((e) => e.sport)), l = SPORT_LIST.filter((s) => soon.has(s.id)).sort((a, b) => Number(open.includes(b.id)) - Number(open.includes(a.id)) || g.athletes.filter((q) => q.sport === b.id).length - g.athletes.filter((q) => q.sport === a.id).length);
  return <Side title="Sports" tools={<span className="tool">{eventsIn(g.next).length} events in {g.next}</span>}>
    <ul className="sports">{l.map((s) => { const on = open.includes(s.id), who = g.athletes.filter((a) => a.sport === s.id), c = g.coaches[s.id]; return <li key={s.id} className={on ? '' : 'shut'}><button type="button" onClick={() => ui({ panel: { k: 'sport', id: s.id } })}><i style={{ background: s.color }} /><span className="who"><b>{s.name}</b><small>{s.key}</small></span>{on ? <span className="faces">{who.slice(0, 3).map((a) => <AFace key={a.id} g={g} a={a} s={34} />)}{who.length > 3 && <em>+{who.length - 3}</em>}{!who.length && <small>No athletes</small>}{g.auto[s.id] ? <em className="tag good">Coach runs it</em> : c ? <Stars n={c.q} /> : null}</span> : <span className="faces"><Icon n="lock" s={16} /><small>{BUILDINGS[s.home].name}</small></span>}</button></li>; })}</ul>
  </Side>;
}
export function SportPanel({ g, id }: { g: Game; id: SportId }) {
  const s = SPORTS[id], y = yearOf(g), home = homeOf(g, id), c = g.coaches[id], evs = eventsSoon(y).filter((e) => e.sport === id), [err, setErr] = useState<string | null>(null), [pick, setPick] = useState(false);
  return <Side title={s.name} back={{ k: 'sports' }}>
    <p className="keyline" style={{ borderColor: s.color }}><b>{s.key}.</b> {s.how}</p>
    {!home && <div className="note bad">Needs a {BUILDINGS[s.home].name.toLowerCase()}. {BUILDINGS[s.home].from <= y ? <Btn kind="quiet" on={() => ui({ panel: { k: 'build' } })}>Open the build menu</Btn> : `The sport arrives in ${BUILDINGS[s.home].from}.`}</div>}
    {home && id !== 'football' && <div className="draws"><span><b>{appeal(g, id).total}</b><small>appeal to talent</small></span><span><b>{placesOf(g, id).used}/{placesOf(g, id).of}</b><small>training places</small></span><Btn on={() => ui({ panel: { k: 'trials', sport: id } })}>Hold trials</Btn></div>}
    <h3>Coach</h3>
    {c ? <div className="coach"><Face f={{ seed: c.seed, sex: c.sex, nat: g.nat, age: y - c.born, year: y, outfit: 'coach' }} s={64} bg="#cfd9d2" /><span className="who"><b>{c.name}</b><small>{specialtyText(c.sp) || c.ex || 'Coach'}</small><small><Coin v={coachWage(g, c)} /> a month</small><Stars n={c.q} /></span><Btn kind="quiet" on={() => act((x) => G.fireCoach(x, id))}>Dismiss</Btn></div> : <p className="hint">Without a coach, progress is slow and nobody can run the programme for you.</p>}
    {c && id !== 'football' && <button type="button" role="switch" aria-checked={!!g.auto[id]} className={`switch ${g.auto[id] ? 'on' : ''}`} onClick={() => act((x) => { if (x.auto[id]) delete x.auto[id]; else x.auto[id] = true; })}><i /><span><b>Let the coach run it</b><small>Recruits each March, plans every week and competes on its own. A little less effective than you.</small></span></button>}
    <Btn on={() => setPick(!pick)}>{pick ? 'Close the list' : c ? 'Look for another coach' : 'Hire a coach'}</Btn>
    {pick && <ul className="hires">{g.pool.map((p) => <li key={p.id}><Face f={{ seed: p.seed, sex: p.sex, nat: g.nat, age: y - p.born, year: y, outfit: 'coach' }} s={52} bg="#cfd9d2" /><span className="who"><b>{p.name}</b><small>{specialtyText(p.sp)}</small><Stars n={p.q} /></span><Btn kind="main" sound="coin" off={g.money < coachFee(g, p)} on={() => { const e = act((x) => G.hire(x, id, p.id)); setErr(e); if (!e) setPick(false); }}>Hire <Coin v={coachFee(g, p)} /></Btn></li>)}{!g.pool.length && <li>New candidates arrive in January.</li>}</ul>}
    {err && <p className="note bad" role="alert">{err}</p>}
    <h3>Events</h3>
    <ul className="evs">{evs.map((e) => { const who = g.athletes.filter((a) => a.ev === e.id); return <li key={e.id}><span><b>{eventLabel(e, g.next)}</b><small>{e.from > y ? `New in ${e.from}. ` : ''}{e.gold && e.unit !== 'pts' ? `About ${fmt(e, markValue(e, goldLevel(g.next), g.next))} wins` : ''}</small></span><span className="faces">{who.map((a) => <button type="button" key={a.id} title={a.name} onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}><AFace g={g} a={a} s={40} /></button>)}{!who.length && <small>Nobody yet</small>}</span></li>; })}</ul>
  </Side>;
}

// ---------- money ----------
export function MoneyPanel({ g }: { g: Game }) {
  const L = G.ledger(g), top = Math.max(...L.in.map((x) => x[1]), ...L.out.map((x) => x[1]), 1), row = ([n, v]: [string, number], c: string) => <li key={n}><span>{n}</span><i><b className={c} style={{ width: `${(Math.abs(v) / top) * 100}%` }} /></i><Coin v={v} /></li>;
  const sum = (l: Array<[string, number]>) => l.reduce((n, x) => n + x[1], 0);
  return <Side title="Money"><p className="num"><Coin v={g.money} /></p><p className={`note ${L.net < 0 ? 'bad' : 'good'}`}>{L.net < 0 ? 'You lose' : 'You gain'} <Coin v={Math.abs(L.net)} /> every month{L.net < 0 ? `, enough for ${Math.max(0, Math.floor(g.money / -L.net))} months` : ''}.</p>
    <h3>Coming in <Coin v={sum(L.in)} /></h3><ul className="ledger">{L.in.map((x) => row(x, 'in'))}</ul><h3>Going out <Coin v={sum(L.out)} /></h3><ul className="ledger">{L.out.map((x) => row(x, 'out'))}</ul>
    <p className="hint">The grant grows with the committee’s trust and a good headquarters. Medals bring fame, and fame sells tickets. Both fade.</p>
  </Side>;
}

// ---------- records ----------
export function RecordsPanel({ g }: { g: Game }) {
  const [t, setT] = useState<'games' | 'heroes' | 'marks'>('games'), [open, setOpen] = useState<number | null>(null), y = yearOf(g), tot = G.totals(g);
  const heroes = [...g.legends, ...g.athletes.filter((a) => a.medals.some(Boolean)).map((a) => ({ ...a, from: Math.floor(1893 + a.since / 12), to: 0, pb: a.pb?.mark }))].filter((l) => l.medals.some(Boolean)).sort((a, b) => b.medals[0] * 9 + b.medals[1] * 3 + b.medals[2] - (a.medals[0] * 9 + a.medals[1] * 3 + a.medals[2]));
  const all: Record<string, [number, number, number]> = {}; for (const h of g.history) for (const [n, m] of Object.entries(h.table)) { const q = (all[n] ??= [0, 0, 0]); m.forEach((v, i) => { q[i] += v; }); }
  return <Side title="Records" tools={<Medals m={tot} />}>
    <Seg label="Records" v={t} set={setT} opts={[{ v: 'games', l: 'Past Games' }, { v: 'heroes', l: 'Our heroes' }, { v: 'marks', l: 'Best marks' }]} />
    {t === 'games' && <>{!g.history.length && <p className="lead">The first Games are in Athens, 1896.</p>}<ul className="past">{[...g.history].reverse().map((h) => <li key={h.y}><button type="button" disabled={h.off === 'war'} onClick={() => setOpen(open === h.y ? null : h.y)} aria-expanded={open === h.y}><b>{h.y}</b><span>{h.off === 'war' ? 'Cancelled' : h.city}{h.off === 'boycott' ? ' (stayed home)' : ''}</span><Medals m={h.table[g.nat] ?? [0, 0, 0]} />{!h.off && <small>{ord(G.tableOf(h.table).findIndex((x) => x[0] === g.nat) + 1)}</small>}</button>{open === h.y && <div><Table t={h.table} nat={g.nat} n={6} /><table className="tbl"><tbody>{Object.entries(h.ev).map(([e, p]) => <tr key={e} className={p.some((x) => x.me) ? 'hot' : ''}><td>{eventLabel(eventOf(e), h.y)}</td><td>{p[0] && <><Flag c={p[0].c} w={18} /> {p[0].n}</>}</td><td className="r">{p[0]?.m ?? ''}</td></tr>)}</tbody></table></div>}</li>)}</ul>{g.history.length > 1 && <><h3>All-time medal table</h3><Table t={all} nat={g.nat} n={10} /></>}</>}
    {t === 'heroes' && (heroes.length ? <ul className="rows">{heroes.slice(0, 40).map((l) => <li key={l.id}><div className="row"><Face f={{ seed: l.seed, sex: l.sex, nat: g.nat, age: Math.min(30, (l.to || y) - l.born), year: Math.min(y, Math.round(l.born + 27)), sport: l.sport }} s={56} bg={tint(l.sport)} /><span className="who"><b>{l.name}</b><small>{eventLabel(eventOf(l.ev), y)}, {l.from} to {l.to || 'today'}{l.pb ? `, best ${l.pb}` : ''}</small></span><Medals m={l.medals} /></div></li>)}</ul> : <p className="lead">Your first medallist will be remembered here forever.</p>)}
    {t === 'marks' && <table className="tbl"><thead><tr><th>Event</th><th>World record</th><th>Our best</th></tr></thead><tbody>{Object.entries(g.records).map(([e, r]) => <tr key={e}><td>{eventLabel(eventOf(e), y)}</td><td><Flag c={r.c} w={18} /> {r.m} <small>{r.y}</small></td><td>{g.ours[e] ? <><b>{g.ours[e].m}</b> <small>{g.ours[e].n}, {g.ours[e].y}</small></> : ''}</td></tr>)}</tbody></table>}
  </Side>;
}
export const ord = (n: number) => (n <= 0 ? 'No medals' : `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`);
export function Table({ t, nat, n }: { t: Record<string, [number, number, number]>; nat: string; n: number }) {
  const l = G.tableOf(t), k = l.findIndex((x) => x[0] === nat), show = l.slice(0, n).map((x, i) => ({ x, i })); if (k >= n) show.push({ x: l[k], i: k });
  return <table className="board"><thead><tr><th /><th>Nation</th><th className="m1">Gold</th><th className="m2">Silver</th><th className="m3">Bronze</th></tr></thead><tbody>{show.map(({ x: [c, m], i }) => <tr key={c} className={c === nat ? 'me' : ''}><td>{i + 1}</td><td><Flag c={c} w={24} /> {country(c).name}</td>{m.map((v, j) => <td key={j}><span className="plate">{v}</span></td>)}</tr>)}{k < 0 && <tr className="me"><td /><td><Flag c={nat} w={24} /> {country(nat).name}</td>{[0, 1, 2].map((j) => <td key={j}><span className="plate">0</span></td>)}</tr>}</tbody></table>;
}
export function PanelView({ g }: { g: Game }) {
  const p = S.ui.panel; if (!p) return null;
  switch (p.k) { case 'build': return <BuildPanel key={p.tab ?? ''} g={g} tab={p.tab} />; case 'squad': return <SquadPanel g={g} />; case 'athlete': return <AthletePanel key={p.id} g={g} id={p.id} />; case 'sports': return <SportsPanel g={g} />; case 'sport': return <SportPanel key={p.id} g={g} id={p.id} />; case 'money': return <MoneyPanel g={g} />; case 'trials': return <TrialsPanel key={p.sport ?? ''} g={g} sport={p.sport} />; case 'research': return <ResearchPanel key={p.id ?? ''} g={g} id={p.id} />; case 'records': return <RecordsPanel g={g} />; case 'building': return <BuildingPanel key={p.id} g={g} id={p.id} />; }
}
