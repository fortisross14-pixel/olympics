import { ABILITY, ABILITY_COLOR, HALF_DAYS, LIKES, SPECIALTY, VENUE_WORK, likeText, mixOf, type Three } from '../data/training';
import { SPORTS, eventOf } from '../data/sports';
import { forecast, freeOf, seenCap, suggestWeek } from '../sim/athletes';
import type { Athlete, Game, Load } from '../sim/types';
import { act } from '../store';
import { Btn, Icon, Meter, Seg } from './bits';

const FREE = '#dfe6dc', DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Spread the sessions so the week looks like a week: hard things in the morning, free time in the afternoon. */
function timetable(p: Three): number[] {
  const left = [...p, HALF_DAYS - p[0] - p[1] - p[2]], out: number[] = Array(HALF_DAYS).fill(-1);
  const order = [0, 2, 4, 1, 3, 5, 7, 9, 11, 6, 8, 10]; let at = 0;
  while (at < HALF_DAYS) { let k = 0; const share = left.map((n, i) => (i === 3 ? (at >= 6 ? n * 1.6 : n * 0.2) : n)); for (let i = 1; i < 4; i++) if (share[i] > share[k]) k = i; if (!left[k]) k = left.findIndex((n) => n > 0); out[order[at++]] = k; left[k]--; }
  return out;
}
/** Three abilities: where they are, how far they can go, how much this event cares, and which way they are heading. */
export function Abilities({ g, a, small }: { g: Game; a: Athlete; small?: boolean }) {
  const w = mixOf(eventOf(a.ev)), F = small ? null : forecast(g, a), x = (v: number) => `${Math.max(0, Math.min(100, ((v - 20) / 78) * 100))}%`;
  return <ul className={`abil ${small ? 'small' : ''}`}>{ABILITY.map((n, i) => { const up = F ? F.gain[i] * 12 : 0; return <li key={n} title={`${Math.round(w[i] * 100)}% of what counts in this event`}>
    <span>{n}</span>
    <i style={{ height: small ? 7 : 6 + w[i] * 26 }}><b className="cap" style={{ width: x(seenCap(a, i)), background: `color-mix(in srgb, ${ABILITY_COLOR[i]} 34%, #dfe6dc)` }} /><b style={{ width: x(a.ab[i]), background: ABILITY_COLOR[i] }} /></i>
    <em>{Math.round(a.ab[i])}</em>{F && <em className={`trend ${up > 0.4 ? 'good' : up < -0.4 ? 'low' : ''}`}>{up > 0.05 ? '+' : up < -0.05 ? '−' : ''}{Math.abs(up).toFixed(up > 9.95 ? 0 : 1)}</em>}</li>; })}
    {F && <li className="cap2"><small>Thicker bars matter more. Change per year on the right.</small></li>}</ul>;
}
const PRESETS: Array<[string, (a: Athlete) => Three]> = [['Suggested', suggestWeek], ['Strength', () => [6, 2, 1]], ['Fitness', () => [1, 6, 2]], ['Technique', () => [1, 2, 6]], ['Light', () => [1, 2, 2]]];
/** The training week: twelve half-days to share out. What is left over is free time. */
export function Week({ g, a, off }: { g: Game; a: Athlete; off: boolean }) {
  const F = forecast(g, a), free = freeOf(a), col = [...ABILITY_COLOR, FREE], names = ['Gym', VENUE_WORK[a.sport], 'Drills', 'Free time'], builds = ['strength', 'fitness', 'technique', 'morale'], cells = timetable(a.plan), idle = a.load === 0;
  const mates = g.athletes.filter((q) => q.sport === a.sport && q.id !== a.id && !q.team), set = (f: (q: Athlete) => void) => act((x) => f(x.athletes.find((q) => q.id === a.id)!));
  const liked = a.likes < 4 ? a.likes : -1;
  return <section className={`week ${idle ? 'idle' : ''}`}>
    <div className="days" aria-hidden="true">{DAYS.map((d) => <small key={d}>{d}</small>)}{cells.map((k, i) => <i key={i} style={{ background: idle ? FREE : col[k] }} />)}</div>
    <ul className="shares">{names.map((n, i) => <li key={n}><i style={{ background: col[i] }} /><span><b>{n}</b><small>{builds[i]}{liked === i && <em className="good"> favourite</em>}</small></span>
      {i < 3 ? <><button type="button" className="step" aria-label={`Less ${n}`} disabled={off || a.plan[i] <= 0} onClick={() => set((q) => { q.plan[i]--; })}><Icon n="minus" s={18} /></button><em>{a.plan[i]}</em><button type="button" className="step" aria-label={`More ${n}`} disabled={off || free <= 0 || a.plan[i] >= 9} onClick={() => set((q) => { q.plan[i]++; })}><Icon n="plus" s={18} /></button></> : <em className={`free ${free < 3 || (a.study && free < 5) ? 'no' : ''}`}>{free}</em>}</li>)}</ul>
    <div className="presets">{PRESETS.map(([n, f]) => { const p = f(a), on = p.every((v, i) => v === a.plan[i]); return <button type="button" key={n} disabled={off} className={on ? 'on' : ''} onClick={() => set((q) => { q.plan = f(q); })}>{n}</button>; })}</div>
    <Seg label="Intensity" v={a.load} set={(v: Load) => set((q) => { q.load = v; })} opts={[{ v: 0, l: 'Rest' }, { v: 1, l: 'Easy' }, { v: 2, l: 'Steady' }, { v: 3, l: 'Hard' }]} />
    {a.study && free < 5 && <p className="note bad">Was promised 5 free half-days to study.</p>}
    <div className="meters"><Meter l="Fatigue" v={a.fat} to={F.fat} tone={a.fat > 62 ? 'bad' : a.fat > 45 ? 'warn' : 'good'} hint="High fatigue brings injuries and slows progress." /><Meter l="Morale" v={a.mor} to={F.mor} tone={a.mor < 35 ? 'bad' : undefined} hint="Free time, favourite work, gardens and a canteen raise it. Unhappy people train badly and may leave." /><Meter l="Form" v={a.form} to={F.form} hint="Current sharpness. Competitions raise it, tiredness lowers it." /></div>
    <p className="hint">The small marks show where this week is taking them.</p>
    {mates.length > 0 && !off && <Btn on={() => act((x) => { for (const q of x.athletes) if (q.sport === a.sport && !q.team) { q.plan = q.ev === a.ev || q.id === a.id ? [...a.plan] : suggestWeek(q); q.load = a.load; } })}>Same week for all {mates.length + 1} in {SPORTS[a.sport].name.toLowerCase()}</Btn>}
  </section>;
}
export const lovesText = (a: Athlete) => `Loves ${likeText(a.likes, a.sport) ?? LIKES[a.likes]}`;
export const specialtyText = (n?: number) => (n === undefined ? '' : SPECIALTY[n]);
