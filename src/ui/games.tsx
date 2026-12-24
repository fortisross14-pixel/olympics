import { useEffect, useRef, useState } from 'react';
import { country } from '../data/countries';
import { hostOf } from '../data/methods';
import { SPORTS, eventLabel, eventOf } from '../data/sports';
import { bestMark, liftOptions, nextOpponent, nextTitle, runAll, short, stepContest, type Contest, type RoundView } from '../sim/contest';
import * as G from '../sim/game';
import type { Game, Podium } from '../sim/types';
import { act, bump, saveSoon } from '../store';
import { Arena } from '../three/arena';
import { sfx } from '../audio';
import { Btn, Face, Flag, Icon, Medals, Place, tint } from './bits';
import { Table } from './panels';

type Phase = 'parade' | 'plan' | 'call' | 'show' | 'result' | 'medals';
/** Sports where the tactic is a guess about the opponent start with nothing chosen. */
const guess = (k: Contest) => SPORTS[k.ev.sport].tactics[0].hint.startsWith('Beats');
const preset = (k: Contest): Record<number, string> => (guess(k) ? {} : Object.fromEntries(k.mine.map((i) => [i, k.ev.kind === 'lift' ? 'safe' : 'even'])));
/** The two weeks everything has been for. */
export function GamesView({ g }: { g: Game }) {
  const st = g.games!, cv = useRef<HTMLCanvasElement>(null), ar = useRef<Arena | null>(null), c = useRef<Contest | null>(null), pod = useRef<Podium[]>([]);
  const [ph, setPh] = useState<Phase>(st.phase === 'open' ? 'parade' : 'plan'), [call, setCall] = useState<Record<number, string>>({}), [last, setLast] = useState<RoundView | null>(null), [fast, setFast] = useState(false), [table, setTable] = useState(false), snap = useRef<Array<{ i: number; place: number; mark: string }>>([]);
  const h = hostOf(st.y), mineIds = st.entries.map((e) => e.ev), left = st.order.slice(st.i).filter((e) => mineIds.includes(e)), next = left[0];
  useEffect(() => {
    const a = new Arena(cv.current!, g.nat); ar.current = a; let raf = 0, t0 = performance.now(); if (import.meta.env.DEV) (window as unknown as { arena: Arena }).arena = a;
    const ids = [...new Set(st.entries.flatMap((e) => e.ids))], team = g.athletes.filter((x) => ids.includes(x.id)); a.parade((team.length ? team : g.athletes).map((x) => ({ seed: x.seed, sex: x.sex, born: x.born, sport: x.sport })) as never, st.y);
    const loop = (t: number) => { a.frame(Math.min(0.05, (t - t0) / 1000)); t0 = t; raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); if (st.phase === 'open') { sfx.fanfare(); sfx.crowd(true); }
    return () => { cancelAnimationFrame(raf); a.dispose(); };
  }, []); // eslint-disable-line
  useEffect(() => { if (ar.current) ar.current.speed = fast ? 3 : 1; }, [fast]);
  useEffect(() => { const t = setTimeout(() => (document.querySelector('.games .btn.main') as HTMLElement | null)?.focus({ preventScroll: true }), 80); return () => clearTimeout(t); }, [ph, last]);

  const open = () => { const id = G.skipToMine(g); if (!id) return finish(); const k = G.startEvent(g, id); c.current = k; pod.current = []; snap.current = []; setLast(null); setCall(preset(k)); ar.current!.open(k, st.y); setPh('call'); bump(); };
  const settle = (k: Contest) => { pod.current = G.finishEvent(g, k); st.i++; saveSoon(); bump(); };
  const quick = () => { const id = G.skipToMine(g); if (!id) return finish(); const k = runAll(g, G.startEvent(g, id)); settle(k); };
  const rest = () => { for (let id = G.skipToMine(g); id; id = G.skipToMine(g)) { G.finishEvent(g, runAll(g, G.startEvent(g, id))); st.i++; } finish(); };
  const finish = () => { G.skipToMine(g); act((x) => G.closeGames(x)); };
  const hold = (k: Contest) => { snap.current = k.order.map((i) => ({ i, place: k.list[i].place, mark: k.ev.kind === 'duel' ? '' : bestMark(k, i) })); };
  const go = () => {
    const k = c.current!, v = stepContest(g, k, call); setPh('show'); if (k.ev.kind === 'race') { setTimeout(() => sfx.gun(), 650); } else if (k.ev.kind === 'duel') sfx.whistle();
    ar.current!.show(k, v, () => { const good = v.bouts ? v.bouts.some((b) => k.list[b.w].me) : v.perf.some((p) => k.list[p.i].me && p.good); sfx.crowd(k.done && k.mine.some((i) => k.list[i].place <= 3)); if (!good) sfx.bad(); hold(k); setLast(v); setCall((x) => (guess(k) ? {} : x)); if (k.done) { settle(k); setPh('result'); } else { ar.current!.rest(k); setPh('call'); } });
  };
  const toEnd = () => { const k = c.current!; while (!k.done) { const v = stepContest(g, k, call); setLast(v); } hold(k); settle(k); setPh('result'); };
  const after = () => { const k = c.current!; if (ph === 'result' && k.order.slice(0, 3).some((i) => k.list[i].me)) { ar.current!.medals(k, st.y); sfx.fanfare(); sfx.crowd(true); setPh('medals'); } else setPh('plan'); };
  const k = c.current, me = st.res.table[g.nat] ?? [0, 0, 0];
  // a knocked-out athlete has nothing left to decide
  const alive = k && !k.done ? k.mine.filter((i) => k.ev.kind !== 'duel' || k.tree.includes(i)) : [];
  useEffect(() => { if (ph === 'call' && k && !k.done && !alive.length) { const t = setTimeout(toEnd, 900); return () => clearTimeout(t); } }, [ph, last]); // eslint-disable-line

  return <div className="games"><canvas ref={cv} />
    <div className="gtop"><Flag c={h.nat} w={36} /><b>{h.city} {st.y}</b><span className="grow" /><button type="button" className="gm" onClick={() => setTable(!table)} aria-expanded={table}><Flag c={g.nat} w={28} />{me.some(Boolean) ? <Medals m={me} /> : 'No medals yet'}</button></div>
    {table && <div className="gtable"><Table t={st.res.table} nat={g.nat} n={8} /></div>}
    {ph === 'parade' && <div className="gcard low"><h2>{country(g.nat).name} enters the stadium</h2><p>{st.entries.length ? `${new Set(st.entries.flatMap((e) => e.ids)).size} athletes in ${st.entries.length} event${st.entries.length > 1 ? 's' : ''}. Target: ${g.goal?.text.toLowerCase()}.` : 'Only a flag this time.'}</p><Btn kind="main" on={() => { st.phase = 'run'; G.skipToMine(g); setPh('plan'); bump(); }}>Let the Games begin</Btn></div>}
    {ph === 'plan' && <div className="gplan"><h2>{next ? 'Our programme' : 'The last day'}</h2><ul>{st.order.filter((e) => mineIds.includes(e)).map((id) => { const p = st.res.ev[id], ids = st.entries.find((e) => e.ev === id)!.ids, who = g.athletes.filter((a) => ids.includes(a.id)), best = p ? Math.min(...who.map((a) => a.log.filter((l) => l.y === st.y && l.ev === id && l.what.includes('Games')).at(-1)?.place ?? 9)) : 0; return <li key={id} className={`${id === next ? 'next' : ''} ${p ? 'done' : ''}`}><i style={{ background: SPORTS[eventOf(id).sport].color }} /><span className="who"><b>{eventLabel(eventOf(id), st.y)}</b><small>{who.map((a) => a.name).join(', ')}</small></span>{p && <Place n={best} />}</li>; })}</ul>
      <footer>{next ? <><Btn kind="main" cls="wide" on={open}>Go to: {eventLabel(eventOf(next), st.y)}</Btn><Btn on={quick}>Leave it to the coach</Btn><Btn on={rest}>Skip to the end</Btn></> : <Btn kind="main" cls="wide" on={finish}>Closing ceremony</Btn>}</footer></div>}
    {k && ph !== 'plan' && ph !== 'parade' && ph !== 'medals' && <div className="gboard"><h2>{eventLabel(k.ev, st.y)}</h2><p>{ph === 'result' ? 'Final result' : ph === 'show' ? k.views.at(-1)?.title : nextTitle(k)}</p><Board k={k} rows={snap.current} hide={ph === 'show'} y={st.y} /></div>}
    {k && ph === 'show' && <div className="gskip"><Btn on={() => setFast(!fast)}>{fast ? 'Normal speed' : 'Faster'}</Btn><Btn on={() => ar.current!.skip()}>Skip</Btn></div>}
    {k && ph === 'call' && alive.length > 0 && <div className="gcall">{last?.note && <p className="gnote">{last.note}</p>}{alive.map((i) => <Call key={i} g={g} k={k} i={i} v={call[i]} set={(t) => setCall((x) => ({ ...x, [i]: t }))} last={last} />)}<footer><Btn on={toEnd}>Finish quickly</Btn><Btn kind="main" cls="big" on={go} off={alive.some((i) => !call[i])}>{alive.some((i) => !call[i]) ? 'Choose the tactics' : k.ev.kind === 'race' ? 'On your marks' : k.ev.kind === 'lift' ? 'Lift' : k.ev.kind === 'duel' ? 'Play the match' : 'Go'}</Btn></footer></div>}
    {k && ph === 'result' && <div className="gcard low">{k.mine.map((i) => { const e = k.list[i]; return <p key={i} className="res"><Place n={e.place} /><b>{e.name}</b> {e.place === 1 ? 'is Olympic champion' : e.place <= 3 ? `wins ${e.place === 2 ? 'silver' : 'bronze'}` : e.place === 4 ? 'misses the podium by one place' : `finishes ${['', '', '', '', '', 'fifth', 'sixth', 'seventh', 'eighth'][e.place]}`}{k.ev.kind !== 'duel' ? `, ${bestMark(k, i)}` : ''}</p>; })}{k.rec && <p className="gnote">{k.rec}</p>}{last?.note && <p>{last.note}</p>}<Btn kind="main" on={after}>{k.mine.some((i) => k.list[i].place <= 3) ? 'Medal ceremony' : 'Continue'}</Btn></div>}
    {k && ph === 'medals' && <div className="gcard low"><h2>{eventLabel(k.ev, st.y)}</h2><ol className="pod">{pod.current.map((p, i) => <li key={i} className={p.me ? 'me' : ''}><Place n={i + 1} /><Flag c={p.c} w={26} /><b>{p.n}</b> {p.m}</li>)}</ol><Btn kind="main" on={after}>Continue</Btn></div>}
  </div>;
}
function Board({ k, rows, hide, y }: { k: Contest; rows: Array<{ i: number; place: number; mark: string }>; hide: boolean; y: number }) {
  void y; const by = new Map(rows.map((r) => [r.i, r])), l = k.ev.kind === 'duel' ? null : k.list.map((_, i) => i).sort((a, b) => (by.get(a)?.place ?? 9) - (by.get(b)?.place ?? 9));
  if (l) return <ol className="field">{l.map((i) => { const e = k.list[i], r = by.get(i); return <li key={i} className={e.me ? 'me' : ''}><span className="pl">{r?.place ?? ''}</span><Flag c={e.nat} w={24} /><b>{e.mate || k.ev.sport === 'football' ? e.name : short(e.name)}</b><em>{r?.mark ?? ''}</em></li>; })}</ol>;
  // knockout: the draw, then results as they come in
  const vs = k.views.slice(0, hide ? -1 : undefined);
  const line = (i: number, won?: boolean, lost?: boolean) => <span className={`${k.list[i].me ? 'me' : ''} ${won ? 'won' : ''} ${lost ? 'lost' : ''}`}><Flag c={k.list[i].nat} w={22} />{k.ev.sport === 'football' ? (k.list[i].me ? country(k.list[i].nat).name : k.list[i].name) : short(k.list[i].name)}</span>;
  const cur = !hide && !k.done ? k.tree : null;
  return <div className="draw">{cur && <ul>{Array.from({ length: Math.ceil(cur.length / 2) }, (_, n) => <li key={n}>{line(cur[n * 2])}{cur[n * 2 + 1] !== undefined && line(cur[n * 2 + 1])}</li>)}</ul>}{[...vs].reverse().map((v, n) => <div key={n}><h3>{v.title}</h3><ul>{v.bouts?.map((b, q) => <li key={q}>{b.stage === 3 && <small>For bronze</small>}{line(b.a, b.w === b.a, b.w !== b.a)}{line(b.b, b.w === b.b, b.w !== b.b)}<em>{b.score}</em></li>)}</ul></div>)}</div>;
}
function Call({ g, k, i, v, set, last }: { g: Game; k: Contest; i: number; v?: string; set: (t: string) => void; last: RoundView | null }) {
  const e = k.list[i], a = g.athletes.find((x) => x.id === e.ath), s = SPORTS[k.ev.sport], opp = k.ev.kind === 'duel' ? nextOpponent(k, i) : null, lifts = k.ev.kind === 'lift' ? liftOptions(k, i) : null, p = last?.perf.find((x) => x.i === i);
  const odds = (o: number) => (o > 0.85 ? 'Almost certain' : o > 0.6 ? 'Likely' : o > 0.38 ? 'Coin toss' : o > 0.18 ? 'Long shot' : 'Barely possible');
  return <section className="call"><Face f={{ seed: e.seed, sex: e.sex, nat: e.nat, age: k.year - e.born, year: k.year, sport: k.ev.sport }} s={76} bg={tint(k.ev.sport)} /><div><p><b>{e.name}</b>{opp && <> against <Flag c={opp.o.nat} w={20} /> <b>{k.ev.sport === 'football' ? opp.o.name : opp.o.name}</b></>}{p && <span className="was"> Last: {p.txt}</span>}{!opp && !p && a?.pb && <span className="was"> Personal best {a.pb.mark}</span>}</p>
    {opp?.tell ? <p className="gtell"><Icon n="check" s={15} /> {opp.tell}</p> : opp && s.tactics[0].hint.startsWith('Beats') ? <p className="gtell dim">{k.ev.sport === 'fencing' ? 'The rival book has nothing on this one.' : 'More sparring would tell you what to expect.'}</p> : null}
    <div className="tacs" role="radiogroup" aria-label={`Tactics for ${e.name}`}>{s.tactics.map((t) => { const l = lifts?.find((x) => x.id === t.id); return <button type="button" key={t.id} role="radio" aria-checked={v === t.id} className={v === t.id ? 'on' : ''} onClick={() => { sfx.click(); set(t.id); }}><b>{l ? l.kg : t.label}</b><small>{l ? odds(l.odds) : t.hint}</small></button>; })}</div></div></section>;
}
