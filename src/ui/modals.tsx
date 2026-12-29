import { useEffect, useState, type ReactNode } from 'react';
import { BUILDINGS } from '../data/buildings';
import { CARDS } from '../data/cards';
import { country, natName } from '../data/countries';
import { coachTitle } from '../data/coaching';
import { hostOf, methodOf } from '../data/methods';
import { SPORTS, eventLabel, eventOf, eventsIn } from '../data/sports';
import { ageOf } from '../sim/athletes';
import * as G from '../sim/game';
import { chapters, hooks } from '../sim/story';
import type { Fx, Game, Modal } from '../sim/types';
import { rng } from '../sim/rng';
import { yearOf } from '../sim/world';
import { act, saveNow, ui } from '../store';
import { sfx } from '../audio';
import { AFace, Btn, Coin, Crafts, Face, Flag, Icon, tint, Medals, Place, outlook } from './bits';
import { Card } from './card';
import { chance } from './office';
import { Table, ord } from './table';
import { timing } from './research';
import { Scout } from './trials';
import { Applicant } from './coaches';
import { DuelCard, DuelEnd } from './duel';
import { Agreement } from './pact';
import { NatResult } from './nationals';
import { BudgetCard, futureOf } from './budget';
import { TierCard } from './tier';
import { Meeting } from './board';
import { Brief, SceneEnd } from './scenes';
import { inWords } from './training';

const shift = () => act((g) => { g.modals.shift(); });
export function ModalView({ g }: { g: Game }) {
  const m = g.modals[0];
  useEffect(() => { if (!m) return; if (m.k === 'news') m.tone === 'good' ? sfx.good() : sfx.bad(); else if (m.k !== 'select') sfx.open(); const t = setTimeout(() => (document.querySelector('.modal .btn.main:not(:disabled)') as HTMLElement | null)?.focus({ preventScroll: true }), 60); return () => clearTimeout(t); }, [m]);
  if (!m) return null;
  switch (m.k) {
    case 'welcome': return <Welcome g={g} />;
    case 'cycle': return <Agreement key={m.year} g={g} m={m} />;
    case 'board': return <Meeting key={g.t} g={g} m={m} />;
    case 'crisis': return <Crisis g={g} />;
    case 'news': return <Card title={m.title} tone={m.tone} foot={<Btn kind="main" on={shift}>Continue</Btn>}><p className="lead">{m.text}</p></Card>;
    case 'scout': return <Scout g={g} list={m.list} title={m.title} show={m.show} />;
    case 'talks': return <Talks g={g} ids={m.ids} date={m.date} />;
    case 'duel': return <DuelCard g={g} m={m} />;
    case 'tier': return <TierCard key={m.n} g={g} m={m} />;
    case 'year': return <Year g={g} m={m} />;
    case 'card': return <Choice key={m.id + g.t} g={g} m={m} />;
    case 'meet': return <Card wide title={m.name} foot={<><span className="grow">{m.money > 0 && <>Prize money <Coin v={m.money} plus /></>}</span><Btn kind="main" on={shift}>Continue</Btn></>}><ul className="meet">{m.lines.map((l) => { const a = g.athletes.find((x) => x.id === l.id); return <li key={`${l.id}${l.ev}`} className={l.place <= 3 ? 'hot' : ''}><Place n={l.place} />{a && <AFace g={g} a={a} s={46} />}<span className="who"><b>{a?.name}</b><small>{eventLabel(eventOf(l.ev), yearOf(g))}</small></span><span className="r">{l.mark && <b>{l.mark}</b>}{l.pb && <em className="tag good">Personal best</em>}{l.got && <em className="tag gold">{l.got === 'in' ? `In for ${g.next}` : 'To the qualifier'}</em>}</span><small className="win">{l.place === 1 ? 'Winner' : <><Flag c={l.nat} w={18} /> {l.win} won</>}</small></li>; })}</ul></Card>;
    case 'nat': return <NatResult g={g} m={m} />;
    case 'qualify': return <Qualify g={g} m={m} />;
    case 'select': return <Select g={g} />;
    case 'retire': return <Retire g={g} ids={m.ids} />;
    case 'review': return <Review g={g} y={m.y} duel={m.duel} trust={m.trust} />;
    case 'method': return <Method g={g} ids={m.ids} />;
    case 'end': return <End g={g} />;
    case 'scene': return <SceneEnd g={g} />;
  }
}
function Welcome({ g }: { g: Game }) {
  if (g.sc) return <Brief g={g} />;
  if (g.from !== 1893) return <Card title={g.from} foot={<Btn kind="main" on={shift}>Take the keys</Btn>}><p className="lead">{natName(g.nat, g.from)} hands you a worn campus, {g.athletes.filter((a) => !a.team).length} athletes and a budget. {hostOf(g.next).city} is {Math.round(G.monthsToGames(g) / 12)} years away.</p><p className="lead">Start in the office. It shows what needs you.</p></Card>;
  return <Card title="1893" foot={<Btn kind="main" on={shift}>Take the keys</Btn>}><p className="lead">A French baron wants to bring back the Olympic Games. {country(g.nat).name} has given you an empty field, a small gym, some money and three years.</p><p className="lead">No track. No athletes. Start with the track.</p></Card>;
}
function Crisis({ g }: { g: Game }) {
  const can = G.canLoan(g), T = G.loanTerms(g);
  return <Card title="The bank has called" tone="war" foot={<div className="two"><button type="button" className="opt" disabled={!can} onClick={() => { sfx.coin(); act((x) => { G.takeLoan(x); x.modals.shift(); }); }}><b>Ask the state for a loan</b><small>{can ? <><Coin v={T.cash} /> now. Pay back <Coin v={T.monthly} /> a month for four years. Trust falls.</> : 'The state lends once in twenty years.'}</small></button><button type="button" className="opt" onClick={() => { sfx.click(); act((x) => { G.administration(x); x.modals.shift(); }); }}><b>Let the state run the books</b><small>Debts are paid. For a year you cannot build, hire, research or travel abroad.</small></button></div>}><p className="lead">The programme is <Coin v={-g.money} /> in debt and cannot go on like this.</p></Card>;
}
const effects = (g: Game, f: Fx): ReactNode[] => {
  const o: ReactNode[] = [], s = (v: number | undefined, n: string, k: string) => { if (v) o.push(<em key={k} className={`tag ${v > 0 === (k !== 'fat') ? 'good' : 'bad'}`}>{n} {v > 0 ? 'up' : 'down'}</em>); };
  if (f.money) o.push(<em key="m" className={`tag ${f.money > 0 ? 'good' : 'bad'}`}><Coin v={G.cardMoney(g, f.money)} plus /></em>);
  s(f.trust, 'Trust', 't'); s(f.fame, 'Fame', 'f'); s(f.morale, 'Morale', 'mo'); s(f.form, 'Form', 'fo'); s(f.skill, 'Ability', 'sk'); s(f.nerve, 'Nerve', 'ne'); s(f.fat, 'Fatigue', 'fat'); s(f.pot, 'Young talent', 'pot');
  if (f.injury) o.push(<em key="i" className="tag bad">Out {f.injury} mo</em>); if (f.ban) o.push(<em key="b" className="tag bad">Unavailable {f.ban} mo</em>); if (f.leave) o.push(<em key="l" className="tag bad">Leaves</em>); if (f.prospect) o.push(<em key="p" className="tag good">New candidate</em>); if (f.skip) o.push(<em key="s" className="tag bad">Miss the Games</em>); if (f.risk) o.push(<em key="r" className="tag warn">Risky</em>);
  return o;
};
function Choice({ g, m }: { g: Game; m: Extract<Modal, { k: 'card' }> }) {
  const c = CARDS.find((x) => x.id === m.id)!, a = g.athletes.find((x) => x.id === m.ath), n = (s: string) => s.replaceAll('{n}', name), [name] = useState(a?.name ?? 'your athlete'), [who] = useState(a), [done, setDone] = useState<string | null>(null);
  const go = (k: 'a' | 'b') => { const ch = c[k]; act((x) => { const card = x.modals.shift()!; const r = G.applyFx(x, ch.fx, x.athletes.find((q) => q.id === m.ath)); x.modals.unshift(card); setDone(r ?? ch.result); }); };
  return <Card title={c.title} foot={done ? <Btn kind="main" on={shift}>Continue</Btn> : <div className="two">{(['a', 'b'] as const).map((k) => <button type="button" key={k} className="opt" onClick={() => { sfx.click(); go(k); }}><b>{c[k].label}</b><span>{effects(g, c[k].fx)}</span></button>)}</div>}><div className="cardrow">{who && <AFace g={g} a={who} s={112} />}<p className="lead">{done ? n(done) : n(c.text)}</p></div></Card>;
}
/** The interviews are over: who came, and what we saw of them. */
function Talks({ g, ids, date }: { g: Game; ids: number[]; date: string }) {
  const l = g.pool.filter((c) => ids.includes(c.id));
  return <Card wide title={`Interviews, ${date}`} foot={<><span className="grow"><Coin v={g.money} /></span><Btn kind="main" on={shift}>That is all</Btn></>}>{l.length ? <><p className="hint">Hire now, or find them on the Coaches page for the next nine months.</p><ul className="market">{l.map((c) => <Applicant key={c.id} g={g} c={c} done={(_, e) => { if (!e && g.athletes.some((a) => a.coach === undefined)) act((x) => { G.assignBest(x, x.athletes.filter((a) => a.coach === undefined)); }); }} />)}</ul></> : <p className="lead">Welcome aboard. Check who trains with whom on the Coaches page.</p>}</Card>;
}
/** One page every January: what changed, and one thing to look at. */
function Year({ g, m }: { g: Game; m: Extract<Modal, { k: 'year' }> }) {
  const plans = !G.inShort(g), [two, setTwo] = useState(false), F = plans ? futureOf(g, g.plan) : null, ask = !!F && (!!F.short || !g.tips.includes('budget'));
  if (two) return <BudgetCard g={g} m={m} back={() => setTwo(false)} />;
  const b = m.best && g.athletes.find((a) => a.id === m.best!.id), f = m.flat !== undefined ? g.athletes.find((a) => a.id === m.flat) : undefined, w = (a: NonNullable<typeof b>, v: number) => inWords(g, eventOf(a.ev), v);
  return <Card title={`${m.y - 1} in review`} foot={<>{f && !ask && <Btn on={() => { shift(); ui({ panel: { k: 'athlete', id: f.id, tab: 'training' } }); }}>Change {f.name.split(' ').at(-1)}’s programme</Btn>}{plans ? <><Btn kind={ask ? 'plain' : 'main'} on={shift}>Same budget as {m.y - 1}</Btn><Btn kind={ask ? 'main' : 'plain'} on={() => setTwo(true)}>Set the budget for {m.y}</Btn></> : <Btn kind="main" on={shift}>On to {m.y}</Btn>}</>}>
    <div className="fore"><span><b><Coin v={m.net} plus /></b><small>over the year</small></span><span><b>{m.people}</b><small>athletes</small></span><span><b>{Math.ceil(G.monthsToGames(g) / 12)}</b><small>year{G.monthsToGames(g) > 12 ? 's' : ''} to {hostOf(g.next).city}</small></span></div>
    {F?.short && <p className="note bad">{F.short === 'broke' ? 'With this budget the money runs out before the Games.' : `With this budget there is not enough for the whole trip to ${hostOf(g.next).city}.`}</p>}
    {!!m.back && <p className="note bad">The state took back {m.back} coins that lay idle. Above {G.reserve(g)}, it takes half every January.</p>}
    {b && m.best && <div className="cardrow"><AFace g={g} a={b} s={88} /><div><p className="lead"><b>{b.name}</b> moved most</p><p className="num fromto">{w(b, m.best.from)} <Icon n="to" s={22} /> {w(b, m.best.to)}</p></div></div>}
    {f && <div className="cardrow"><AFace g={g} a={f} s={60} /><p><b>{f.name}</b> has stood still for a year. A new programme or another coach may help.</p></div>}</Card>;
}
function Qualify({ g, m }: { g: Game; m: Extract<Modal, { k: 'qualify' }> }) {
  const l = m.lines.filter((x) => g.athletes.some((a) => a.id === x.id)), k = l.filter((x) => x.ok).length, last = G.upcoming(g, 12).find((q) => q.kind !== 'tour' && q.kind !== 'nat' && q.t <= g.t + G.monthsToGames(g));
  return <Card wide title={`${k} of ${l.length} qualified`} foot={<>{k < l.length && last && <Btn on={() => { shift(); ui({ panel: { k: 'season', key: last.key } }); }}>Plan the season</Btn>}<Btn kind="main" on={shift}>Continue</Btn></>}><p className="hint">{G.monthsToGames(g) === 1 ? 'One month' : `${G.monthsToGames(g)} months`} to go. {k < l.length ? last ? `Last chance to qualify: ${last.name}.` : 'There are no more meetings to qualify at.' : 'Everybody made it.'}</p><ul className="meet">{l.sort((a, b) => Number(a.ok) - Number(b.ok)).map((x) => { const a = g.athletes.find((q) => q.id === x.id)!; return <li key={`${x.id}${x.ev}`}><span className={`ok ${x.ok ? 'yes' : ''}`}><Icon n={x.ok ? 'check' : 'close'} s={18} /></span><AFace g={g} a={a} s={40} /><span className="who"><b>{a.name}</b><small>{eventLabel(eventOf(x.ev ?? a.ev), g.next)}</small></span><small>{x.why}</small></li>; })}</ul></Card>;
}
function Select({ g }: { g: Game }) {
  const y = g.next, evs = eventsIn(y), [en, setEn] = useState<Record<string, number[]>>(() => Object.fromEntries(G.affordable(g, y).map((e) => [e.ev, e.ids]))), h = hostOf(y), [err, setErr] = useState<string | null>(null);
  const list = Object.entries(en).filter(([, ids]) => ids.length).map(([ev, ids]) => ({ ev, ids })), cost = G.teamCost(g, list, y), people = G.party(g, list).length, P = G.project(g, list), why = G.teamWhy(g, list, y);
  const wild = (a: (typeof g.athletes)[0], ev: string) => a.sport !== 'tennis' && G.entryWhy(g, a, eventOf(ev), y) === 'Not qualified';
  const can = evs.map((e) => ({ e, l: g.athletes.filter((a) => (G.canEnter(g, a, e, y) || en[e.id]?.includes(a.id) || (wild(a, e.id) && a.ev === e.id)) && (a.ev === e.id || en[e.id]?.includes(a.id) || G.secondOf(g, a)?.id === e.id || (outlook(g, a).d > -12 && a.sport !== 'rowing' && eventOf(a.ev).fam === e.fam))) })).filter((x) => x.l.length);
  const wilds = list.flatMap((x) => x.ids.filter((id) => { const a = g.athletes.find((q) => q.id === id); return a && G.entryWhy(g, a, eventOf(x.ev), y) === 'Not qualified'; }));
  const out = g.athletes.map((a) => ({ a, w: evs.some((e) => e.id === a.ev) ? G.entryWhy(g, a, eventOf(a.ev), y) : 'not on the programme' })).filter((x) => x.w && !wild(x.a, x.a.ev));
  const toggle = (e: string, id: number, max: number) => { setErr(null); setEn((x) => { const l = x[e] ?? [], a = g.athletes.find((q) => q.id === id)!; if (l.includes(id)) return { ...x, [e]: l.filter((i) => i !== id) }; const n = l.filter((i) => i !== a.partner); return { ...x, [e]: [...(n.length >= max ? n.slice(1) : n), id] }; }); };
  return <Card wide title={<><Flag c={h.nat} w={40} /> Pick the team for {h.city}</>} foot={<><span className="grow tfoot"><span><b>{people}</b><small>{people === 1 ? 'athlete' : 'athletes'}</small></span><span><b><Coin v={cost} /></b><small>of <Coin v={Math.max(0, g.money)} /></small></span><span><b>{P.lo === P.hi ? P.lo : `${P.lo} to ${P.hi}`}</b><small>medals likely</small></span>{(err ?? why) && <em className="no">{err ?? why}</em>}</span><Btn kind="main" off={!!why} sound="open" on={() => { const e = act((x) => { const r = G.openGames(x, list); if (!r) x.modals.shift(); return r; }); if (e) { setErr(e); return; } ui({ panel: null }); }}>{people ? 'Travel to the Games' : 'Send nobody'}</Btn></>}>
    <p className="sub">Target: {g.goal?.text.toLowerCase()}.{can.some((c) => c.l.some((a) => wild(a, c.e.id))) ? ` One wild card for somebody who missed the ${y < 1924 ? 'nationals' : 'qualifier'}${wilds.length ? ': used' : ''}.` : ''}</p>
    {!can.length && <p className="lead">Nobody is fit and qualified this time. The Games go on without you.</p>}
    <ul className="team">{can.map(({ e, l }) => { const p = P.per[e.id]; return <li key={e.id}><span className="who"><b>{eventLabel(e, y)}</b><small>{p ? `Medal: ${chance(p.medal).toLowerCase()}` : G.perEvent(e) > 1 ? 'Up to two' : 'One entry'}</small></span><div>{l.sort((a, b) => outlook(g, b).d - outlook(g, a).d).map((a) => { const on = !!en[e.id]?.includes(a.id), o = outlook(g, a), mate = a.sport === 'rowing' ? g.athletes.find((q) => q.id === a.partner) : undefined, n = Object.values(en).filter((q) => q.includes(a.id)).length; if (mate && a.id > mate.id && l.includes(mate)) return null; const both = on || !!(mate && en[e.id]?.includes(mate.id)); return <button type="button" key={a.id} aria-pressed={both} className={`pick ${both ? 'on' : ''}`} onClick={() => { sfx.click(); if (mate && en[e.id]?.includes(mate.id)) toggle(e.id, mate.id, 1); else toggle(e.id, a.id, G.perEvent(e)); }}><AFace g={g} a={a} s={46} /><span><b>{a.name}{mate ? ` and ${mate.name}` : ''}</b><small className={o.c}>{wild(a, e.id) ? 'Wild card' : a.ev === e.id ? o.t : 'Second event'}{n > 1 && on ? ', two events tire' : ''}</small></span><i><Icon n="check" s={16} /></i></button>; })}</div></li>; })}</ul>
    {out.length > 0 && <p className="hint">Staying home: {out.map(({ a, w }) => `${a.name} (${w!.toLowerCase()})`).join(', ')}.</p>}
  </Card>;
}
function Retire({ g, ids }: { g: Game; ids: number[] }) {
  const l = ids.map((i) => g.athletes.find((a) => a.id === i)).filter((a) => !!a), a = l[0], [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (!a) shift(); }, [a]); if (!a) return null;
  const q = G.coachQ(g, a), best = a.log.filter((x) => x.k === 'games').sort((x, y) => x.place - y.place)[0], sk = G.craftFrom(rng(a.seed), q, a.ev);
  const go = (coach: boolean) => setErr(act((x) => G.retireAs(x, a.id, coach)));
  return <Card title={`${a.name} retires`} foot={<><Btn on={() => go(false)}>Say goodbye</Btn><Btn kind="main" off={g.coaches.length >= g.pact.coaches} on={() => go(true)}>{g.coaches.length >= g.pact.coaches ? 'No room for another coach' : 'Keep as a coach'}</Btn></>}><div className="cardrow"><AFace g={g} a={a} s={132} /><div><p className="lead">{ageOf(g, a)} years old. {best ? `Best at the Games: ${ord(best.place)} in ${best.y}.` : a.games.length ? `Games: ${a.games.join(', ')}.` : 'Never made it to the Games.'}</p><Medals m={a.medals} />{err && <p className="note bad" role="alert">{err}</p>}</div></div><h3>As a coach <small>{coachTitle(sk)}, {q} out of 5</small></h3><Crafts sk={sk} /><p className="hint">You have {g.coaches.length} of {g.pact.coaches} coaches.</p></Card>;
}
function Method({ g, ids }: { g: Game; ids: string[] }) {
  return <Card wide title="What did we see out there?" foot={<span className="hint">{G.canStudy(g) || yearOf(g) >= BUILDINGS.study.from ? 'Pick one idea to bring home. Researching it will cost half and take half the time.' : 'Pick one idea. Your people copy it for free in six months.'}</span>}><div className="three">{ids.map((i) => { const m = methodOf(i); return <button type="button" key={i} className="opt" onClick={() => { sfx.good(); act((x) => { G.bringHome(x, i); x.modals.shift(); }); }}><b>{m.name}</b><p>{m.does}</p><span><em className="tag">{timing(g, m).t}</em></span></button>; })}</div></Card>;
}
export function Review({ g, y, duel, trust }: { g: Game; y: number; trust?: number; duel?: Extract<Modal, { k: 'review' }>['duel'] }) {
  const h = g.history.find((x) => x.y === y)!, m = h.table[g.nat] ?? [0, 0, 0], n = m[0] + m[1] + m[2], pos = G.tableOf(h.table).findIndex((x) => x[0] === g.nat) + 1, first = !g.history.some((x) => x.y < y && x.table[g.nat]);
  const mine = Object.entries(h.ev).flatMap(([e, p]) => p.map((x, i) => ({ e, x, i })).filter((q) => q.x.me)).sort((a, b) => a.i - b.i);
  const next = hooks(g).slice(0, 3), head = n && first ? 'Our first Olympic medal' : m[0] ? `${m[0] === 1 ? 'Gold' : `${G.words(m[0]).replace(/^./, (c) => c.toUpperCase())} golds`} in ${h.city}` : n ? `Home with ${G.words(n)} medal${n > 1 ? 's' : ''}` : 'Home without a medal';
  return <Card wide title={head} foot={<><Btn on={() => { shift(); void saveNow().then((ok) => { if (ok) ui({ screen: 'start', menu: false, speed: 0, panel: null }); }); }}>Stop here</Btn><Btn kind="main" on={shift}>{y === 1896 ? 'Back to work' : 'Next four years'}</Btn></>}>{duel && <DuelEnd g={g} d={duel} y={y} />}<div className="review"><Table t={h.table} nat={g.nat} n={8} y={y} /><div>{mine.length ? <ul className="meet">{mine.slice(0, 7).map(({ e, x, i }) => <li key={e + i}><Place n={i + 1} /><Face f={{ seed: x.s, sex: eventOf(e).sex === 'W' ? 'W' : 'M', nat: g.nat, age: y - (x.b ?? y - 25), year: y, sport: eventOf(e).sport, ev: e }} s={46} bg={tint(eventOf(e).sport)} /><span className="who"><b>{x.n}</b><small>{eventLabel(eventOf(e), y)}</small></span><b>{x.m ?? ''}</b></li>)}</ul> : <p className="lead">The athletes learned a lot. So did you.</p>}<p className="hint">{pos ? `${ord(pos)} of ${Object.keys(h.table).length} nations with medals. ` : ''}The committee’s trust is now {Math.round(g.trust)} out of 100{trust ? <>, <b className={trust > 0 ? 'good' : 'no'}>{trust > 0 ? '+' : '−'}{Math.abs(trust)}</b> after these Games</> : ''}.</p>{next.length > 0 && <><h3>Waiting for you</h3><ul className="hooks">{next.map((h) => <li key={h.t}><Icon n={h.i} s={22} />{h.t}</li>)}</ul></>}</div></div></Card>;
}
function End({ g }: { g: Game }) {
  const t = G.totals(g), ch = G.champions(g).slice(0, 5), cs = chapters(g), n = t[0] + t[1] + t[2];
  return <Card wide title={n ? 'What you leave behind' : 'The end of the road'} foot={<><Btn on={shift}>Keep playing</Btn><Btn kind="main" on={() => { shift(); ui({ panel: { k: 'world', tab: 'heroes' } }); }}>See our heroes</Btn></>}><div className="review"><div><p className="lead">{g.from === 1893 ? 'You were handed an empty field and a small gym.' : `You took over in ${g.from}.`} {country(g.nat).name} won {n} Olympic medals with you, {t[0]} of them gold.</p><ul className="chap">{cs.map((c) => <li key={c.from}><b>{c.from} to {c.to}</b><span>{c.line}</span><Medals m={c.m} /></li>)}</ul></div>
    <div><p className="num">{G.legacy(g)} <small>legacy points</small></p>{ch.length > 0 && <><h3>The greatest</h3><ul className="meet">{ch.map((c) => <li key={c.id}><Face f={{ seed: c.seed, sex: c.sex, nat: g.nat, age: 27, year: Math.round(c.born + 27), sport: c.sport, ev: c.ev }} s={46} bg={tint(c.sport)} /><span className="who"><b>{c.name}</b><small>{eventLabel(eventOf(c.ev), 2024)}</small></span><Medals m={c.medals} /></li>)}</ul></>}</div></div></Card>;
}