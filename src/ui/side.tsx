import type { ReactNode } from 'react';
import { ui, type Panel } from '../store';
import { Icon } from './bits';
export function Side({ title, children, back, tools, wide, mid }: { wide?: boolean; mid?: boolean; title: ReactNode; children: ReactNode; back?: Panel; tools?: ReactNode }) {
  return <aside className={`side ${wide ? 'wide' : mid ? 'mid' : ''}`} aria-label={typeof title === 'string' ? title : undefined}><header>{back && <button type="button" className="ib" onClick={() => ui({ panel: back })} aria-label="Back"><Icon n="back" /></button>}<h2>{title}</h2>{tools}<button type="button" className="ib" onClick={() => ui({ panel: null })} aria-label="Close"><Icon n="close" /></button></header><div className="body">{children}</div></aside>;
}
