import { useState } from 'react';
import { ENVELOPES } from '../data/care';
import { hostOf } from '../data/methods';
import * as G from '../sim/game';
import type { Game, Level, Modal, Plan } from '../sim/types';
import { MONTHS } from '../sim/world';
import { act, ui } from '../store';
import { Btn, Coin, Icon, Line, Seg } from './bits';
import { Card } from './card';

const NAMES = ['Small', 'Usual', 'Big'] as const;
/** The money from now until the Games, if this budget stays: what is left on the day, and the worst month on the way. */
export function futureOf(g: Game, plan: Plan) {
  const q = { ...g, plan } as Game, n = Math.max(6, G.monthsToGames(g)), dates = G.upcoming(g, 12).filter((m) => m.t <= g.t + n).map((m) => ({ t: m.t, cost: m.kind === 'tour' ? 0 : G.meetCost(g, m, G.goers(g, m).map((a) => a.id)) }));
  const pts = G.outlookMoney(q, n, dates), low = pts.reduce((a, b) => (b[1] < a[1] ? b : a)), trip = Math.max(0, G.tripNeed(g) - (g.trip ?? 0)), end = pts.at(-1)![1];
  return { pts, low, trip, end, net: G.ledger(q).net, short: low[1] < 0 ? 'broke' : end < trip ? 'trip' : null } as const;
}
export function Envelopes({ g, plan, set }: { g: Game; plan: Plan; set: (p: Plan) => void }) {
  return <ul className="envs">{ENVELOPES.map((e) => <li key={e.id}><Icon n={e.icon} s={30} /><span className="who"><b>{e.name}</b><small>{e.pays}</small></span>
    <Seg label={`Budget for ${e.name.toLowerCase()}`} v={plan[e.id]} set={(v: Level) => set({ ...plan, [e.id]: v })} opts={([0, 1, 2] as const).map((v) => ({ v, l: NAMES[v], h: e.size[v].cost === 1 ? undefined : `${e.size[v].cost > 1 ? '+' : '−'}${Math.round(Math.abs(e.size[v].cost - 1) * 100)}%` }))} />
    <em className={plan[e.id] === 2 ? 'good' : plan[e.id] === 0 ? 'no' : ''}>{e.size[plan[e.id]].says}</em></li>)}</ul>;
}
export function Future({ g, plan }: { g: Game; plan: Plan }) {
  const F = futureOf(g, plan), city = hostOf(g.next).city, when = `${MONTHS[F.low[0] % 12]} ${1893 + Math.floor(F.low[0] / 12)}`;
  return <div className="future"><div className="chart"><Line pts={F.pts} h={74} mark={F.trip || 0} fill={F.short ? '#c4452a' : '#3d8f58'} label={`Money from ${F.pts[0][1]} now to ${F.end} at the Games`} /><span><b>Now <Coin v={F.pts[0][1]} /></b>{F.trip > 0 && <small className="dash">trip: <Coin v={F.trip} /></small>}<b>{city} <Coin v={F.end} /></b></span></div>
    <p className={`note ${F.short ? 'bad' : 'good'}`}>{F.short === 'broke' ? `Runs out in ${when}.` : F.short === 'trip' ? `${F.trip - F.end} short for taking everybody to ${city}.` : F.trip ? `Pays for the whole trip to ${city}.` : 'The trip is already paid for.'} <b><Coin v={F.net} plus /> a month</b></p></div>;
}
/** The same envelopes, always open to change, on the money page. */
export const BudgetBox = ({ g }: { g: Game }) => <section className="budget"><h3>Yearly budget</h3><Envelopes g={g} plan={g.plan} set={(p) => act((x) => { x.plan = p; })} /><Future g={g} plan={g.plan} /></section>;
/** January, second page: how much for what. */
export function BudgetCard({ g, m, back }: { g: Game; m: Extract<Modal, { k: 'year' }>; back: () => void }) {
  const [plan, setPlan] = useState<Plan>(g.plan);
  return <Card wide title={`The budget for ${m.y}`} foot={<><Btn on={back}>Back</Btn><Btn kind="main" cls="big" sound="coin" on={() => act((x) => { x.plan = plan; if (!x.tips.includes('budget')) x.tips.push('budget'); x.modals.shift(); })}>Agree the budget</Btn></>}><Envelopes g={g} plan={plan} set={setPlan} /><Future g={g} plan={plan} /></Card>;
}
/** What is worn, and one button to put it right. */
export function RepairBox({ g }: { g: Game }) {
  const l = G.worn(g), [err, setErr] = useState<string | null>(null); if (!l.length) return null; const all = l.reduce((n, b) => n + G.mendCost(g, b), 0), one = G.mendCost(g, l[0]);
  return <div className="tripbox repair"><Icon n="wrench" s={28} /><span className="who"><b>{l.length === 1 ? 'One building needs' : `${l.length} buildings need`} repairs</b><small>{err ?? (g.plan.care < 2 ? 'A big buildings budget keeps everything new' : 'Your caretakers are working on it')}</small></span><Btn on={() => ui({ lens: 'wear', panel: null })}>Show me</Btn><Btn kind="main" sound="build" off={g.money < one} on={() => setErr(act(G.mendAll))}>{l.length > 1 && g.money < all ? 'Repair the worst' : 'Repair'} <Coin v={Math.min(all, Math.max(one, Math.floor(g.money)))} /></Btn></div>;
}
