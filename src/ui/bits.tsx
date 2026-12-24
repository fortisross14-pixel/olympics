import { useEffect, useState, type ReactNode } from 'react';
import { country } from '../data/countries';
import { SPORTS, eventOf, goldLevel, type SportId } from '../data/sports';
import { ageOf, dayRating } from '../sim/athletes';
import type { Athlete, Game } from '../sim/types';
import { yearOf } from '../sim/world';
import { flagUrl } from '../three/flags';
import { askFace, faceNow, type FaceSpec } from '../three/portrait';
import { sfx } from '../audio';

const P: Record<string, ReactNode> = {
  build: <><path d="M3 21h18M5 21V10l7-5 7 5v11" /><path d="M9.5 21v-6h5v6" /></>,
  squad: <><circle cx="15" cy="4.6" r="2.1" /><path d="M7 9l4-2 3.4 2.4L18 11M12.6 8.6 10 14l4 2.6V22M10 14l-2 4H4" /></>,
  sports: <><circle cx="12" cy="15" r="6" /><path d="M8 2l3 6M16 2l-3 6M12 12.4v5M10.6 13.4 12 12.4" /></>,
  trials: <><circle cx="6" cy="8" r="2.6" /><circle cx="18" cy="8" r="2.6" /><circle cx="12" cy="6" r="3" /><path d="M2 19c0-4 2-6 4-6M22 19c0-4-2-6-4-6M6.5 20c0-5 2.4-8 5.5-8s5.5 3 5.5 8z" /></>,
  research: <><path d="M9 3h6M10 3v6L4.6 18.4A1.8 1.8 0 0 0 6.2 21h11.6a1.8 1.8 0 0 0 1.6-2.6L14 9V3M7.4 15h9.2" /></>, home: <path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9" />, minus: <path d="M5 12h14" />, plus: <path d="M5 12h14M12 5v14" />,
  money: <><ellipse cx="12" cy="6.5" rx="7.5" ry="3.2" /><path d="M4.5 6.5v5.4c0 1.8 3.4 3.2 7.5 3.2s7.5-1.4 7.5-3.2V6.5M4.5 12v5.3c0 1.8 3.4 3.2 7.5 3.2s7.5-1.4 7.5-3.2V12" /></>,
  records: <><path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3.6c0 3.3 1.3 5 3.6 5.4M17 5h3.4c0 3.3-1.3 5-3.6 5.4M12 14v4M8 21h8M9.5 18h5" /></>,
  play: <path d="M7 4.5v15l12-7.5z" fill="currentColor" />, pause: <path d="M7 5h3.6v14H7zM13.6 5h3.6v14h-3.6z" fill="currentColor" stroke="none" />,
  close: <path d="M5 5l14 14M19 5 5 19" />, back: <path d="M14.5 5 7.5 12l7 7" />, menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  sound: <><path d="M4 9.5v5h4l5 4v-13l-5 4z" /><path d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" /></>, mute: <><path d="M4 9.5v5h4l5 4v-13l-5 4z" /><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" /></>,
  bed: <path d="M3 6v13M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6M7 12.4h.01" />, hurt: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor" stroke="none" />, lock: <><rect x="5" y="11" width="14" height="9" rx="1" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  check: <path d="M4.5 12.5 10 18 20 6.5" />, turn: <><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 3v4.5h-4.5" /></>, star: <path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" fill="currentColor" stroke="none" />,
};
export const Icon = ({ n, s = 22 }: { n: string; s?: number }) => <svg className="icon" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
export const Coin = ({ v, plus }: { v: number; plus?: boolean }) => <span className="coin"><i aria-hidden="true" />{plus && Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : ''}{Math.abs(Math.round(v)).toLocaleString('en-GB')}</span>;
export const Flag = ({ c, w = 28 }: { c: string; w?: number }) => <img className="flag" src={flagUrl(c)} width={w} height={Math.round(w * 0.75)} alt={country(c).name} title={country(c).name} />;
export function Face({ f, s = 48, bg }: { f: FaceSpec; s?: number; bg?: string }) {
  const k = `${f.seed}|${Math.floor(f.age / 4)}|${Math.floor(f.year / 10)}|${f.sport}|${f.outfit}`; const [u, set] = useState<string | undefined>(() => faceNow(f));
  useEffect(() => { const n = faceNow(f); set(n); if (!n) return askFace(f, set); }, [k]); // eslint-disable-line
  return <span className="face" style={{ width: s, height: s, background: bg }}>{u && <img src={u} width={s} height={s} alt="" draggable={false} />}</span>;
}
export const faceOf = (g: Game, a: Pick<Athlete, 'seed' | 'sex' | 'born' | 'sport'>): FaceSpec => ({ seed: a.seed, sex: a.sex, nat: g.nat, age: ageOf(g, a), year: yearOf(g), sport: a.sport });
export const tint = (s: SportId) => `color-mix(in srgb, ${SPORTS[s].color} 34%, #f0efe6)`;
export const AFace = ({ g, a, s = 48 }: { g: Game; a: Athlete; s?: number }) => <Face f={faceOf(g, a)} s={s} bg={tint(a.sport)} />;

type BP = { children: ReactNode; on: () => void; kind?: 'main' | 'plain' | 'quiet'; off?: boolean; title?: string; cls?: string; sound?: keyof typeof sfx | null };
export const Btn = ({ children, on, kind = 'plain', off, title, cls = '', sound = 'click' }: BP) => <button type="button" className={`btn ${kind} ${cls}`} disabled={off} title={title} onClick={() => { if (sound) sfx[sound](); on(); }}>{children}</button>;
export function Seg<T extends string | number>({ v, set, opts, label }: { v: T; set: (v: T) => void; opts: Array<{ v: T; l: ReactNode; h?: ReactNode; off?: boolean }>; label: string }) {
  return <div className="seg" role="radiogroup" aria-label={label}>{opts.map((o) => <button type="button" key={String(o.v)} role="radio" aria-checked={o.v === v} disabled={o.off} className={o.v === v ? 'on' : ''} onClick={() => { sfx.click(); set(o.v); }}><b>{o.l}</b>{o.h && <small>{o.h}</small>}</button>)}</div>;
}
export const Meter = ({ l, v, tone, hint, txt, to }: { l: string; v: number; /** where it is heading */ to?: number; tone?: 'good' | 'warn' | 'bad'; hint?: string; txt?: string }) => <div className="meter" title={hint}><span>{l}</span><i className={tone}><b style={{ width: `${Math.max(2, Math.min(100, v))}%` }} />{to !== undefined && <u style={{ left: `${Math.max(1, Math.min(99, to))}%` }} />}</i><em>{txt ?? Math.round(v)}</em></div>;
export const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={`${n} of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'on' : ''}><Icon n="star" s={13} /></i>)}</span>;
export const Medals = ({ m }: { m: [number, number, number] }) => <span className="medals">{m.map((x, i) => (x ? <span key={i} className={`m${i + 1}`} title={['gold', 'silver', 'bronze'][i]}>{x}</span> : null))}</span>;
export const Place = ({ n }: { n: number }) => <span className={`place ${n <= 3 ? `m${n}` : ''}`}>{n}</span>;

/** How near this athlete is to the podium at the next Games, in words. */
export function outlook(g: Game, a: Athlete): { t: string; c: 'gold' | 'good' | 'mid' | 'low'; d: number } {
  const d = dayRating(g, a, g.next) - goldLevel(g.next);
  return d > 0.5 ? { t: 'Could win gold', c: 'gold', d } : d > -4 ? { t: 'Medal contender', c: 'good', d } : d > -8 ? { t: 'Outside chance', c: 'mid', d } : d > -14 ? { t: 'Long shot', c: 'low', d } : { t: 'Not ready', c: 'low', d };
}
/** One bar that answers "how far from gold, and how far can they go?" */
export function GoldBar({ g, a, big }: { g: Game; a: Athlete; big?: boolean }) {
  const G = goldLevel(g.next), lo = G - 32, hi = G + 9, x = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100)), now = dayRating(g, a, g.next), cap = Math.max(a.skill, a.pot + a.fog), o = outlook(g, a), w = Math.abs(a.fog);
  const lift = now - a.skill;
  return <div className={`goldbar ${big ? 'big' : ''}`} title={`${o.t}. The pale part is how far the scouts think they can go; the gold post is what usually wins.`}><i className="cap" style={{ width: `${x(cap + w * 0.4 + lift)}%` }} /><i className={`now ${o.c}`} style={{ width: `${x(now)}%` }} /><i className="post" style={{ left: `${x(G)}%` }} /></div>;
}
export const tired = (a: Athlete) => (a.fat > 62 ? 'Exhausted' : a.fat > 45 ? 'Tired' : null);
export const evName = (id: string) => eventOf(id).name;
