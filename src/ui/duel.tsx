import { useState } from 'react';
import { natName } from '../data/countries';
import { SPORTS } from '../data/sports';
import * as D from '../sim/duel';
import type { Game, Modal } from '../sim/types';
import { act } from '../store';
import { sfx } from '../audio';
import { Btn, Flag } from './bits';
import { Card } from './card';

/** Name the country to beat at the next Games. */
export function DuelCard({ g, m }: { g: Game; m: Extract<Modal, { k: 'duel' }> }) {
  const [i, set] = useState<number | null>(null);
  return <Card wide title={`Who do you want to beat in ${g.next}?`} foot={<><Btn on={() => act((x) => D.name(x, null))}>Nobody this time</Btn><Btn kind="main" cls="big" off={i === null} sound="good" on={() => act((x) => D.name(x, i))}>{i === null ? 'Choose a country' : 'That is the one'}</Btn></>}>
    <p className="hint">Gold counts 3, silver 2, bronze 1. Beat them, and they will turn to your best sport.</p>
    <div className="three duels">{m.list.map((d, k) => { const s = D.stake(d); return <button type="button" key={d.nat} aria-pressed={i === k} className={`opt ${i === k ? 'on' : ''}`} onClick={() => { sfx.click(); set(k); }}><Flag c={d.nat} w={72} /><b>{natName(d.nat, g.next)}</b><em>{d.back ? 'Wants revenge' : D.WEIGHT[d.w]}</em><small>Usually {d.pts} points</small><span className="pay">Fame +{Math.round(s.fame)}, trust up to +{s.trust}</span></button>; })}</div></Card>;
}
/** The running score, at the top of the Games. */
export function DuelScore({ g }: { g: Game }) {
  if (!g.duel || !g.games || g.games.meet) return null; const [us, them] = D.score(g);
  return <span className={`gduel ${us > them ? 'up' : us < them ? 'down' : ''}`} aria-label={`Against ${natName(g.duel.nat, g.next)}: ${us} to ${them}`}><Flag c={g.nat} w={28} /><b>{us}</b><i>:</i><b>{them}</b><Flag c={g.duel.nat} w={28} /></span>;
}
export function DuelEnd({ g, d, y }: { g: Game; d: NonNullable<Extract<Modal, { k: 'review' }>['duel']>; y: number }) {
  const won = d.us > d.them, n = natName(d.nat, y);
  return <div className={`duelend ${won ? 'won' : ''}`}><Flag c={g.nat} w={40} /><b className="sc">{d.us} : {d.them}</b><Flag c={d.nat} w={40} /><span><b>{won ? `You beat ${n}` : d.us === d.them ? `${n} drew level` : `${n} stayed ahead`}</b><small>{won ? `Fame +${d.fame}, trust +${d.trust}.${d.to ? ` They now put their money into ${SPORTS[d.to].name.toLowerCase()}${d.from ? ` and leave ${SPORTS[d.from].name.toLowerCase()}` : ''}.` : ''}` : d.fame ? `Fame ${d.fame}.` : ''}</small></span></div>;
}
