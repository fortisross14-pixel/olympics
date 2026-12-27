import { useState } from 'react';
import { CRAFT, CRAFT_COLOR, CRAFT_DOES, asksFor, coachTitle, fitOf } from '../data/coaching';
import { DAYS, TALKS, TALK_PEOPLE, type Days, type Spec } from '../data/trials';
import { STAFF } from '../data/institution';
import { eventLabel, eventOf } from '../data/sports';
import { coachFee, coachWage } from '../sim/athletes';
import * as G from '../sim/game';
import type { Coach, Game, Role } from '../sim/types';
import { yearOf } from '../sim/world';
import { act } from '../store';
import { sfx } from '../audio';
import { AFace, Btn, Coin, Crafts, Face, Fit, Icon, Seg, Stars, Switch } from './bits';
import { Side } from './side';
import { Diary, Plan, When } from './trials';

export const CFace = ({ g, c, s = 64 }: { g: Game; c: Coach; s?: number }) => <Face f={{ seed: c.seed, sex: c.sex, nat: g.nat, age: yearOf(g) - c.born, year: yearOf(g), ev: c.was, outfit: 'coach' }} s={s} bg="#cfd9d2" />;
/** What an event asks of a coach, as coloured words. */
export const Asks = ({ ev }: { ev: string }) => <span className="asks">{asksFor(eventOf(ev)).map((i) => <em key={i} style={{ color: CRAFT_COLOR[i] }}>{CRAFT[i]}</em>)}</span>;
export function CoachesPanel({ g, id, tab }: { g: Game; id?: number; tab?: string }) {
  const [t, setT] = useState<'ours' | 'hire' | 'staff'>(tab === 'hire' || !g.coaches.length ? 'hire' : 'ours'), [cur, setCur] = useState<number | null>(id ?? g.coaches[0]?.id ?? null), [err, setErr] = useState<string | null>(null), [bye, setBye] = useState(false), y = yearOf(g), c = g.coaches.find((x) => x.id === cur) ?? g.coaches[0], alone = g.athletes.filter((a) => a.coach === undefined);
  const people = c ? [...g.athletes].sort((a, b) => Number(b.coach === c.id) - Number(a.coach === c.id) || Number(b.coach === undefined) - Number(a.coach === undefined) || G.fit(c, b.ev) - G.fit(c, a.ev)) : [];
  return <Side wide title="Coaches" tools={<span className="tool">{alone.length ? `${alone.length} without a coach` : g.athletes.length ? 'Everyone has a coach' : ''}</span>}>
    <Seg label="Coaches" v={t} set={(v) => { setT(v); setErr(null); }} opts={[{ v: 'ours', l: `Our coaches (${g.coaches.length} of ${g.pact.coaches})` }, { v: 'hire', l: 'Find a coach' }, { v: 'staff', l: 'Staff' }]} />
    {err && <p className="note bad" role="alert">{err}</p>}
    {t === 'ours' && (!c ? <p className="lead">You have no coaches yet.</p> : <div className="cols coachcols"><div>
      <ul className="clist">{g.coaches.map((q) => <li key={q.id}><button type="button" className={q.id === c.id ? 'on' : ''} aria-pressed={q.id === c.id} onClick={() => { sfx.click(); setCur(q.id); setErr(null); setBye(false); }}><CFace g={g} c={q} /><span className="who"><b>{q.name}</b><small>{coachTitle(q.sk)}</small><Crafts sk={q.sk} top={2} /></span><span className="room"><b>{G.usedBy(g, q)}/{G.roomOf(q)}</b><small>athletes</small></span></button></li>)}</ul>
      <div className="picks">{alone.length > 0 && g.coaches.some((q) => G.usedBy(g, q) < G.roomOf(q)) && <Btn kind="main" on={() => act((x) => G.assignBest(x, x.athletes.filter((a) => a.coach === undefined)))}>Find a coach for {alone.length === 1 ? alone[0].name : `the ${alone.length} without one`}</Btn>}<Btn title="Everybody gets the best match, most promising first" on={() => act(G.reassignAll)}>Match everyone again</Btn></div>
    </div><div>
      <div className="coach"><CFace g={g} c={c} s={84} /><span className="who"><b>{c.name}</b><small>{coachTitle(c.sk)}, {Math.floor(y - c.born)}{c.ex ? `. ${c.ex}` : ''}</small><small><Coin v={coachWage(g, c)} /> a month</small></span>{bye ? <><Btn kind="main" on={() => { act((x) => G.fireCoach(x, c.id)); setBye(false); }}>Yes, dismiss</Btn><Btn on={() => setBye(false)}>Keep</Btn></> : <Btn kind="quiet" on={() => setBye(true)}>Dismiss</Btn>}</div>
      <Crafts sk={c.sk} />
      <h3>Who trains with {c.name.split(' ')[0]}? <small>{G.roomOf(c) - G.usedBy(g, c)} places free</small></h3>
      <ul className="assign">{people.map((a) => { const mine = a.coach === c.id, o = G.coachOf(g, a); return <li key={a.id}><button type="button" aria-pressed={mine} className={mine ? 'on' : ''} onClick={() => { sfx.click(); setErr(act((x) => G.assign(x, x.athletes.find((q) => q.id === a.id)!, mine ? null : c.id))); }}><AFace g={g} a={a} s={42} /><span className="who"><b>{a.name}</b><small>{eventLabel(eventOf(a.ev), y)}: <Asks ev={a.ev} /></small></span>{!mine && <small className="cur">{o ? <>now <Fit v={G.fit(o, a.ev)} /></> : 'no coach'}</small>}<Fit v={G.fit(c, a.ev)} /><i className="box"><Icon n="check" s={14} /></i></button></li>; })}</ul>
      {!people.length && <p className="hint">Sign athletes first.</p>}
    </div></div>)}
    {t === 'hire' && <>{g.coaches.length >= g.pact.coaches && <p className="note bad">The agreement pays for {g.pact.coaches} coaches. Dismiss one to hire another.</p>}<Diary g={g} k="coach" /><Search g={g} />{g.pool.length > 0 && <><h3>Looking for work now <small>nobody waits more than nine months</small></h3><ul className="market">{g.pool.map((p) => <Applicant key={p.id} g={g} c={p} done={(id, e) => { setErr(e); if (!e) { setCur(id); setT('ours'); } }} />)}</ul></>}</>}
    {t === 'staff' && <ul className="market staff">{(Object.keys(STAFF) as Role[]).map((k) => { const d = STAFF[k], p = g.staff[k], why = G.staffWhy(g, k); return <li key={k}><h3>{d.name}</h3><p className="hint">{d.does}</p>{p ? <><div className="coach"><CFace g={g} c={p} /><span className="who"><b>{p.name}</b><Stars n={p.q} /></span><Btn kind="quiet" on={() => act((x) => G.fireStaff(x, k))}>Dismiss</Btn></div><Switch on={!!g.duty[k]} set={() => act((x) => { x.duty[k] = !x.duty[k]; })} t="Decides alone" s={d.duty} /></> : <Btn kind="main" sound="coin" off={!!why || g.money < G.staffFee(g)} on={() => setErr(act((x) => G.hireStaff(x, k)))}>{why ?? <>Hire <Coin v={G.staffFee(g)} /></>}</Btn>}</li>; })}</ul>}
  </Side>;
}
/** Somebody looking for work: what we know, who they would help, and the price. */
export function Applicant({ g, c, done }: { g: Game; c: Coach; done?: (id: number, e: string | null) => void }) {
  const y = yearOf(g), sk = G.seenCraft(c), f = (a: { ev: string }) => fitOf(sk, eventOf(a.ev)), l = g.athletes.filter((a) => f(a) >= 1.9 && f(a) > (G.coachOf(g, a) ? G.fit(G.coachOf(g, a)!, a.ev) + 0.3 : 0)).sort((a, b) => f(b) - f(a)).slice(0, 3), all = !c.seen || c.seen.length >= CRAFT.length;
  return <li><div className="coach"><CFace g={g} c={c} s={72} /><span className="who"><b>{c.name}</b><small>{all ? `${coachTitle(c.sk)}, ` : ''}{Math.floor(y - c.born)} years old</small><Stars n={c.q} /></span></div><Crafts sk={c.sk} seen={all ? undefined : c.seen} />{l.length > 0 && <p className="helps"><small>Would help</small>{l.map((a) => <span key={a.id} title={a.name}><AFace g={g} a={a} s={34} /><Fit v={f(a)} /></span>)}</p>}<footer><small>Room for {G.roomOf(c)}, <Coin v={coachWage(g, c) * 2.5} /> a month</small><Btn kind="main" sound="coin" off={g.money < coachFee(g, c) || !!G.frozen(g) || g.coaches.length >= g.pact.coaches} on={() => { const e = act((x) => G.hire(x, c.id)); done?.(c.id, e); }}>{g.coaches.length >= g.pact.coaches ? 'No room' : <>Hire <Coin v={coachFee(g, c)} /></>}</Btn></footer></li>;
}
/** A search is a date in the diary, like the trials. */
function Search({ g }: { g: Game }) {
  const want = new Map<number, number>(); for (const a of g.athletes) if (a.coach === undefined || G.fit(G.coachOf(g, a)!, a.ev) < 2.4) for (const i of asksFor(eventOf(a.ev))) want.set(i, (want.get(i) ?? 0) + 1); const top = [...want].sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1;
  const [s, setS] = useState<Spec>({ k: 'coach', who: 'local', evs: [], days: 0, rep: 1, wait: 2, craft: top }), upd = (p: Partial<Spec>) => setS((o) => ({ ...o, ...p }));
  return <div className="cols planner"><div>
    <section><h3>What should they be good at?</h3><div className="evchips four4">{[-1, ...CRAFT.map((_, i) => i)].map((i) => <button type="button" key={i} aria-pressed={s.craft === i} className={s.craft === i ? 'on' : ''} onClick={() => { sfx.click(); upd({ craft: i }); }}><b>{i < 0 ? 'Anything' : CRAFT[i]}</b><small>{want.get(i) ? `${want.get(i)} need${want.get(i) === 1 ? 's' : ''} it` : i < 0 ? 'See who comes' : ' '}</small></button>)}</div>{s.craft !== undefined && s.craft >= 0 && <p className="hint">{CRAFT_DOES[s.craft]}</p>}</section>
    <section><h3>How long?</h3><Seg label="How long" v={s.days} set={(v: Days) => upd({ days: v })} opts={DAYS.map((d, i) => ({ v: i as Days, l: d.name, h: `${TALK_PEOPLE[i]} people` }))} /></section>
    <section><h3>How do you choose?</h3><Seg label="How" v={s.rep} set={(v: Days) => upd({ rep: v })} opts={TALKS.map((r, i) => ({ v: i as Days, l: r.name, h: r.does }))} /></section>
    <When v={s.wait} set={(w) => upd({ wait: w })} /></div><Plan g={g} s={s} done="Send the notice" people={`${TALK_PEOPLE[s.days]} coaches`} /></div>;
}
/** The short version for an athlete's page: who coaches them, and who would be better. */
export function CoachPick({ g, id }: { g: Game; id: number }) {
  const a = g.athletes.find((x) => x.id === id)!, c = G.coachOf(g, a), [open, setOpen] = useState(false), l = [...g.coaches].sort((p, q) => G.fit(q, a.ev) - G.fit(p, a.ev)), better = l.find((q) => q !== c && G.usedBy(g, q) < G.roomOf(q) && G.fit(q, a.ev) > (c ? G.fit(c, a.ev) + 0.4 : 0));
  return <section className="cpick"><button type="button" aria-expanded={open} onClick={() => { sfx.click(); setOpen(!open); }}>{c ? <CFace g={g} c={c} s={44} /> : <span className="face none"><Icon n="coaches" s={24} /></span>}<span className="who"><b>{c ? c.name : 'No coach'}</b><small>This event asks for <Asks ev={a.ev} /></small></span>{c && <Fit v={G.fit(c, a.ev)} />}<Icon n={open ? 'up' : 'down'} s={18} /></button>
    {!open && better && <p className="hint">{better.name} would suit better ({G.fit(better, a.ev).toFixed(1)}).</p>}
    {open && <ul className="assign">{l.map((q) => { const on = q === c, full = !on && G.usedBy(g, q) + G.placesTaken(a) > G.roomOf(q); return <li key={q.id}><button type="button" disabled={full} aria-pressed={on} className={on ? 'on' : ''} onClick={() => { sfx.click(); act((x) => G.assign(x, x.athletes.find((z) => z.id === id)!, on ? null : q.id)); if (!on) setOpen(false); }}><CFace g={g} c={q} s={40} /><span className="who"><b>{q.name}</b><small>{coachTitle(q.sk)}{full ? ', no room' : ''}</small></span><Fit v={G.fit(q, a.ev)} /><i className="box"><Icon n="check" s={14} /></i></button></li>; })}{!l.length && <li className="hint">Hire a coach on the Coaches page.</li>}</ul>}</section>;
}
