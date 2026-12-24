import { country, natName } from '../data/countries';
import * as G from '../sim/game';
import { Flag } from './bits';

export const ord = (n: number) => (n <= 0 ? 'No medals' : `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`);
export function Table({ t, nat, n, y }: { y?: number; t: Record<string, [number, number, number]>; nat: string; n: number }) {
  const nm = (c: string) => (y ? natName(c, y) : country(c).name), l = G.tableOf(t), k = l.findIndex((x) => x[0] === nat), show = l.slice(0, n).map((x, i) => ({ x, i })); if (k >= n) show.push({ x: l[k], i: k });
  return <table className="board"><thead><tr><th /><th>Nation</th><th className="m1">Gold</th><th className="m2">Silver</th><th className="m3">Bronze</th></tr></thead><tbody>{show.map(({ x: [c, m], i }) => <tr key={c} className={c === nat ? 'me' : ''}><td>{i + 1}</td><td><Flag c={c} w={24} /> {nm(c)}</td>{m.map((v, j) => <td key={j}><span className="plate">{v}</span></td>)}</tr>)}{k < 0 && <tr className="me"><td /><td><Flag c={nat} w={24} /> {nm(nat)}</td>{[0, 1, 2].map((j) => <td key={j}><span className="plate">0</span></td>)}</tr>}</tbody></table>;
}
