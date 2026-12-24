import { useState } from 'react';
import { SPORTS, eventLabel, eventOf, type SportId } from '../data/sports';
import { PROGS, ageOf, beds, boarders } from '../sim/athletes';
import * as G from '../sim/game';
import type { Athlete, Game, ProgId } from '../sim/types';
import { yearOf } from '../sim/world';
import { act, ui } from '../store';
import { sfx } from '../audio';
import { AFace, Btn, Fit, GoldBar, Icon, Medals, outlook } from './bits';
import { Side } from './side';
import { Abilities } from './training';

type Key = 'hope' | 'name' | 'event' | 'age' | 'form' | 'fat' | 'mor' | 'coach';
const val: Record<Key, (g: Game, a: Athlete) => number | string> = { hope: (g, a) => -outlook(g, a).d, name: (_g, a) => a.name, event: (_g, a) => a.sport + a.ev, age: (g, a) => ageOf(g, a), form: (_g, a) => -a.form, fat: (_g, a) => -a.fat, mor: (_g, a) => a.mor, coach: (g, a) => { const c = G.coachOf(g, a); return c ? G.fit(c, a.ev) : -1; } };
const HEAD: Array<[Key, string]> = [['name', 'Athlete'], ['event', 'Event'], ['age', 'Age'], ['hope', `Podium`], ['form', 'Form'], ['fat', 'Tired'], ['mor', 'Morale'], ['coach', 'Coach']];
const Bar = ({ v, c }: { v: number; c: string }) => <i className="tiny" title={String(Math.round(v))}><b style={{ width: `${v}%`, background: c }} /></i>;
export function SquadPanel({ g, sport }: { g: Game; sport?: SportId }) {
  const y = yearOf(g), [by, setBy] = useState<Key>('hope'), [rev, setRev] = useState(false), [sp, setSp] = useState<SportId | 'all'>(sport ?? 'all'), [sel, setSel] = useState<number[]>([]), [cmp, setCmp] = useState(false), sports = [...new Set(g.athletes.map((a) => a.sport))];
  const l = g.athletes.filter((a) => sp === 'all' || a.sport === sp).sort((a, b) => { const p = val[by](g, a), q = val[by](g, b); return (p < q ? -1 : p > q ? 1 : 0) * (rev ? -1 : 1); }), on = l.filter((a) => sel.includes(a.id)), pick = on.filter((a) => !a.team);
  const flip = (id: number) => { sfx.click(); setSel(sel.includes(id) ? sel.filter((i) => i !== id) : [...sel, id]); };
  const order = (p: ProgId | undefined) => act((x) => { for (const a of x.athletes) if (pick.some((q) => q.id === a.id)) a.prog = p; });
  if (cmp && pick.length > 1) return <Side wide title="Side by side" tools={<Btn on={() => setCmp(false)}>Back to the list</Btn>}><div className="versus">{pick.slice(0, 4).map((a) => { const c = G.coachOf(g, a), o = outlook(g, a); return <div key={a.id}><div className="top2"><AFace g={g} a={a} s={72} /><span className="who"><b>{a.name}</b><small>{ageOf(g, a)}, {eventLabel(eventOf(a.ev), y)}</small><em className={o.c}>{o.t}</em></span></div><GoldBar g={g} a={a} /><p className="num">{G.pbOf(a)?.mark ?? '–'}</p><Abilities g={g} a={a} small /><dl><dt>Form</dt><dd>{Math.round(a.form)}</dd><dt>Tired</dt><dd>{Math.round(a.fat)}</dd><dt>Nerve</dt><dd>{Math.round(a.nerve)}</dd><dt>Morale</dt><dd>{Math.round(a.mor)}</dd><dt>Coach</dt><dd>{c ? <Fit v={G.fit(c, a.ev)} /> : 'None'}</dd></dl><Medals m={a.medals} /><Btn on={() => ui({ panel: { k: 'athlete', id: a.id } })}>Open</Btn></div>; })}</div></Side>;
  return <Side wide title="Athletes" tools={<span className="tool"><Icon n="bed" s={18} /> {boarders(g)}/{beds(g)} beds</span>}>
    {!g.athletes.length && <><p className="lead">Nobody trains here yet.</p><Btn kind="main" on={() => ui({ panel: { k: 'trials' } })}>Hold trials</Btn></>}
    {sports.length > 1 && <div className="chips" role="group" aria-label="Sport"><button type="button" className={sp === 'all' ? 'on' : ''} aria-pressed={sp === 'all'} onClick={() => { setSp('all'); setSel([]); }}>All {g.athletes.length}</button>{sports.map((s) => <button type="button" key={s} className={sp === s ? 'on' : ''} aria-pressed={sp === s} onClick={() => { setSp(s); setSel([]); }}>{SPORTS[s].name} {g.athletes.filter((a) => a.sport === s).length}</button>)}</div>}
    {l.length > 0 && <div className="scrollx"><table className="squadt"><thead><tr><th><button type="button" className={`box ${on.length === l.length ? 'on' : ''}`} aria-label="Select everyone" onClick={() => setSel(on.length === l.length ? [] : l.map((a) => a.id))}><Icon n="check" s={14} /></button></th>{HEAD.map(([k, n]) => <th key={k} aria-sort={by === k ? (rev ? 'descending' : 'ascending') : undefined}><button type="button" className={by === k ? 'on' : ''} onClick={() => { sfx.click(); if (by === k) setRev(!rev); else { setBy(k); setRev(false); } }}>{n}{by === k && <Icon n={rev ? 'up' : 'down'} s={13} />}</button></th>)}<th>Plan</th></tr></thead>
      <tbody>{l.map((a) => { const o = outlook(g, a), c = G.coachOf(g, a), auto = g.auto[a.sport] && !a.team, bad = a.inj > 0 ? `Injured, ${Math.ceil(a.inj)} mo` : a.up && a.up > g.t ? 'Unavailable' : ''; return <tr key={a.id} className={sel.includes(a.id) ? 'on' : ''}><td><button type="button" className={`box ${sel.includes(a.id) ? 'on' : ''}`} aria-pressed={sel.includes(a.id)} aria-label={`Select ${a.name}`} onClick={() => flip(a.id)}><Icon n="check" s={14} /></button></td>
        <td><button type="button" className="nm" onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}><AFace g={g} a={a} s={42} /><span><b>{a.name}</b>{bad ? <em className="tag bad">{bad}</em> : <Medals m={a.medals} />}</span></button></td><td>{eventLabel(eventOf(a.ev), y)}<small>{G.pbOf(a)?.mark}</small></td><td>{a.team ? '' : ageOf(g, a)}</td><td className="gb"><em className={o.c}>{o.t}</em><GoldBar g={g} a={a} /></td>
        <td>{!a.team && <Bar v={a.form} c="#2c6fb0" />}</td><td>{!a.team && <Bar v={a.fat} c={a.fat > 62 ? '#c4452a' : a.fat > 45 ? '#d08a1e' : '#3d8f58'} />}</td><td>{!a.team && <Bar v={a.mor} c={a.mor < 35 ? '#c4452a' : '#3d8f58'} />}</td><td>{c ? <Fit v={G.fit(c, a.ev)} /> : <em className="no">None</em>}</td><td><small>{a.team ? 'Team' : auto ? 'Coaches' : PROGS.find((p) => p.id === a.prog)?.name ?? 'By hand'}</small></td></tr>; })}</tbody></table></div>}
    {pick.length > 0 && <div className="bulk"><b>{pick.length} chosen</b>{PROGS.map((p) => <Btn key={p.id} title={p.does} on={() => order(p.id)}>{p.name}</Btn>)}<Btn on={() => order(undefined)}>By hand</Btn>{g.coaches.length > 0 && <Btn on={() => act((x) => G.assignBest(x, x.athletes.filter((a) => pick.some((q) => q.id === a.id))))}>Best coach</Btn>}{pick.length > 1 && <Btn kind="main" on={() => setCmp(true)}>Compare</Btn>}</div>}
    {l.length > 0 && !pick.length && <p className="hint">Tick several people to give them the same plan or compare them. The gold post marks what usually wins in {g.next}.</p>}
  </Side>;
}
