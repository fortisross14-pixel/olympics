import { useEffect, useState, type ReactNode } from 'react';
import { country } from '../data/countries';
import { CRAFT, CRAFT_COLOR, CRAFT_DOES, fitWord, type Craft } from '../data/coaching';
import { SPORTS, eventOf, goldLevel, type SportId } from '../data/sports';
import { ageOf, dayRating } from '../sim/athletes';
import type { Athlete, Game } from '../sim/types';
import { yearOf } from '../sim/world';
import { flagUrl } from '../three/flags';
import { askFace, faceNow, type FaceSpec } from '../three/portrait';
import { sfx } from '../audio';

const P: Record<string, ReactNode> = {
  'b-hq': <><path d="M3 21h18M5 21V10h14v11M4 10l8-6 8 6" /><path d="M9 21v-7M15 21v-7M12 4V1.5" /></>,
  'b-run': <><circle cx="15" cy="4.4" r="2.2" fill="currentColor" stroke="none" /><path d="M7 9l4-2 3.4 2.4L18 11M12.6 8.6 10 14l4 2.6V22M10 14l-2 4H4" strokeWidth="2.6" /></>,
  'b-lift': <><path d="M7 12h10" strokeWidth="2.6" /><path d="M6.5 6v12M17.5 6v12" strokeWidth="3.4" /><path d="M3 9v6M21 9v6" strokeWidth="2.8" /></>,
  'b-swim': <><circle cx="17.5" cy="7.5" r="2.3" fill="currentColor" stroke="none" /><path d="M4 11.5 10 7l4.5 5" strokeWidth="2.6" /><path d="M2.5 16c2 0 2 1.5 4.2 1.5S9 16 11 16s2.200 1.500 4.200 1.500S17.500 16 21.500 16M2.500 20.500c2 0 2 1 4.200 1s2.300-1 4.300-1 2.200 1 4.200 1 2.300-1 6.300-1" /></>,
  'b-swords': <><path d="M4 4l12.500 12.500M20 4 7.500 16.500" strokeWidth="2.4" /><path d="M13.500 19l5.500-5.500M10.500 19 5 13.500M17.500 17.500 20.500 20.500M6.500 17.500 3.500 20.500" strokeWidth="2.4" /></>,
  'b-racket': <><ellipse cx="14.500" cy="8.500" rx="5" ry="6" transform="rotate(40 14.500 8.500)" /><path d="M10.500 13.300 4 20.500" strokeWidth="3" /><path d="M11.500 5.500l6.500 5.500M14.500 3.800l4 3.400M10.200 8.600l5 4.400M18 5l-7 7.500" strokeWidth="1.200" /><circle cx="19" cy="18.500" r="1.900" fill="currentColor" stroke="none" /></>,
  'b-target': <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.800" fill="currentColor" stroke="none" /></>,
  'b-oars': <><path d="M4 4l13 13M20 4 7 17" strokeWidth="2.200" /><path d="M17 17l3.500 3.500M7 17l-3.500 3.500" strokeWidth="5" /></>,
  'b-bike': <><circle cx="5.800" cy="16" r="4" /><circle cx="18.200" cy="16" r="4" /><path d="M5.800 16 9.500 9h6l2.700 7M9.500 9l3 7H5.800M12.500 16l3-7M14.500 6h2.500M8 6.500h3" /></>,
  'b-rings': <><path d="M7.500 2v8M16.500 2v8" /><circle cx="7.500" cy="14.500" r="4.200" strokeWidth="2.600" /><circle cx="16.500" cy="14.500" r="4.200" strokeWidth="2.600" /></>,
  'b-horse': <path d="M6 21h11c0-5-3-6-3-9l3.500 1.500 2-2.500-4-6L13 3v2.500C8 6 6 11 6 21zM14.500 8.500h.01" />,
  'b-ball': <><circle cx="12" cy="12" r="9" /><path d="M12 7.500l4.300 3.100-1.600 5H9.300l-1.600-5zM12 7.500V3M16.300 10.600l4.200-1.400M14.700 15.600l2.600 3.600M9.300 15.600l-2.600 3.600M7.700 10.600 3.500 9.200" /></>,
  'b-climb': <path d="M2.500 20 9 8l3.500 5L15.500 7l6 13z" />,
  'b-food': <><path d="M7 3v18M4.500 3v5a2.500 2.500 0 0 0 5 0V3" /><path d="M17 21V3c-3 1.500-3.500 6-3.500 10H17" /></>,
  'b-atom': <><circle cx="12" cy="12" r="1.900" fill="currentColor" stroke="none" /><ellipse cx="12" cy="12" rx="9.500" ry="3.800" /><ellipse cx="12" cy="12" rx="9.500" ry="3.800" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="9.500" ry="3.800" transform="rotate(120 12 12)" /></>,
  'b-scout': <><circle cx="6.500" cy="16" r="4" /><circle cx="17.500" cy="16" r="4" /><path d="M10.500 15.500h3M3.500 13.500 6 5h3.500v8M20.500 13.500 18 5h-3.500v8" /></>,
  'b-press': <><path d="M4 9.500v5h3.500L17 19V5L7.500 9.500zM20 9.500a4 4 0 0 1 0 5M8 15l1.500 5.500" /></>,
  wrench: <path d="M14.500 6.500a4.500 4.500 0 0 1 6-4l-3 3 1.500 2.500 2.500 0a4.500 4.500 0 0 1-6 4L8 20.500a2.300 2.300 0 0 1-3.300-3.300l8-8a4.500 4.500 0 0 1 1.800-2.700z" />,
  'b-crane': <path d="M6 21V4h14M6 8l5-4M17 4v6M15 10h4v3h-4zM3.500 21h5" />,
  'w-all': <path d="M12 3v18M3 12h18M5.600 5.600l12.800 12.800M18.400 5.600 5.600 18.400" strokeWidth="2.400" />,
  'w-fit': <path d="M12 20.500S3.500 15.500 3.500 9.300A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 8.500 2.300c0 6.200-8.500 11.200-8.500 11.200zM4 12.500h4.500l1.800-3 2.700 5 1.600-2H20" />,
  'e-tired': <path d="M4 7h7l-7 8h7M14 4h6l-6 6.500h6M14.500 15h4.500l-4.500 5H19" strokeWidth="2.400" />,
  'e-sad': <><circle cx="12" cy="12" r="9" /><path d="M8 16.500c1-1.800 2.400-2.500 4-2.500s3 .7 4 2.500M9 9.500h.01M15 9.500h.01" strokeWidth="2.400" /></>,
  'e-bored': <><path d="M20 12a8 8 0 1 1-2.600-5.900M20 3v4.500h-4.500" strokeWidth="2.600" /></>,
  'e-ready': <path d="M13 2.500 5 14h6l-1 7.500L19 10h-6.500z" fill="currentColor" stroke="none" />,
  build: <><path d="M3 21h18M5 21V10l7-5 7 5v11" /><path d="M9.5 21v-6h5v6" /></>,
  squad: <><circle cx="15" cy="4.6" r="2.1" /><path d="M7 9l4-2 3.4 2.4L18 11M12.6 8.6 10 14l4 2.6V22M10 14l-2 4H4" /></>,
  sports: <><circle cx="12" cy="15" r="6" /><path d="M8 2l3 6M16 2l-3 6M12 12.4v5M10.6 13.4 12 12.4" /></>,
  trials: <><circle cx="6" cy="8" r="2.6" /><circle cx="18" cy="8" r="2.6" /><circle cx="12" cy="6" r="3" /><path d="M2 19c0-4 2-6 4-6M22 19c0-4-2-6-4-6M6.5 20c0-5 2.4-8 5.5-8s5.5 3 5.5 8z" /></>,
  research: <><path d="M9 3h6M10 3v6L4.6 18.4A1.8 1.8 0 0 0 6.2 21h11.6a1.8 1.8 0 0 0 1.6-2.6L14 9V3M7.4 15h9.2" /></>, home: <path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9" />, minus: <path d="M5 12h14" />, plus: <path d="M5 12h14M12 5v14" />,
  money: <><ellipse cx="12" cy="6.5" rx="7.5" ry="3.2" /><path d="M4.5 6.5v5.4c0 1.8 3.4 3.2 7.5 3.2s7.5-1.4 7.5-3.2V6.5M4.5 12v5.3c0 1.8 3.4 3.2 7.5 3.2s7.5-1.4 7.5-3.2V12" /></>,
  to: <path d="M4 12h15M13 6l6 6-6 6" />, office: <><path d="M4 20V6l8-3 8 3v14" /><path d="M8 9h8M8 13h8M8 17h5" /></>, season: <><rect x="4" y="5" width="16" height="15" rx="1" /><path d="M4 10h16M8.5 3v4M15.5 3v4M8 14h3M13.5 14h2.5" /></>, coaches: <><circle cx="9" cy="14" r="5" /><path d="M13 11l8-4v4l-8 1M9 9V5h4" /></>, next: <path d="M5 5l8 7-8 7zM15 5v14" />, up: <path d="M6 14l6-6 6 6" />, down: <path d="M6 10l6 6 6-6" />,
  world: <><path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3.6c0 3.3 1.3 5 3.6 5.4M17 5h3.4c0 3.3-1.3 5-3.6 5.4M12 14v4M8 21h8M9.5 18h5" /></>,
  play: <path d="M7 4.5v15l12-7.5z" fill="currentColor" />, pause: <path d="M7 5h3.6v14H7zM13.6 5h3.6v14h-3.6z" fill="currentColor" stroke="none" />,
  install: <path d="M12 3v12M7 10.5l5 5 5-5M4 20h16" />, close: <path d="M5 5l14 14M19 5 5 19" />, back: <path d="M14.5 5 7.5 12l7 7" />, menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  sound: <><path d="M4 9.5v5h4l5 4v-13l-5 4z" /><path d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" /></>, mute: <><path d="M4 9.5v5h4l5 4v-13l-5 4z" /><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" /></>,
 path: <path d="M5 21c0-6 7-5 7-9s-5-4-3-9" strokeDasharray="2 3.4" strokeWidth="4.5" />, road: <><path d="M7 21 10 3M17 21 14 3" /><path d="M12 19v-3M12 12.5V10M12 6.5V5" /></>, tree: <><path d="M12 21v-7" /><circle cx="12" cy="9" r="5.6" /></>, hedge: <path d="M3 18v-5a3 3 0 0 1 5-2.4 4.6 4.6 0 0 1 8 0A3 3 0 0 1 21 13v5zM3 18h18" />, flower: <><circle cx="12" cy="8" r="2" /><path d="M12 6a2.6 2.6 0 1 1 1.8 1.2A2.6 2.6 0 1 1 13 9.8a2.6 2.6 0 1 1-2 0 2.6 2.6 0 1 1-.8-2.6A2.6 2.6 0 1 1 12 6M12 13v8M12 18c2-3 4-3 6-3" /></>, bench: <path d="M4 8h16M4 11.5h16M3 15h18M6 15v5M18 15v5" />, lamp: <path d="M12 21V9M8 21h8M9 9h6l-1.5-5h-3z" />, flag: <path d="M6 21V4c4-2 7 2 12 0v9c-5 2-8-2-12 0" />, wipe: <path d="M9 20h11M4.5 14.5 13 6l6 6-7.5 8H9z" />,
  clock: <><circle cx="12" cy="12" r="8.4" /><path d="M12 7v5l3.4 2" /></>, note: <path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3" />,
  bed: <path d="M3 6v13M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6M7 12.4h.01" />, hurt: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor" stroke="none" />, lock: <><rect x="5" y="11" width="14" height="9" rx="1" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  'b-disc': <><ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(-24 12 12)" /><ellipse cx="12" cy="12" rx="3.4" ry="1.8" transform="rotate(-24 12 12)" fill="currentColor" /></>, 'b-jump': <><path d="M3 19c3-11 12-13 17-6" strokeDasharray="3 3.4" /><path d="M20.5 7.5V13H15M3 21h18" /></>, 'b-gloves': <path d="M7 20v-4c-2-1-3-3-3-6 0-4 3-6 7-6s8 2 8 6c0 3-1 5-3 6v4zM7 17h9M12 10h7" />, 'b-mat': <><rect x="3" y="5" width="18" height="14" rx="1" /><circle cx="12" cy="12" r="4" /></>, 'b-stand': <path d="M3 20h18M3 20v-4h5v-4h5V8h5v12M6 5h13" />, 'b-school': <><path d="M2 9.5 12 5l10 4.5L12 14z" /><path d="M6.5 12v4.5c3 2.4 8 2.4 11 0V12M21 10v5.5" /></>, map: <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20" />,
  star0: <path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" fill="none" />, unlock: <><rect x="5" y="11" width="14" height="9.5" rx="1.5" /><path d="M8 11V7.5a4 4 0 0 1 7.8-1.2" /></>,
  medal: <><path d="M8 2.5 12 10l4-7.5M5 2.5l4.4 8M19 2.5l-4.4 8" /><circle cx="12" cy="15.5" r="6" /><path d="m12 12.8.9 1.8 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" /></>,
  check: <path d="M4.5 12.5 10 18 20 6.5" />, turn: <><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 3v4.5h-4.5" /></>, star: <path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" fill="currentColor" stroke="none" />,
};
export const Icon = ({ n, s = 22 }: { n: string; s?: number }) => <svg className="icon" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
export const Coin = ({ v, plus }: { v: number; plus?: boolean }) => <span className="coin"><i aria-hidden="true" />{plus && Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : ''}{Math.abs(Math.round(v)).toLocaleString('en-GB')}</span>;
export const Flag = ({ c, w = 28 }: { c: string; w?: number }) => <img className="flag" src={flagUrl(c)} width={w} height={Math.round(w * 0.75)} alt={country(c).name} title={country(c).name} />;
export function Face({ f, s = 48, bg }: { f: FaceSpec; s?: number; bg?: string }) {
  const k = `${f.seed}|${Math.floor(f.age / 4)}|${Math.floor(f.year / 10)}|${f.ev ?? f.sport}|${f.outfit}`; const [u, set] = useState<string | undefined>(() => faceNow(f));
  useEffect(() => { const n = faceNow(f); set(n); if (!n) return askFace(f, set); }, [k]); // eslint-disable-line
  return <span className="face" style={{ width: s, height: s, background: bg }}>{u && <img src={u} width={s} height={s} alt="" draggable={false} />}</span>;
}
export const faceOf = (g: Game, a: Pick<Athlete, 'seed' | 'sex' | 'born' | 'sport' | 'ev'>): FaceSpec => ({ seed: a.seed, sex: a.sex, nat: g.nat, age: ageOf(g, a), year: yearOf(g), sport: a.sport, ev: a.ev });
export const tint = (s: SportId) => `color-mix(in srgb, ${SPORTS[s].color} 34%, #f0efe6)`;
export const AFace = ({ g, a, s = 48 }: { g: Game; a: Athlete; s?: number }) => <Face f={faceOf(g, a)} s={s} bg={tint(a.sport)} />;

type BP = { children: ReactNode; on: () => void; kind?: 'main' | 'plain' | 'quiet'; off?: boolean; title?: string; cls?: string; sound?: keyof typeof sfx | null };
export const Btn = ({ children, on, kind = 'plain', off, title, cls = '', sound = 'click' }: BP) => <button type="button" className={`btn ${kind} ${cls}`} disabled={off} title={title} onClick={() => { if (sound) sfx[sound](); on(); }}>{children}</button>;
export function Seg<T extends string | number>({ v, set, opts, label }: { v: T; set: (v: T) => void; opts: Array<{ v: T; l: ReactNode; h?: ReactNode; off?: boolean }>; label: string }) {
  return <div className="seg" role="radiogroup" aria-label={label}>{opts.map((o) => <button type="button" key={String(o.v)} role="radio" aria-checked={o.v === v} disabled={o.off} className={o.v === v ? 'on' : ''} onClick={() => { sfx.click(); set(o.v); }}><b>{o.l}</b>{o.h && <small>{o.h}</small>}</button>)}</div>;
}
export const Meter = ({ l, v, tone, hint, txt, to }: { l: string; v: number; /** where it is heading */ to?: number; tone?: 'good' | 'warn' | 'bad'; hint?: string; txt?: string }) => <div className="meter" title={hint}><span>{l}</span><i className={tone}><b style={{ width: `${Math.max(2, Math.min(100, v))}%` }} />{to !== undefined && <u style={{ left: `${Math.max(1, Math.min(99, to))}%` }} />}</i><em>{txt ?? Math.round(v)}</em></div>;
export const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={`${n} of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'on' : ''}><Icon n="star" s={13} /></i>)}</span>;
/** How good somebody could become: sure stars in gold, possible ones pale. */
export const StarRange = ({ r, s = 20 }: { r: [number, number]; s?: number }) => { const row = [1, 2, 3, 4, 5].map((i) => <Icon key={i} n="star" s={s} />), t = r[0] === r[1] ? `${r[0]} stars` : `${r[0]} to ${r[1]} stars`; return <span className="srange" role="img" aria-label={t} title={t} style={{ width: s * 5 }}><i>{row}</i><i className="srmay" style={{ width: r[1] * s }}>{row}</i><i className="srsure" style={{ width: r[0] * s }}>{row}</i></span>; };
/** A coach's strengths, best first when space is short. Strengths we have not seen show a question mark. */
export function Crafts({ sk, top, seen }: { sk: Craft; top?: number; seen?: number[] }) {
  const l = CRAFT.map((n, i) => ({ n, i, v: sk[i] })), show = top ? l.sort((a, b) => b.v - a.v).slice(0, top) : l;
  return <ul className={`crafts ${top ? 'few' : ''}`}>{show.map((x) => <li key={x.n} title={`${x.n}: ${CRAFT_DOES[x.i]}`}><span>{x.n}</span>{seen && !seen.includes(x.i) ? <em className="unk" title="Not seen yet">?</em> : <i role="img" aria-label={`${x.v} of 5`}>{[1, 2, 3, 4, 5].map((k) => <b key={k} style={k <= x.v ? { background: CRAFT_COLOR[x.i] } : undefined} />)}</i>}</li>)}</ul>;
}
export const Fit = ({ v }: { v: number }) => <span className={`fit ${v >= 3.4 ? 'good' : v >= 2.3 ? 'mid' : 'bad'}`} title={fitWord(v)}><Icon n="star" s={13} />{v.toFixed(1)}</span>;
/** A small line over time, with an optional target line. */
export function Line({ pts, h = 90, mark, fill, label }: { pts: Array<[number, number]>; h?: number; mark?: number; fill?: string; label: string }) {
  if (pts.length < 2) return null; const W = 380, xs = pts.map((p) => p[0]), ys = [...pts.map((p) => p[1]), ...(mark !== undefined ? [mark] : [])], x0 = xs[0], x1 = xs[xs.length - 1], lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo || 1) * 0.12, X = (x: number) => ((x - x0) / (x1 - x0 || 1)) * W, Y = (y: number) => h - ((y - lo + pad) / (hi - lo + pad * 2 || 1)) * h, d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
  return <svg className="line" viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="none" role="img" aria-label={label}><path d={`${d}L${W} ${h}L0 ${h}Z`} fill={fill ?? '#2c6fb0'} opacity=".16" /><path d={d} fill="none" stroke={fill ?? '#2c6fb0'} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />{mark !== undefined && <path d={`M0 ${Y(mark)}H${W}`} stroke="#c88d12" strokeWidth="2" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />}</svg>;
}
export const Switch = ({ on, set, t, s }: { on: boolean; set: () => void; t: ReactNode; s?: ReactNode }) => <button type="button" role="switch" aria-checked={on} className={`switch ${on ? 'on' : ''}`} onClick={() => { sfx.click(); set(); }}><i /><span><b>{t}</b>{s && <small>{s}</small>}</span></button>;
export const Medals = ({ m }: { m: [number, number, number] }) => <span className="medals">{m.map((x, i) => (x ? <span key={i} className={`m${i + 1}`} title={['gold', 'silver', 'bronze'][i]}>{x}</span> : null))}</span>;
export const Place = ({ n }: { n: number }) => <span className={`place ${n <= 3 ? `m${n}` : ''}`}>{n}</span>;

/** How near this athlete is to the podium at the next Games, in words. */
export function outlook(g: Game, a: Athlete): { t: string; c: 'gold' | 'good' | 'mid' | 'low'; d: number } {
  const d = dayRating(g, a, g.next) - goldLevel(g.next);
  return d > 4 ? { t: 'Favourite', c: 'gold', d } : d > 0 ? { t: 'Medal contender', c: 'gold', d } : d > -4 ? { t: 'Outside medal chance', c: 'good', d } : d > -9 ? { t: 'Long shot', c: 'mid', d } : { t: 'Not ready', c: 'low', d };
}
/** One bar that answers "how far from gold, and how far can they go?" */
export function GoldBar({ g, a, big }: { g: Game; a: Athlete; big?: boolean }) {
  const G = goldLevel(g.next), lo = G - 32, hi = G + 9, x = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100)), now = dayRating(g, a, g.next), cap = Math.max(a.skill, a.pot + a.fog), o = outlook(g, a), w = Math.abs(a.fog);
  const lift = now - a.skill;
  return <div className={`goldbar ${big ? 'big' : ''}`} title={`${o.t}. The pale part is how far the scouts think they can go; the gold post is what usually wins.`}><i className="cap" style={{ width: `${x(cap + w * 0.4 + lift)}%` }} /><i className={`now ${o.c}`} style={{ width: `${x(now)}%` }} /><i className="post" style={{ left: `${x(G)}%` }} /></div>;
}
export const tired = (a: Athlete) => (a.fat > 62 ? 'Exhausted' : a.fat > 45 ? 'Tired' : null);
export const evName = (id: string) => eventOf(id).name;
