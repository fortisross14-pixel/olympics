import { Beside } from './talent';
import { useState, type ReactNode } from 'react';
import { ABILITY, ABILITY_COLOR, BLOCKS, LIKES, LOADS, blockOf, mixOf, type BlockId } from '../data/training';
import { SPORTS, eventLabel, eventOf, eventsSoon, goldLevel, type EventDef, type SportId } from '../data/sports';
import { hostOf } from '../data/methods';
import { advise, bigDays, choose, costScale, dayRating, eligible, forecast, seenCap, setEvent, suggestBlock } from '../sim/athletes';
import * as G from '../sim/game';
import type { Athlete, Comp, Game, Load } from '../sim/types';
import { MONTHS, fmt, markValue, yearOf } from '../sim/world';
import { act } from '../store';
import { sfx } from '../audio';
import { AFace, Btn, Coin, Icon, Seg, Switch } from './bits';
import { CoachPick } from './coaches';
import { Arrows } from './bubbles';
import { BUILDINGS } from '../data/buildings';
import { whereOf, worksFor } from '../sim/place';

/** A level in the language of the event: a time, a distance, or a number out of a hundred. */
export const inWords = (g: Game, e: EventDef, v: number, y = yearOf(g)) => (e.gold && e.unit !== 'pts' ? fmt(e, markValue(e, v, y)) : `${Math.round(v)}`);
/** Three abilities: where they are, how far they can go, how much this event cares, and which way they are heading. */
export function Abilities({ g, a, small }: { g: Game; a: Athlete; small?: boolean }) {
  const w = mixOf(eventOf(a.ev)), F = small ? null : forecast(g, a), x = (v: number) => `${Math.max(0, Math.min(100, ((v - 20) / 78) * 100))}%`;
  return <ul className={`abil ${small ? 'small' : ''}`}>{ABILITY.map((n, i) => { const up = F ? F.gain[i] * 12 : 0; return <li key={n} title={`${Math.round(w[i] * 100)}% of what counts in this event`}>
    <span>{n}</span>
    <i style={{ height: small ? 7 : 6 + w[i] * 26 }}><b className="cap" style={{ width: x(seenCap(a, i)), background: `color-mix(in srgb, ${ABILITY_COLOR[i]} 34%, #dfe6dc)` }} /><b style={{ width: x(a.ab[i]), background: ABILITY_COLOR[i] }} /></i>
    <em>{Math.round(a.ab[i])}</em>{F && <em className={`trend ${up > 0.4 ? 'good' : up < -0.4 ? 'low' : ''}`}>{up > 0.05 ? '+' : up < -0.05 ? '−' : ''}{Math.abs(up).toFixed(up > 9.95 ? 0 : 1)}</em>}</li>; })}
    {F && <li className="cap2"><small>Thicker bars matter more in this event. Change per year on the right.</small></li>}</ul>;
}
export const lovesText = (a: Athlete) => `Loves ${LIKES[a.likes]}`;
const RISK = (r: number): [string, 'good' | 'warn' | 'bad'] => (r < 0.05 ? ['Low', 'good'] : r < 0.14 ? ['Some', 'warn'] : ['High', 'bad']);
const LEVER: Partial<Record<SportId, string>> = { gymnastics: 'Routine', cycling: 'The bike', wrestling: 'Sparring', archery: 'Where to practise', football: 'Youth clubs', judo: 'Weight', triathlon: 'Focus', climbing: 'Style' };

/** Sports in which the number of tournaments is the main lever: it belongs among the decisions, not under More. */
const TOURNEY: Partial<Record<SportId, string>> = { tennis: 'Tournaments keep the ranking up', fencing: 'Tournaments teach the rivals’ habits', shooting: 'Matches steady the hand', boxing: 'Every bout wears the body down' };
/** One plan, three choices: what to work on, how hard, and which day to be at their best. */
export function TrainingTab({ g, a }: { g: Game; a: Athlete }) {
  const [err, setErr] = useState<string | null>(null), y = yearOf(g), d = SPORTS[a.sport], e = eventOf(a.ev), auto = !!g.auto[a.sport] && !a.team, led = !!a.led && !a.team, off = auto || led, evs = eventsSoon(y).filter((x) => eligible(a, x)), two = G.secondOf(g, a);
  const set = (f: (q: Athlete) => void) => act((x) => f(x.athletes.find((z) => z.id === a.id)!)), P = a.hold ?? a, base: Athlete = { ...a, block: P.block, bt: P.bt, load: P.load }, A = a.team ? null : G.ahead(g, base), [rk, rc] = RISK(A?.risk ?? 0), now = a.skill, gold = !!e.gold && e.unit !== 'pts';
  const mate = g.athletes.find((x) => x.id === a.partner), free = a.sport === 'rowing' ? g.athletes.filter((x) => x.id !== a.id && x.sport === 'rowing' && x.sex === a.sex && x.id !== a.partner) : [], mates = g.athletes.filter((q) => q.sport === a.sport && q.id !== a.id && !q.team);
  const T = a.team ? null : advise(g, a), same = T && T.block === P.block && (T.block === 'rest' || T.load === P.load) && T.aim === a.aim, c = G.coachOf(g, a), days = a.team ? [] : bigDays(g, a), day = days[0], rest = P.block === 'rest';
  const W = a.team ? null : worksFor(g, a), spot = (b: BlockId) => { const h = whereOf(g, { ...a, block: b }); return h ? BUILDINGS[h.b].name : ''; };
  const meets = <Seg label="Tournaments" v={a.comp} set={(v: Comp) => set((q) => { q.comp = v; })} opts={[{ v: 0, l: 'None', h: 'Free' }, { v: 1, l: 'Some', h: <><Coin v={0.5 * costScale(y) * (a.team ? 2 : 1)} /> a month</> }, { v: 2, l: 'Many', h: <><Coin v={1.25 * costScale(y) * (a.team ? 2 : 1)} />, tiring</> }]} />;
  return <>
    {auto ? <div className="note good">The coaches run {d.name.toLowerCase()}. <Btn kind="quiet" on={() => act((x) => { delete x.auto[a.sport]; })}>Take over</Btn></div>
      : led ? <div className="note good">{c?.name ?? 'The coach'} plans this. <Btn kind="quiet" on={() => set((q) => { q.led = undefined; })}>Plan it myself</Btn></div>
      : T && <div className={`advice ${same ? 'fine' : ''}`}><Icon n={same ? 'check' : 'star'} s={22} /><span className="who"><b>{same ? 'This is a good plan' : T.why}</b><small>{same ? T.why : `${T.block === 'rest' ? 'Rest' : `${blockOf(T.block).name}, ${LOADS[T.load].toLowerCase()}`}${T.aim !== a.aim ? ', ready for every big day' : ''}`}</small></span>{!same && <Btn kind="main" on={() => set((q) => { choose(q, { block: T.block, load: T.block === 'rest' ? undefined : T.load }); q.aim = T.aim; })}>Do this</Btn>}</div>}
    {!a.team && <fieldset disabled={off} className="plan3">
      <h3><i>1</i> Work on <small>or pull them onto a building</small></h3>
      <div className="blocks four" role="radiogroup" aria-label="Work on">{BLOCKS.filter((b) => b.id !== 'race' && b.id !== 'rest').map((b) => { const on = P.block === b.id; return <button type="button" key={b.id} role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => { sfx.click(); set((q) => choose(q, { block: b.id })); }}><i style={{ background: b.color }} /><b>{b.name}</b><small>{spot(b.id)}</small>{W && <Arrows n={W[b.id].arrows} />}</button>; })}</div>
      {!rest && <Beside g={g} a={a} />}
      <h3><i>2</i> How hard</h3>
      <Seg label="How hard" v={rest ? 0 : P.load} set={(v: number) => set((q) => choose(q, v ? { load: v as Load } : { block: 'rest' }))} opts={[{ v: 0, l: 'Rest', h: <span className="rk good">Recover</span> }, ...([1, 2, 3, 4] as Load[]).map((l) => { const [t, k] = RISK(G.ahead(g, { ...base, block: rest ? suggestBlock(a) : P.block, load: l }).risk); return { v: l as number, l: LOADS[l], h: <span className={`rk ${k}`}>{t === 'Low' ? 'Safe' : t === 'Some' ? 'Some risk' : 'Injuries'}</span> }; })]} />
      <h3><i>3</i> Be at their best for</h3>
      <div className="two aims">{([[1, 'Your nationals'], [2, `The Games${g.next >= 1924 && a.sport !== 'tennis' ? ' and the qualifier' : ''}`]] as const).map(([bit, t]) => { const on = !!(a.aim & bit); return <button type="button" key={bit} className={`opt ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => { sfx.click(); set((q) => { q.aim = (q.aim ^ bit) as Athlete['aim']; }); }}><i className="box"><Icon n="check" s={14} /></i><b>{t}</b></button>; })}</div>
      <p className="hint">{a.hold ? `Getting sharp for ${when(day ?? g.t)}. Then back to ${blockOf(a.hold.block).name.toLowerCase()}.` : day !== undefined ? `Two months before, the work turns light and the races many. Next: ${when(day)}.` : a.aim === 1 ? 'No nationals in the diary yet for this event.' : 'No big day planned: they keep building.'}</p>
      {a.study && <p className={`note ${P.load >= 3 ? 'bad' : ''}`}>Studies too, and was promised that training never gets hard.</p>}
    </fieldset>}
    {A && <div className="fourm"><span><small>In four months</small><b>{gold ? <>{inWords(g, e, now)} <Icon n="to" s={15} /> {inWords(g, e, now + A.up)}</> : `${Math.round(now)} to ${(now + A.up).toFixed(1)}`}</b></span><span><small>Tired</small><b className={A.fat > 62 ? 'bad' : A.fat > 45 ? 'warn' : 'good'}>{A.fat > 62 ? 'Exhausted' : A.fat > 45 ? 'Tired' : 'Fresh'}</b></span><span><small>Injury risk</small><b className={rc}>{rk}</b></span></div>}
    <CoachPick g={g} id={a.id} />
    {err && <p className="note bad" role="alert">{err}</p>}
    <fieldset disabled={off && !a.team}>
      {TOURNEY[a.sport] && !rest && <><h3>Tournaments <small>{TOURNEY[a.sport]}</small></h3>{meets}</>}
      {d.levers.length > 0 && <><h3>{LEVER[a.sport]}</h3><Seg label="Focus" v={a.lever} set={(v) => set((q) => { q.lever = v; })} opts={d.levers.map((l) => ({ v: l.id, l: l.label, h: <>{l.hint}{l.cost ? <> <Coin v={l.cost * 0.55 * costScale(y)} /></> : null}</> }))} /></>}
      {a.sport === 'climbing' && <p className="hint">{y >= g.next - 1 ? `The ${g.next} routes will reward ${['power', 'balance', 'endurance'][g.route]}.` : 'The route style is announced the year before the Games.'}</p>}
      {a.sport === 'archery' && <p className="hint">{hostOf(g.next).city} is {hostOf(g.next).wind > 0.55 ? 'a windy place' : hostOf(g.next).wind > 0.35 ? 'breezy at times' : 'a calm place'}.</p>}
      {a.sport === 'rowing' && <><h3>In the boat with</h3>{mate && <p className="mate"><AFace g={g} a={mate} s={44} /> {mate.name}</p>}{free.length ? <div className="picks">{free.map((f) => <Btn key={f.id} on={() => act((x) => { for (const q of x.athletes) if (q.partner === a.id || q.partner === f.id) q.partner = undefined; G.pair(x.athletes.find((q) => q.id === a.id)!, x.athletes.find((q) => q.id === f.id)!); })}>{mate ? 'Switch to' : 'Pair with'} {f.name}</Btn>)}</div> : !mate && <p className="hint">Sign a second rower to make a pair.</p>}</>}
      {a.sport === 'equestrian' && <><h3>{a.horse ? 'Change horse' : 'Buy a horse'}</h3><div className="picks">{G.HORSES.map((q, i) => { const c = Math.round((q.cost * costScale(y)) / 5) * 5; return <Btn key={q.n} off={g.money < c} sound="coin" on={() => setErr(act((x) => G.buyHorse(x, x.athletes.find((z) => z.id === a.id)!, i)))}>{q.n} <Coin v={c} /></Btn>; })}</div></>}
      {a.squad && <><h3>Selection</h3><Seg label="Selection" v={a.squad.pol} set={(v) => set((q) => { q.squad!.pol = v; })} opts={[{ v: 'renew', l: 'Bring in youngsters', h: 'Younger, but strangers' }, { v: 'blend', l: 'Mix', h: 'A bit of both' }, { v: 'keep', l: 'Same eleven', h: 'Know each other, get older' }]} /><p className="hint">A team is best around 27 years old and when it has played together for long.</p></>}
      {a.team && <><h3>Friendly matches</h3>{meets}</>}
    </fieldset>
    {!a.team && <details className="more2"><summary>More</summary>
      {!auto && <Switch on={led} set={() => (a.coach === undefined && !led ? setErr('Give them a coach first.') : (setErr(null), set((q) => { q.led = !q.led; if (q.led) G.delegate(g, q); })))} t="Let the coach plan it" s="Sensible, and checked every month. A good plan of your own is about a tenth better." />}
      <fieldset disabled={off}>
        {!TOURNEY[a.sport] && !rest && <><h3>Local meetings <small>raise form, cost energy</small></h3>{meets}</>}
        {evs.length > 1 && <label className="field">Main event <select value={a.ev} onChange={(q) => set((z) => setEvent(z, q.target.value))}>{evs.map((x) => <option key={x.id} value={x.id}>{eventLabel(x, y)}</option>)}</select></label>}
        {evs.length > 1 && !['rowing', 'tennis', 'equestrian'].includes(a.sport) && <label className="field">Second event <select value={a.second === null ? 'none' : a.second ?? 'auto'} onChange={(q) => set((z) => { z.second = q.target.value === 'none' ? null : q.target.value === 'auto' ? undefined : q.target.value; })}><option value="auto">Coach decides{a.second === undefined ? ` (${two ? two.name : 'none'})` : ''}</option><option value="none">None</option>{evs.filter((x) => x.id !== a.ev).map((x) => <option key={x.id} value={x.id}>{eventLabel(x, y)}</option>)}</select></label>}
        {mates.length > 0 && !off && <Btn on={() => act((x) => { for (const q of x.athletes) if (q.sport === a.sport && q.id !== a.id && !q.team && !q.led) { choose(q, { block: P.block, load: rest ? undefined : P.load }); q.aim = a.aim; q.comp = a.comp; } })}>Same plan for all {mates.length + 1} in {d.name.toLowerCase()}</Btn>}
      </fieldset></details>}
  </>;
}

// ---------- marks ----------
type M = Athlete['ms'][0];
const when = (t: number) => `${MONTHS[t % 12].slice(0, 3)} ${1893 + Math.floor(t / 12)}`;
/** The best of every month as a line, with the programme of the time underneath. */
function MarkChart({ g, a, l }: { g: Game; a: Athlete; l: M[] }) {
  const e = eventOf(a.ev), [at, setAt] = useState<number | null>(null), W = 500, H = 236, L = 62, R = 14, T = 16, B = 172, y1 = yearOf(g), t0 = l[0][0], t1 = Math.max(l.at(-1)![0], t0 + 5), X = (t: number) => L + ((t - t0 + 0.5) / (t1 - t0 + 1)) * (W - L - R);
  const vs = l.map((m) => m[1]), goal = goldLevel(g.next), top = Math.max(...vs), low = Math.min(...vs), show = goal - top < Math.max(9, (top - low) * 1.4), hi = Math.max(top, show ? goal : top) + 1, lo = low - 1, Y = (v: number) => B - ((v - lo) / (hi - lo)) * (B - T);
  const step = [1, 2, 4, 5, 10].find((s) => (hi - lo) / s <= 5) ?? 20, ticks: number[] = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
  const path = l.map((m, i) => `${i && m[0] - l[i - 1][0] < 4 ? 'L' : 'M'}${X(m[0]).toFixed(1)} ${Y(m[1]).toFixed(1)}`).join(''), bw = (W - L - R) / (t1 - t0 + 1);
  const runs: Array<{ b: number; from: number; to: number }> = []; for (const m of l) { const r = runs.at(-1); if (r && r.b === m[3] && m[0] - r.to <= 2) r.to = m[0]; else runs.push({ b: m[3], from: m[0], to: m[0] }); }
  const yrs: number[] = []; for (let q = Math.ceil(t0 / 12); q * 12 <= t1; q++) yrs.push(q * 12);
  const cur = at === null ? null : l[at], find = (ev: React.PointerEvent<SVGSVGElement>) => { const b = ev.currentTarget.getBoundingClientRect(), t = t0 + (((ev.clientX - b.left) / b.width) * W - L) / bw - 0.5; let k = 0; l.forEach((m, i) => { if (Math.abs(m[0] - t) < Math.abs(l[k][0] - t)) k = i; }); setAt(k); };
  const key = (ev: React.KeyboardEvent) => { if (ev.key === 'ArrowLeft') setAt(Math.max(0, (at ?? l.length) - 1)); else if (ev.key === 'ArrowRight') setAt(Math.min(l.length - 1, (at ?? -1) + 1)); else return; ev.preventDefault(); };
  return <div className="markc"><p className="readout" aria-live="polite">{cur ? <><b>{inWords(g, e, cur[1])}</b> {when(cur[0])}, {blockOf(BLOCKS[cur[3]].id).name.toLowerCase()}{cur[4] ? `, ${LOADS[cur[4]].toLowerCase()}` : ''}{cur[2] ? ', in competition' : ', in training'}</> : <>Touch the chart to read a month. Dots are competitions.</>}</p>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0} aria-label={`Best of each month, from ${inWords(g, e, vs[0])} to ${inWords(g, e, vs.at(-1)!)}`} onPointerMove={find} onPointerDown={find} onPointerLeave={() => setAt(null)} onKeyDown={key}>
      {ticks.map((v) => <g key={v}><path d={`M${L} ${Y(v)}H${W - R}`} stroke="#dbe4de" /><text x={L - 8} y={Y(v) + 4.5} textAnchor="end">{inWords(g, e, v, y1)}</text></g>)}
      {show && <><path d={`M${L} ${Y(goal)}H${W - R}`} stroke="#48606c" strokeWidth="1.5" strokeDasharray="6 4" /><text x={W - R} y={Y(goal) - 6} textAnchor="end" className="ref">Wins in {g.next}: {inWords(g, e, goal, g.next)}</text></>}
      <path d={path} fill="none" stroke="#10304a" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {l.map((m, i) => (m[2] ? <circle key={i} cx={X(m[0])} cy={Y(m[1])} r={l.length > 40 ? 3 : 4} fill="#10304a" stroke="#fff" strokeWidth="1.5" /> : null))}
      {runs.map((r, i) => { const x = X(r.from) - bw / 2 + 1, w = Math.max(2, (r.to - r.from + 1) * bw - 2), n = BLOCKS[r.b].name; return <g key={i}><rect x={x} y={B + 12} width={w} height={14} rx="2" fill={BLOCKS[r.b].color} />{w > n.length * 7 + 10 && <text x={x + w / 2} y={B + 42} textAnchor="middle">{n}</text>}</g>; })}
      {yrs.map((t) => <text key={t} x={X(t) - bw / 2} y={H - 4} className="yr2">{1893 + t / 12}</text>)}
      {cur && <><path d={`M${X(cur[0])} ${T - 6}V${B + 26}`} stroke="#48606c" /><circle cx={X(cur[0])} cy={Y(cur[1])} r="5.5" fill="#10304a" stroke="#fff" strokeWidth="2" /></>}
    </svg>
    <ul className="leg">{BLOCKS.filter((_, i) => runs.some((r) => r.b === i)).map((b) => <li key={b.id}><i style={{ background: b.color }} />{b.name}</li>)}</ul></div>;
}
export function MarksTab({ g, a }: { g: Game; a: Athlete }) {
  const e = eventOf(a.ev), [span, setSpan] = useState<12 | 24 | 99>(24), all = a.ms, l = all.filter((m) => m[0] > g.t - span), word = (v: number) => inWords(g, e, v), evs = Object.entries(a.bests);
  if (all.length < 2) return <p className="lead">Marks are noted every month. Come back in a while.</p>;
  const use = l.length > 1 ? l : all, k = Math.max(1, Math.min(3, Math.floor(use.length / 2))), top = (q: M[]) => Math.max(...q.map((m) => m[1])), from = top(use.slice(0, k)), to = top(use.slice(-k)), d = to - from;
  // what each programme brought: change of the monthly level, month by month
  const by = BLOCKS.map((b, i) => { let n = 0, up = 0; for (let j = 1; j < all.length; j++) if (all[j][3] === i && all[j][0] - all[j - 1][0] <= 2 && all[j][2] === all[j - 1][2]) { n++; up += all[j][1] - all[j - 1][1]; } return { b, n, up }; }).filter((x) => x.n >= 3).sort((p, q) => q.up / q.n - p.up / p.n);
  const verdict: ReactNode = d > 1.2 ? <em className="good">Getting better</em> : d < -1.2 ? <em className="no">Losing ground</em> : <em className="mid">Standing still</em>;
  return <><div className="moved"><span><small>{when(use[0][0])}</small><b>{word(from)}</b></span><Icon n="to" s={24} /><span><small>{when(use.at(-1)![0])}</small><b>{word(to)}</b></span>{verdict}</div>
    <Seg label="Period" v={span} set={setSpan} opts={[{ v: 12, l: '1 year' }, { v: 24, l: '2 years' }, { v: 99, l: 'All' }]} />
    <MarkChart g={g} a={a} l={use} />
    {by.length > 0 && <><h3>What has worked <small>gain per month so far</small></h3><ul className="worked">{by.map(({ b, n, up }) => <li key={b.id}><i style={{ background: b.color }} /><b>{b.name}</b><small>{n} months</small><em className={up / n > 0.05 ? 'good' : up / n < -0.05 ? 'no' : ''}>{up >= 0 ? '+' : '−'}{Math.abs(up / n).toFixed(2)}</em></li>)}</ul></>}
    {evs.length > 0 && <><h3>Personal bests</h3><ul className="pbs">{evs.map(([q, b]) => <li key={q}><small>{eventLabel(eventOf(q), yearOf(g))}</small><b>{b.mark}</b><small>{b.y}</small></li>)}</ul></>}
    <details><summary>Every month in a table</summary><table className="tbl"><tbody>{[...use].reverse().map((m) => <tr key={m[0]}><td>{when(m[0])}</td><td className="r"><b>{word(m[1])}</b></td><td>{BLOCKS[m[3]].name}{m[4] ? `, ${LOADS[m[4]].toLowerCase()}` : ''}</td><td>{m[2] ? 'Competition' : 'Training'}</td></tr>)}</tbody></table></details></>;
}
export { dayRating };
