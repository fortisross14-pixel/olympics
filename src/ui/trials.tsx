import { useEffect, useMemo, useRef, useState } from 'react';
import { BUILDINGS } from '../data/buildings';
import { SPORTS, eventLabel, eventOf, goldLevel, type SportId } from '../data/sports';
import { GIFTS } from '../data/gifts';
import { DAYS, NOTICE, REACHES, REPORTS, type Days, type Spec } from '../data/trials';
import { LIKES } from '../data/training';
import { ageOf, appeal, askMet, askText, beds, boarders, dayRating, drained, openSports, placesOf, stipend, trialEvents, trialKey } from '../sim/athletes';
import * as G from '../sim/game';
import { TRAITS, type Game, type Prospect } from '../sim/types';
import { MONTHS, yearOf } from '../sim/world';
import { act, ui } from '../store';
import { sfx } from '../audio';
import { live } from '../three/live';
import { AFace, Btn, Coin, Face, GoldBar, Icon, Medals, Place, Seg, StarRange, faceOf, outlook, tint } from './bits';
import { Side } from './side';
import { Card } from './card';
import { Abilities, inWords } from './training';

const Beds = ({ g }: { g: Game }) => <><Icon n="bed" s={18} /> {Math.max(0, beds(g) - boarders(g))} free of {beds(g)}</>;
const low1 = (s: string) => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
/** What a candidate needs before joining, as short tags. */
function Needs({ g, p }: { g: Game; p: Prospect }) {
  const w = G.signWhy(g, p), full = w?.k === 'place' || w?.k === 'venue' || w?.k === 'limit' ? w.t : null;
  return <span className="needs"><em className={`tag ${!p.a.far ? '' : boarders(g) < beds(g) ? 'good' : 'warn'}`}><Icon n={p.a.far ? 'bed' : 'home'} s={14} />{p.a.far ? 'Needs a bed' : 'Lives nearby'}</em>{p.ask && <em className={`tag ${askMet(g, p.a, p.ask) ? 'good' : 'warn'}`}>{askText(p.a, p.ask)}</em>}<em className="tag"><Coin v={stipend(g, p.a)} /> a month</em>{p.a.study && <em className="tag">Studies: nothing hard</em>}{full && <em className="tag bad">{full}</em>}</span>;
}
/** What is in the diary, with a way out. Shared by trials and interviews. */
export function Diary({ g, k }: { g: Game; k: Spec['k'] }) {
  const l = g.jobs.filter((j) => j.k === k), now = G.weekNow(g); if (!l.length) return null;
  return <ul className="diary">{l.map((j) => <li key={j.id}><Icon n="season" s={24} /><span className="who"><b>{G.dateOf(j.due)}</b><small>{k === 'trial' ? `${j.evs.map((e) => low1(eventLabel(eventOf(e), yearOf(g)))).join(', ')}. ` : 'Interviews. '}{DAYS[j.days].name}, {j.due - now === 1 ? 'next week' : `in ${j.due - now} weeks`}</small></span><Btn kind="quiet" title="Half the money comes back" on={() => act((x) => G.callOff(x, j.id))}>Call off</Btn></li>)}</ul>;
}
/** The right-hand side of every planner: the bill, the date and one button. */
export function Plan({ g, s, people, done }: { g: Game; s: Spec; people: string; done: string }) {
  const why = G.jobWhy(g, s), lines = G.bill(g, s), sum = G.jobCost(g, s);
  return <div className="billbox"><p className="num">{people}</p><ul>{lines.map(([n, c]) => <li key={n}><span>{n}</span><Coin v={c} /></li>)}<li className="sum"><span>Total</span><Coin v={sum} /></li></ul><p className="when"><Icon n="season" s={20} /> {G.dateOf(G.weekNow(g) + s.wait)}</p>
    <Btn kind="main" cls="wide big" sound="coin" off={!!why} on={() => { const e = act((x) => G.plan(x, s)); if (!e) ui({ panel: null }); }}>{why ?? done}</Btn></div>;
}
export const When = ({ v, set }: { v: number; set: (w: number) => void }) => <section><h3>When?</h3><Seg label="When" v={v} set={set} opts={NOTICE.map((n) => ({ v: n.w, l: n.name, h: n.crowd < 0.8 ? 'Few hear of it' : n.crowd > 1.1 ? 'Many come' : n.crowd < 1 ? 'Some hear of it' : 'Most hear of it' }))} /></section>;

export function TrialsPanel({ g, sport }: { g: Game; sport?: SportId }) {
  const y = yearOf(g), sports = openSports(g).filter((s) => s !== 'football' && trialEvents(g, s).length), evs = trialEvents(g), first = sport && sports.includes(sport) ? evs.find((e) => e.sport === sport && !g.athletes.some((a) => a.ev === e.id)) ?? evs.find((e) => e.sport === sport) : evs.find((e) => e.id === G.weakest(g)) ?? evs[0];
  const [sp, setSp] = useState<SportId | undefined>(sport && sports.includes(sport) ? sport : first?.sport), [s, setS] = useState<Spec>({ k: 'trial', who: G.levelOf(g, 'dorm') ? 'country' : 'local', evs: first ? [first.id] : [], days: 0, rep: 0, wait: 2 }), [open, setOpen] = useState<SportId | null>(null);
  const max = G.maxEvents(s), upd = (p: Partial<Spec>) => setS((o) => { const n = { ...o, ...p }; return { ...n, evs: n.evs.slice(0, G.maxEvents(n)) }; }), flip = (id: string) => { sfx.click(); upd({ evs: s.evs.includes(id) ? s.evs.filter((e) => e !== id) : [...s.evs, id] }); }, n = s.evs.length ? G.expected(g, s) : 0, each = s.evs.length ? n / s.evs.length : 0;
  return <Side wide title="Trials" tools={<span className="tool"><Beds g={g} /></span>}>
    <Diary g={g} k="trial" />
    <div className={`note places ${G.placesLeft(g) > 0 ? '' : 'bad'}`}><span className="who"><b>{G.placesLeft(g) > 0 ? `${G.placesLeft(g)} of ${g.pact.places} places left` : `All ${g.pact.places} places are taken`}</b><small>{G.placesLeft(g) > 0 ? `${G.inShort(g) ? 'This scenario' : `The agreement for ${g.next}`}: ${g.pact.sports.map((x) => SPORTS[x].name.toLowerCase()).join(', ')}.` : 'Somebody has to leave before you can sign anyone, or ask the committee for more.'}</small></span><Btn on={() => ui({ panel: { k: 'office', tab: 'pact' } })}>The agreement</Btn></div>
    {g.wanted.length > 0 && <section><h3>Waiting to join</h3><ul className="rows two2 cols">{g.wanted.map(({ p, until }) => { const why = G.signWhy(g, p); return <li key={p.a.id}><div className="row"><AFace g={g} a={p.a} s={50} /><span className="who"><b>{p.a.name}</b><small>{eventLabel(eventOf(p.a.ev), y)}, {ageOf(g, p.a)}</small><StarRange r={G.starRange(g, p.a)} s={15} />{why && why.k !== 'money' ? <span className="no">{why.k === 'ask' ? askText(p.a, p.ask!) : why.t}</span> : <small>Until {MONTHS[until % 12].slice(0, 3)} {1893 + Math.floor(until / 12)}</small>}</span>{!why || why.k === 'money' ? <Btn kind="main" sound="coin" off={!!why} on={() => act((x) => G.sign(x, x.wanted.find((w) => w.p.a.id === p.a.id)?.p ?? p))}>Sign <Coin v={p.fee} /></Btn> : <Btn kind="quiet" on={() => act((x) => G.dropWanted(x, p.a.id))}>Forget</Btn>}</div></li>; })}</ul></section>}
    {!evs.length ? <><p className="lead">You need a venue for one of your agreed sports before anyone can try out.</p><Btn kind="main" on={() => ui({ panel: { k: 'build', tab: 'venue' } })}>Build one</Btn></> : <div className="cols planner"><div>
      <section><h3>Who do you invite?</h3><div className="whos">{REACHES.map((r) => { const why = G.reachWhy(g, r.id), on = s.who === r.id; return <button type="button" key={r.id} className={`opt ${on ? 'on' : ''}`} aria-pressed={on} disabled={!!why} onClick={() => { sfx.click(); upd({ who: r.id }); }}><b>{r.name}</b><small>{why ?? r.does}</small></button>; })}</div></section>
      <section><h3>Which events? <small>{s.evs.length} of {max} {max < 6 ? 'in this time' : ''}</small></h3>
        {sports.length > 1 && <div className="chips" role="group" aria-label="Sport">{sports.map((x) => { const k = s.evs.filter((e) => eventOf(e).sport === x).length; return <button type="button" key={x} className={sp === x ? 'on' : ''} aria-pressed={sp === x} onClick={() => { sfx.click(); setSp(x); }}>{SPORTS[x].name}{k ? ` (${k})` : ''}</button>; })}</div>}
        <div className="evchips">{evs.filter((e) => e.sport === sp || sports.length === 1).map((e) => { const on = s.evs.includes(e.id), have = g.athletes.filter((a) => a.ev === e.id).length, dry = drained(g, trialKey(s.who, e.id)) > 0.25; return <button type="button" key={e.id} aria-pressed={on} className={on ? 'on' : ''} disabled={!on && s.evs.length >= max} onClick={() => flip(e.id)}><b>{eventLabel(e, y + 1)}</b><small>{dry ? 'Held recently' : have ? `You have ${have}` : 'Nobody yet'}</small></button>; })}</div>
        {s.evs.length > 0 && sports.length > 1 && <p className="hint">Chosen: {s.evs.map((e) => low1(eventLabel(eventOf(e), y + 1))).join(', ')}.</p>}</section>
      <section><h3>How long?</h3><Seg label="How long" v={s.days} set={(v: Days) => upd({ days: v })} opts={DAYS.map((d, i) => ({ v: i as Days, l: d.name, h: `${d.events} events, up to ${d.people} people` }))} /></section>
      <section><h3>What do you bring?</h3><Seg label="Report" v={s.rep} set={(v: Days) => upd({ rep: v })} opts={REPORTS.map((r, i) => ({ v: i as Days, l: r.name, h: r.does }))} /></section>
      <When v={s.wait} set={(w) => upd({ wait: w })} />
    </div><Plan g={g} s={s} done="Send the invitations" people={n ? `About ${n} people${s.evs.length > 1 ? `, ${each < 1.5 ? 'one or two' : Math.round(each)} an event` : ''}` : 'Choose an event'} /></div>}
    <details><summary>What draws people here</summary><ul className="pulls">{sports.map((x) => { const q = appeal(g, x), pl = placesOf(g, x); return <li key={x}><button type="button" aria-expanded={open === x} onClick={() => { sfx.click(); setOpen(open === x ? null : x); }}><span>{SPORTS[x].name}</span><i><b style={{ width: `${q.total}%`, background: SPORTS[x].color }} /></i><em>{q.total}</em></button>
      {open === x && <div>{q.parts.map((z) => <p key={z.n}><span>{z.n}</span><i><b style={{ width: `${(z.v / z.max) * 100}%` }} /></i><small>{Math.round(z.v)} of {z.max}</small></p>)}<small>{pl.used} of {pl.of} training places taken in the {BUILDINGS[SPORTS[x].home].name.toLowerCase()}. Natural talent: {GIFTS.filter((q) => q.sports.includes(x)).map((q) => `${q.name.toLowerCase()} ${g.gifts[q.id]}`).join(', ')} out of 5.</small></div>}</li>; })}</ul></details>
  </Side>;
}

// ---------- the day itself ----------
type Show = { evs: string[]; date: string; who: string };
/** People arrive one by one at the venue, warm up and show what they can do. Without 3D they pop up as faces. */
function TrialDay({ g, list, show, done }: { g: Game; list: Prospect[]; show: Show; done: () => void }) {
  const come = () => live.campus?.guests(list.map((p) => ({ seed: p.a.seed, sex: p.a.sex, age: ageOf(g, p.a), sport: p.a.sport, ev: p.a.ev }))) ?? false;
  const [on3d, setOn] = useState<boolean | null>(null), [n, setN] = useState(0), [ev, setEv] = useState(-1), tags = useRef<Array<HTMLSpanElement | null>>([]), end = useRef(done); end.current = done; const all = list.length, y = yearOf(g);
  useEffect(() => {
    const ok = come(); setOn(ok); let raf = 0; const T: number[] = [];
    list.forEach((_, i) => T.push(window.setTimeout(() => { setN(i + 1); sfx.click(); }, 500 + i * 420))); const t0 = 1500 + all * 420, each = Math.max(1500, 4200 / show.evs.length); show.evs.forEach((_, i) => T.push(window.setTimeout(() => { setEv(i); live.campus?.guestsGo(true); }, t0 + i * each))); T.push(window.setTimeout(() => { setEv(show.evs.length); live.campus?.guestsGo(false); sfx.good(); }, t0 + show.evs.length * each));
    const f = () => { const c = live.campus; if (ok && c) tags.current.forEach((el, i) => { if (!el) return; const p = c.guestTag(i); el.style.opacity = p ? '1' : '0'; if (p) el.style.transform = `translate(calc(${p.x}px - 50%), calc(${p.y}px - 100%))`; }); raf = requestAnimationFrame(f); }; f();
    return () => { cancelAnimationFrame(raf); T.forEach(clearTimeout); live.campus?.guests(null); };
  }, []); // eslint-disable-line
  // the campus was drawn anew: everybody lines up again
  const st0 = useRef(live.stand), now = live.stand; useEffect(() => { if (now === st0.current) return; st0.current = now; const t = window.setTimeout(() => { if (live.campus) setOn(come()); }, 250); return () => clearTimeout(t); }, [now]); // eslint-disable-line
  const over = ev >= show.evs.length, busy = ev >= 0 && !over ? show.evs[ev] : null;
  return <div className={`tday ${on3d === false ? 'flat' : ''}`} role="dialog" aria-modal="true" aria-label="The day of the trials"><header><b>{show.date}</b><span>{show.who}</span></header>
    {on3d && list.map((p, i) => <span key={p.a.id} ref={(el) => { tags.current[i] = el; }} className={`gtag ${busy === p.a.ev ? 'on' : ''}`}><b>{p.a.name.split(' ').at(-1)}</b><small>{ageOf(g, p.a)}{show.evs.length > 1 ? `, ${low1(eventLabel(eventOf(p.a.ev), y))}` : ''}</small></span>)}
    {on3d === false && <ul className="arrive">{list.slice(0, n).map((p) => <li key={p.a.id} className={busy === p.a.ev ? 'on' : ''}><Face f={faceOf(g, p.a)} s={92} bg={tint(p.a.sport)} /><b>{p.a.name}</b><small>{ageOf(g, p.a)}, {low1(eventLabel(eventOf(p.a.ev), y))}</small></li>)}</ul>}
    <footer><span className="who"><b>{over ? 'That is everyone' : busy ? eventLabel(eventOf(busy), y) : n < all ? 'People are arriving' : 'Warming up'}</b><small>{over ? `${all} ${all === 1 ? 'person' : 'people'} seen` : `${n} of ${all} here`}</small></span><i className="prog"><b style={{ width: `${over ? 100 : ev < 0 ? (n / all) * 40 : 40 + ((ev + 0.6) / show.evs.length) * 60}%` }} /></i><Btn kind={over ? 'main' : 'plain'} cls="big" on={() => end.current()}>{over ? 'Read the report' : 'Skip'}</Btn></footer></div>;
}

export function Scout({ g, list, title, show }: { g: Game; list: Prospect[]; title: string; show?: Show }) {
  const y = yearOf(g), [room, setRoom] = useState<Prospect | null>(null), why0 = room && G.signWhy(g, room), few = list.length <= 3, evs = useMemo(() => [...new Set(list.map((p) => p.a.ev))], [list.length]), one = evs.length === 1; // eslint-disable-line
  if (show) return <TrialDay g={g} list={list} show={show} done={() => act((x) => { const m = x.modals[0]; if (m?.k === 'scout') m.show = undefined; })} />;
  const done = () => act((x) => { x.modals.shift(); });
  if (room && why0 && (why0.k === 'bed' || why0.k === 'place' || why0.k === 'limit')) {
    const l = g.athletes.filter((a) => !a.team && (why0.k === 'limit' ? true : why0.k === 'bed' ? a.far : SPORTS[a.sport].home === SPORTS[room.a.sport].home)).sort((a, b) => outlook(g, a).d - outlook(g, b).d).slice(0, 8);
    return <Card wide title={`Make room for ${room.a.name}`} foot={<Btn kind="main" on={() => setRoom(null)}>Back</Btn>}><p className="hint">Who should leave to free a {why0.k === 'bed' ? 'bed' : why0.k === 'limit' ? 'place' : 'training place'}?</p><ul className="rows">{l.map((a) => <li key={a.id}><div className="row"><AFace g={g} a={a} s={48} /><span className="who"><b>{a.name}</b><small>{eventLabel(eventOf(a.ev), y)}, {ageOf(g, a)}</small><GoldBar g={g} a={a} /></span><Medals m={a.medals} /><Btn on={() => { act((x) => G.leave(x, x.athletes.find((q) => q.id === a.id)!)); setRoom(null); }}>Release</Btn></div></li>)}</ul></Card>;
  }
  const card = (p: Prospect) => { const e = eventOf(p.a.ev), why = G.signWhy(g, p), hold = why && why.k !== 'money', day = p.day ?? dayRating(g, p.a), b = p.blur ?? 1, deep = p.deep ?? 2, old = g.athletes.filter((a) => a.ev === p.a.ev && !a.team).sort((q, r) => r.skill - q.skill)[0], timed = !!e.gold && e.unit !== 'pts', r = G.starRange(g, p.a);
    return <li key={p.a.id}><div className="top2"><Face f={faceOf(g, p.a)} s={few ? 104 : 72} bg={tint(p.a.sport)} /><span className="who"><b>{p.a.name}</b><small><strong>{ageOf(g, p.a)} years old</strong>{evs.length > 1 && few ? `, ${low1(eventLabel(e, y))}` : ''}</small><StarRange r={r} s={few ? 24 : 20} /><small>potential</small></span>{p.rank && <Place n={p.rank} />}</div>
      <div className="level"><small>Level now</small><b>{timed ? `${inWords(g, e, day - b)} to ${inWords(g, e, day + b)}` : `${Math.round(day - b)} to ${Math.round(day + b)}`}</b>{old && <small>{old.name.split(' ').at(-1)}, here: {inWords(g, e, dayRating(g, old))}</small>}</div>
      {few && deep >= 1 && <p className="quote">{p.pitch}</p>}{deep >= 1 ? <Abilities g={g} a={p.a} small /> : <p className="hint">Strengths: not noted</p>}{deep >= 2 && <p className="hint">{p.a.trait !== 'none' ? <><b>{TRAITS[p.a.trait].name}.</b> </> : null}Loves {LIKES[p.a.likes]}.</p>}<Needs g={g} p={p} />
      <div className="acts">{hold ? <Btn cls="grow" on={() => act((x) => G.shortlist(x, p))} off={g.wanted.length >= G.WANTED_MAX} title="They wait up to 18 months. Sign them once you have what they need.">Keep in touch</Btn> : <Btn kind="main" cls="grow" sound="coin" off={!!why} on={() => act((x) => G.sign(x, p))}>Sign <Coin v={p.fee} /></Btn>}
        {(why?.k === 'bed' || why?.k === 'place' || why?.k === 'limit') && g.athletes.some((a) => !a.team) && <Btn on={() => setRoom(p)}>Make room</Btn>}
        {!p.tested && !hold && p.a.wide > 2.4 && <Btn off={g.money < G.testCost(g)} title="Full tests: a close look at how good they can get" on={() => act((x) => G.testAgain(x, x.modals[0].k === 'scout' ? x.modals[0].list.find((q) => q.a.id === p.a.id)! : p))}>Test <Coin v={G.testCost(g)} /></Btn>}</div></li>; };
  return <Card wide title={title} foot={<><span className="grow beds"><b>{Math.max(0, G.placesLeft(g))} of {g.pact.places} places left</b> &nbsp; <Beds g={g} /> beds &nbsp; <Coin v={g.money} /></span><Btn kind="main" on={done}>{list.length ? 'That is all' : 'Continue'}</Btn></>}>
    {list.length > 0 && <p className="sub">Five stars could win gold. Pale stars are a perhaps: a better report narrows them down.</p>}
    {evs.map((ev) => { const e = eventOf(ev), l = list.filter((p) => p.a.ev === ev); return <section key={ev} className="evlist">{(!one || !!e.gold) && <h3>{eventLabel(e, y)} <small>{e.gold && e.unit !== 'pts' ? `about ${inWords(g, e, goldLevel(g.next), g.next)} wins in ${g.next}` : `level ${Math.round(goldLevel(g.next))} wins in ${g.next}`}</small></h3>}<ul className={`cands ${few ? 'few' : ''}`}>{l.map(card)}</ul></section>; })}
    {!list.length && <p className="lead">Nobody left to see.</p>}
  </Card>;
}
