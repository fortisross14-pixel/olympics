import { TIERS } from '../data/care';
import { natName } from '../data/countries';
import * as G from '../sim/game';
import type { Game, Modal } from '../sim/types';
import { yearOf } from '../sim/world';
import { act, ui } from '../store';
import { Btn, Icon } from './bits';
import { Card } from './card';
import { NewPowers } from './powers';

const Path = ({ n }: { n: number }) => <ol className="tiers" aria-label={`Step ${n} of 5: ${TIERS[n - 1].name}`}>{TIERS.map((t, i) => <li key={t.name} className={i + 1 < n ? 'past' : i + 1 === n ? 'on' : ''}><i>{i + 1 < n ? <Icon n="check" s={20} /> : i + 1}</i><small>{t.name}</small></li>)}</ol>;
const Need = ({ s }: { s: G.Step }) => <li className={s.ok ? 'on' : ''}><Icon n={s.ok ? 'check' : 'close'} s={16} />{s.t}{s.of > 1 && <b>{s.have} of {s.of}</b>}</li>;
/** What the institution is, and what is missing for the next step. */
export function TierBox({ g }: { g: Game }) {
  const c = G.climb(g), next = TIERS[g.tier]; if (G.inShort(g)) return null;
  return <section className="tierbox"><h3>What you have become</h3><Path n={g.tier} />
    {c ? <><p><b>To become {/^[AEIO]/.test(next.name) ? 'an' : 'a'} {next.name[0] === 'O' ? next.name : next.name.toLowerCase()}</b></p><ul className="near">{c.all.map((s) => <Need key={s.t} s={s} />)}</ul><p className="or">and one of these</p><ul className="near">{c.any.map((s) => <Need key={s.t} s={s} />)}</ul><p className="hint">Brings: {next.perks.map((p) => p[0].toLowerCase() + p.slice(1)).join(', ')}.</p></> : <p className="lead">{TIERS[4].line}</p>}</section>;
}
export function TierCard({ g, m }: { g: Game; m: Extract<Modal, { k: 'tier' }> }) {
  const t = TIERS[m.n - 1], last = m.n === TIERS.length;
  return <Card wide tone="good" title={t.name} foot={<><Btn on={() => { act((x) => { x.modals.shift(); }); ui({ panel: { k: 'office' } }); }}>{last ? 'To the committee' : 'What comes next'}</Btn><Btn kind="main" cls="big" sound="good" on={() => act((x) => { x.modals.shift(); })}>Continue</Btn></>}>
    <p className="lead">{natName(g.nat, yearOf(g))}, {yearOf(g)}. {t.line}</p><Path n={m.n} /><h3>From today</h3><ul className="near perks">{t.perks.map((p) => <li key={p} className="on"><Icon n="check" s={20} />{p}</li>)}</ul><NewPowers g={g} n={m.n} />{m.n >= 4 && <p className="hint">Your rivals have noticed too. They will train harder to beat you.</p>}</Card>;
}
