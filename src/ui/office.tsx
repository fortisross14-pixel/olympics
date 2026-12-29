import { useEffect } from 'react';
import { natName } from '../data/countries';
import { eventLabel, eventOf } from '../data/sports';
import * as G from '../sim/game';
import { identity, todo, type Go } from '../sim/story';
import type { Game } from '../sim/types';
import { MONTHS } from '../sim/world';
import { ui, type Panel } from '../store';
import { AFace, Btn, Coin, Flag, Icon, Line } from './bits';
import { Side } from './side';
import { PactBox } from './pact';
import { TierBox } from './tier';
import { Running } from './board';

export const goTo = (go: Go) => ui({ panel: go as unknown as Panel });
export const chance = (p: number) => (p > 0.8 ? 'Almost certain' : p > 0.55 ? 'Likely' : p > 0.3 ? 'Even chance' : p > 0.12 ? 'Outside chance' : 'Unlikely');
/** Will the target be met, if the Games were held with today's people? */
export function forecastOf(g: Game) {
  const en = G.suggest(g, g.next).map((e) => ({ ev: e.ev, ids: e.ids })), p = G.project(g, en), q = g.goal, best = Object.entries(p.per).sort((a, b) => b[1].medal * 2 + b[1].gold - a[1].medal * 2 - a[1].gold).slice(0, 4), want = q?.kind === 'gold' ? p.golds : q?.kind === 'finish' ? p.top4 : p.mean, need = q?.n ?? 1;
  return { p, best, en, word: want >= need * 1.25 ? 'On course for the target' : want >= need * 0.8 ? 'Close to the target' : want >= need * 0.45 ? 'Behind the target' : 'Far from the target', c: want >= need * 1.25 ? 'good' : want >= need * 0.8 ? 'mid' : 'low' };
}
export function OfficePanel({ g }: { g: Game }) {
  const l = todo(g), F = g.athletes.length ? forecastOf(g) : null, ms = G.upcoming(g, 3), plan = G.upcoming(g, 9).map((m) => ({ t: m.t, cost: m.kind === 'tour' ? 0 : G.meetCost(g, m, G.goers(g, m).map((a) => a.id)) })), money = G.outlookMoney(g, 24, plan), low = Math.min(...money.map((x) => x[1])), id = identity(g), four = g.goal?.kind === 'finish', news = [...g.toasts].reverse().slice(0, 14), last = g.toasts.at(-1)?.id ?? 0;
  useEffect(() => { if (last > g.read) { g.read = last; } }, [last, g]);
  return <Side wide title="The committee" tools={id && <span className="tool ident" title={id.why}>{id.name}</span>}><div className="cols">
    <div>
      <h3>To do</h3>
      {l.length ? <ul className="todo">{l.map((x) => <li key={x.t}><button type="button" className={x.tone} onClick={() => goTo(x.go)}><span><b>{x.t}</b>{x.s && <small>{x.s}</small>}</span><Icon n="up" s={18} /></button></li>)}</ul> : <p className="lead">All quiet. Let time run.</p>}
      <h3>If the {g.next} Games were today</h3>
      {F && F.en.length ? <><div className="fore"><span><b>{F.p.lo === F.p.hi ? F.p.lo : `${F.p.lo} to ${F.p.hi}`}</b><small>medals</small></span>{four ? <span><b>{F.p.top4.toFixed(1)}</b><small>top-four finishes</small></span> : <span><b>{F.p.golds.toFixed(F.p.golds < 3 ? 1 : 0)}</b><small>golds expected</small></span>}{!G.inShort(g) && <em className={F.c}>{F.word}</em>}</div>
        <ul className="best">{F.best.map(([ev, o]) => { const a = g.athletes.find((x) => x.id === F.en.find((e) => e.ev === ev)!.ids[0])!; return <li key={ev}><button type="button" onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}><AFace g={g} a={a} s={40} /><span className="who"><b>{a.name}</b><small>{eventLabel(eventOf(ev), g.next)}</small></span><span className="pc"><i><b style={{ width: `${(four ? o.top4 : o.medal) * 100}%` }} /></i><small>{Math.min(98, Math.round((four ? o.top4 : o.medal) * 100))}% {four ? 'top four' : 'medal'}</small></span></button></li>; })}</ul></> : <p className="hint">Nobody could compete yet.</p>}
      <p className="targets"><small>Target</small><b>{G.inShort(g) ? G.sceneNow(g)!.goals[0].text : g.goal?.text}</b>{g.duel && <><small>To beat</small><b><Flag c={g.duel.nat} w={24} /> {natName(g.duel.nat, g.next)}</b></>}</p>
    </div>
    <div>
      <TierBox g={g} />
      {!G.inShort(g) && <Btn on={() => ui({ panel: { k: 'powers' } })}><Icon n="star" s={18} /> Your powers</Btn>}
      <PactBox g={g} />
      <Running g={g} />
      <h3>Next dates</h3>
      <ul className="dates">{ms.map((m) => { const n = G.goers(g, m).length; return <li key={m.key}><button type="button" onClick={() => ui({ panel: { k: 'season', key: m.key } })}><time>{MONTHS[m.t % 12].slice(0, 3)}<small>{m.y}</small></time><span className="who"><b>{m.name}</b><small>{m.city || natName(g.nat, m.y)}</small></span><em className={n ? 'good' : 'low'}>{n ? `${n} going` : 'Nobody'}</em></button></li>; })}{!ms.length && <li className="hint">No meetings while the war lasts.</li>}</ul>
      <h3>Money, next two years <small>{low < 0 ? 'runs out' : 'if nothing changes'}</small></h3>
      <button type="button" className="chart" onClick={() => ui({ panel: { k: 'money' } })}><Line pts={money} mark={low < 0 ? 0 : undefined} fill={low < 0 ? '#c4452a' : '#3d8f58'} label={`From ${money[0][1]} to ${money.at(-1)![1]} coins`} /><span><Coin v={money[0][1]} /><Coin v={money.at(-1)![1]} /></span></button>
      <h3>News</h3>
      <ul className="news">{news.map((t) => { const a = g.athletes.find((x) => x.id === t.ath); return <li key={t.id} className={`${t.tone} ${t.head ? 'big' : ''}`}><small>{MONTHS[t.t % 12].slice(0, 3)} {1893 + Math.floor(t.t / 12)}</small>{t.head && <b>{t.head}</b>}{a ? <button type="button" onClick={() => ui({ panel: { k: 'athlete', id: a.id } })}>{t.text}</button> : <span>{t.text}</span>}</li>; })}{!news.length && <li><span>Nothing yet.</span></li>}</ul>
    </div></div></Side>;
}
