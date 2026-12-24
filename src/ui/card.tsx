import type { ReactNode } from 'react';
export function Card({ title, children, foot, wide, tone }: { title: ReactNode; children?: ReactNode; foot: ReactNode; wide?: boolean; tone?: string }) {
  return <div className="veil"><div className={`modal ${wide ? 'wide' : ''} ${tone ?? ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : 'Decision'}><h2>{title}</h2><div className="mbody">{children}</div><footer>{foot}</footer></div></div>;
}
