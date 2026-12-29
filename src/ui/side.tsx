import type { ReactNode } from 'react';
import { S, ui, type Panel } from '../store';
import { inShort } from '../sim/pact';
import { sfx } from '../audio';
import { Icon } from './bits';

type Kind = NonNullable<Panel>['k'];
export interface Place { id: string; name: string; icon: string; tabs: Array<[Kind, string]> }
/** Five places, and what is behind each. */
export const PLACES: Place[] = [
  { id: 'build', name: 'Build', icon: 'build', tabs: [['build', 'Build']] },
  { id: 'team', name: 'Team', icon: 'squad', tabs: [['squad', 'Athletes'], ['trials', 'Trials'], ['coaches', 'Coaches'], ['sports', 'Sports']] },
  { id: 'dates', name: 'Calendar', icon: 'season', tabs: [['season', 'Season'], ['nationals', 'Nationals']] },
  { id: 'desk', name: 'Committee', icon: 'office', tabs: [['office', 'Overview'], ['money', 'Money'], ['research', 'Research'], ['powers', 'Powers']] },
  { id: 'world', name: 'World', icon: 'world', tabs: [['world', 'World']] },
];
/** Pages that belong to a tab without being one. */
const UNDER: Partial<Record<Kind, Kind>> = { athlete: 'squad', sport: 'sports' };
export const tabOf = (k?: Kind): Kind | undefined => (k ? UNDER[k] ?? k : undefined);
export const placeOf = (k?: Kind): Place | undefined => PLACES.find((p) => p.tabs.some((t) => t[0] === tabOf(k)));
const last: Record<string, Kind> = {};
/** Open a place where it was left. */
export const openPlace = (p: Place, first?: Kind) => ui({ panel: { k: first ?? last[p.id] ?? p.tabs[0][0] } as Panel, placing: null, brush: null, work: null });
export const waits: { dot: Partial<Record<Kind, string | false>> } = { dot: {} };
export function Side({ title, children, back, tools, wide, mid }: { wide?: boolean; mid?: boolean; title: ReactNode; children: ReactNode; back?: Panel; tools?: ReactNode }) {
  const k = S.ui.panel?.k, p = placeOf(k), on = tabOf(k); if (p && on) last[p.id] = on;
  return <aside className={`side ${wide ? 'wide' : mid ? 'mid' : ''}`} aria-label={typeof title === 'string' ? title : undefined}><header>{back && <button type="button" className="ib" onClick={() => ui({ panel: back })} aria-label="Back"><Icon n="back" /></button>}<h2>{title}</h2>{tools}<button type="button" className="ib" onClick={() => ui({ panel: null })} aria-label="Close"><Icon n="close" /></button></header>
    {p && p.tabs.length > 1 && <nav className="subs" aria-label={p.name}>{p.tabs.filter(([t]) => t !== 'powers' || !S.g || !inShort(S.g)).map(([t, n]) => <button type="button" key={t} className={on === t ? 'on' : ''} aria-pressed={on === t} onClick={() => { sfx.click(); ui({ panel: { k: t } as Panel }); }}>{n}{waits.dot[t] && <i className="dot" title={waits.dot[t] as string} />}</button>)}</nav>}
    <div className="body">{children}</div></aside>;
}
