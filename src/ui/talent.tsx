import { FIRST, MOST_TALENTS, NEXT, talent, type TalentId } from '../data/powers';
import { bond, bondOn, grow, type Bond } from '../sim/bond';
import type { Athlete, Game } from '../sim/types';
import type { BlockId } from '../data/training';
import { act } from '../store';
import { sfx } from '../audio';
import { Icon } from './bits';

const first = (n: string) => n.split(' ')[0];
/** Who they train beside, in a few words. */
export function beside(g: Game, a: Athlete, b: Bond): string {
  if (b.side === 'star') return `Trains with ${g.star?.name ?? 'the champion'}`; if (b.side === 'alone') return 'Alone, as they like it'; if (!b.who) return a.block === 'rest' || a.block === 'race' ? '' : 'Trains alone';
  const n = first(b.who.name); return b.side === 'chase' ? `Chases ${n}, who is better` : b.side === 'far' ? `Cannot keep up with ${n}` : b.side === 'even' ? `Evenly matched with ${n}` : `Shows ${n} how it is done`;
}
export const pct = (k: number) => `+${Math.round(k * 100)}%`;
export function Beside({ g, a, on }: { g: Game; a: Athlete; on?: BlockId }) {
  const b = on ? bondOn(g, a, on) : bond(g, a), t = beside(g, on ? { ...a, block: on } : a, b); if (!t) return null;
  return <p className={`beside ${b.k >= 0.12 ? 'good' : b.k >= 0.05 ? 'mid' : 'low'}`}><Icon n="squad" s={18} /><span>{t}</span>{b.k > 0 && <b>{pct(b.k)}</b>}</p>;
}
/** Two talents, one choice, for life. And the ones already chosen. */
export function Talents({ g, a }: { g: Game; a: Athlete }) {
  if (a.team) return null; const has = a.tal ?? [], n = has.length, from = a.nxt ?? a.skill + FIRST, left = from - a.skill;
  const pick = (t: TalentId) => { sfx.star(); act((x) => grow(x, x.athletes.find((z) => z.id === a.id)!, t)); };
  return <section className="talents">{a.due && <div className="due"><h3><Icon n="star" s={20} /> Breakthrough: choose a talent for life</h3><div className="two">{a.due.map((id) => { const t = talent(id); return <button type="button" key={id} className="opt tal" onClick={() => pick(id)}><i><Icon n={t.icon} s={30} /></i><span><b>{t.name}</b><small>{t.does}.</small><em>{t.so}</em></span></button>; })}</div></div>}
    {(n > 0 || !a.due) && <><h3>Talents <small>{n} of {MOST_TALENTS}</small></h3>{has.map((id) => { const t = talent(id); return <p key={id} className="had"><i><Icon n={t.icon} s={20} /></i><span><b>{t.name}.</b> {t.does}.</span></p>; })}{!a.due && n < MOST_TALENTS && <div className="till"><small>Next breakthrough</small><i><b style={{ width: `${Math.max(4, Math.min(100, (1 - left / (n || a.nxt === undefined ? NEXT : FIRST)) * 100))}%` }} /></i></div>}</>}</section>;
}
