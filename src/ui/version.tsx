import { useState } from 'react';
import { useStore } from '../store';
import { BUILD, day, look, news, update } from '../version';
import { health } from '../three/health';
import { Btn } from './bits';

/** The version we are on, with a button to look for a newer one and one to switch to it. */
export function Version({ playing }: { playing?: boolean }) {
  useStore(); const [msg, setMsg] = useState(''), n = news.next;
  const ask = () => { setMsg('Looking...'); void look().then((r) => setMsg(r === 'newest' ? 'You have the newest version.' : r === 'offline' ? 'No answer. Check the internet and try again.' : '')); };
  const go = () => { setMsg(''); void update(!!playing).then((ok) => { if (!ok) setMsg('Not updated: the game could not be saved first. Save a copy to a file.'); }); };
  return <div className="version"><span><b>Version {BUILD.n}</b><small>{day(BUILD)}</small></span>{n ? <Btn kind="main" on={go} off={news.busy}>{news.busy ? 'Updating...' : `Update to version ${n.n}`}</Btn> : <Btn on={ask}>Look for a new version</Btn>}{msg && <p role="status">{msg}</p>}{health.again > 0 && <p>The 3D was drawn again {health.again === 1 ? 'once' : `${health.again} times`} since you opened the game ({health.why}).</p>}</div>;
}
