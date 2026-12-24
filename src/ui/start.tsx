import { useEffect, useState } from 'react';
import { COUNTRIES, country } from '../data/countries';
import { GIFTS, GIFT_MAX, giftBase, giftPoints, giftsFor, type Gifts } from '../data/gifts';
import { showcase, totals } from '../sim/game';
import type { Game } from '../sim/types';
import { MONTHS, monthOf, yearOf } from '../sim/world';
import { S, begin, bump, fresh, loadSave } from '../store';
import { sfx } from '../audio';
import { Btn, Flag, Icon, Medals } from './bits';

export function Start() {
  const [save, setSave] = useState<Game | null>(null), [ready, setReady] = useState(false), [nat, setNat] = useState('ITA'), [sure, setSure] = useState(false), [step, setStep] = useState<1 | 2>(1), [gifts, setGifts] = useState<Gifts>(() => giftsFor('ITA')), c = country(nat), list = COUNTRIES.filter((x) => x.play);
  useEffect(() => { let on = true; void loadSave().then((s) => { if (!on) return; if (s) { setSave(s); setNat(s.nat); } setReady(true); }); return () => { on = false; }; }, []);
  // the campus behind the menu wears the colours of the country you point at
  useEffect(() => { S.g = save && nat === save.nat ? save : showcase(nat); bump(); }, [nat, save]); // eslint-disable-line
  const go = () => { if (save && !sure) { setSure(true); sfx.click(); return; } sfx.fanfare(); begin(fresh(nat, gifts)); };
  const next = () => { setGifts(giftBase(nat)); setSure(false); setStep(2); }, base = giftBase(nat), left = giftPoints(nat) - GIFTS.reduce((n, q) => n + gifts[q.id] - base[q.id], 0), move = (id: keyof Gifts, by: number) => { sfx.click(); setGifts({ ...gifts, [id]: gifts[id] + by }); };
  if (step === 2) return <main className="start"><div className="spanel talent"><h2 className="who2"><Flag c={nat} w={52} /> {c.name}’s talent</h2><p className="hint">Solid blocks are what the country is known for. Add your own points on top: more points, better people at your trials.</p>
    <p className="left"><b>{left}</b> point{left === 1 ? '' : 's'} to add <Btn kind="quiet" on={() => setGifts(giftsFor(nat))}>Add for me</Btn><Btn kind="quiet" on={() => setGifts(base)}>Reset</Btn></p>
    <ul className="gifts">{GIFTS.map((q) => <li key={q.id}><span className="who"><b>{q.name}</b><small>{q.does}</small></span><button type="button" className="step" aria-label={`Less ${q.name}`} disabled={gifts[q.id] <= base[q.id]} onClick={() => move(q.id, -1)}><Icon n="minus" s={18} /></button><span className="pips" role="img" aria-label={`${gifts[q.id]} of ${GIFT_MAX}, ${base[q.id]} from tradition`}>{Array.from({ length: GIFT_MAX }, (_, i) => <i key={i} className={i < base[q.id] ? 'own' : ''} style={i < base[q.id] ? { background: q.color } : i < gifts[q.id] ? { boxShadow: `inset 0 0 0 5px ${q.color}` } : undefined} />)}</span><button type="button" className="step" aria-label={`More ${q.name}`} disabled={left <= 0 || gifts[q.id] >= GIFT_MAX} onClick={() => move(q.id, 1)}><Icon n="plus" s={18} /></button></li>)}</ul>
    {sure && <p className="note bad" role="alert">This replaces your saved game. Press again to confirm.</p>}
    <div className="go2"><Btn cls="big" on={() => { setSure(false); setStep(1); }}>Back</Btn><Btn kind="main" cls="big grow" sound={null} off={!ready} on={go}>{sure ? 'Yes, replace it' : left > 0 ? `Start, ${left} unused` : 'Start in 1893'}</Btn></div></div></main>;
  return <main className="start"><div className="spanel"><h1>World of Sport</h1><p className="lead">Run one country’s Olympic team from 1893 to today.</p>
    {save && <button type="button" className="resume" onClick={() => { sfx.open(); begin(save); }}><Flag c={save.nat} w={52} /><span><b>Continue</b><small>{country(save.nat).name}, {MONTHS[monthOf(save)]} {yearOf(save)}</small></span><Medals m={totals(save)} /></button>}
    <h2>{save ? 'Or start again with' : 'Choose your country'}</h2>
    <div className="nations">{list.map((x) => <button type="button" key={x.code} aria-pressed={x.code === nat} className={x.code === nat ? 'on' : ''} onClick={() => { sfx.click(); setNat(x.code); setSure(false); }}><Flag c={x.code} w={48} /><small>{x.name}</small></button>)}</div>
    <div className="pitch"><p><b>{c.name}</b> <em className={['', 'good', 'mid', 'low'][c.play ?? 2]}>{['', 'Gentle start', 'Fair start', 'Hard start'][c.play ?? 2]}</em></p><p>{c.pitch}</p><p className="needs">{GIFTS.filter((q) => giftBase(nat)[q.id]).sort((a, b) => giftBase(nat)[b.id] - giftBase(nat)[a.id]).map((q) => <em key={q.id} className="tag" style={{ boxShadow: `inset 5px 0 0 ${q.color}` }}>{q.name} {giftBase(nat)[q.id]}</em>)}<em className="tag good">+{giftPoints(nat)} to add</em></p></div>
    <Btn kind={save ? 'plain' : 'main'} cls="wide big" off={!ready} on={next}>Lead {c.name}</Btn></div></main>;
}
