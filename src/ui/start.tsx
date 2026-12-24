import { useEffect, useState } from 'react';
import { COUNTRIES, country } from '../data/countries';
import { waysOf } from '../data/institution';
import { GIFTS, GIFT_MAX, giftBase, giftPoints, giftsFor, type Gifts } from '../data/gifts';
import { STARTS, showcase, totals } from '../sim/game';
import type { Game } from '../sim/types';
import { MONTHS, monthOf, yearOf } from '../sim/world';
import { S, begin, bump, findSaves, fresh } from '../store';
import { erase, type Found, type Slot } from '../save';
import { sfx } from '../audio';
import { Btn, Flag, Icon, Medals, Seg } from './bits';

type Shelf = Array<Found<Game> | null>;
const DAY = (at: number) => (at ? new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : 'earlier');
export function Start() {
  const [shelf, setShelf] = useState<Shelf | null>(null), [nat, setNat] = useState('ITA'), [step, setStep] = useState<0 | 1 | 2>(1), [slot, setSlot] = useState<Slot>(1), [sure, setSure] = useState<Slot | null>(null), [gifts, setGifts] = useState<Gifts>(() => giftsFor('ITA')), [from, setFrom] = useState(1893), [hard, setHard] = useState<1 | 2 | 3>(2), c = country(nat), list = COUNTRIES.filter((x) => x.play);
  const look = async () => { const l = await findSaves(); setShelf(l); const free = l.findIndex((x) => !x); if (free >= 0) setSlot((free + 1) as Slot); setStep(l.some(Boolean) ? 0 : 1); const best = l.filter((x) => x?.game).sort((a, b) => b!.at - a!.at)[0]; if (best?.game) setNat(best.game.nat); return l; };
  useEffect(() => { void look(); }, []); // eslint-disable-line
  // the campus behind the menu wears the colours of the country you point at
  useEffect(() => { const s = step === 0 ? shelf?.filter((x) => x?.game).sort((a, b) => b!.at - a!.at)[0]?.game : null; S.g = s ?? showcase(nat); bump(); }, [nat, shelf, step]); // eslint-disable-line
  const go = () => { sfx.fanfare(); begin(fresh(nat, gifts, { from, hard }), slot); }, base = giftBase(nat), left = giftPoints(nat) - GIFTS.reduce((n, q) => n + gifts[q.id] - base[q.id], 0), move = (id: keyof Gifts, by: number) => { sfx.click(); setGifts({ ...gifts, [id]: gifts[id] + by }); };
  if (step === 2) return <main className="start"><div className="spanel talent"><h2 className="who2"><Flag c={nat} w={52} /> {c.name}’s talent</h2>
    <div className="setup"><label className="field evpick">Begin in <select value={from} onChange={(e) => setFrom(+e.target.value)}>{STARTS.map((s) => <option key={s.y} value={s.y}>{s.y}: {s.does.toLowerCase()}</option>)}</select></label><Seg label="Difficulty" v={hard} set={setHard} opts={[{ v: 1, l: 'Relaxed' }, { v: 2, l: 'Normal' }, { v: 3, l: 'Hard' }]} /></div>
    <p className="hint">Solid blocks are what the country is known for. Add your own points on top: more points, better people at your trials.</p>
    <p className="left"><b>{left}</b> point{left === 1 ? '' : 's'} to add <Btn kind="quiet" on={() => setGifts(giftsFor(nat))}>Add for me</Btn><Btn kind="quiet" on={() => setGifts(base)}>Reset</Btn></p>
    <ul className="gifts">{GIFTS.map((q) => <li key={q.id}><span className="who"><b>{q.name}</b><small>{q.does}</small></span><button type="button" className="step" aria-label={`Less ${q.name}`} disabled={gifts[q.id] <= base[q.id]} onClick={() => move(q.id, -1)}><Icon n="minus" s={18} /></button><span className="pips" role="img" aria-label={`${gifts[q.id]} of ${GIFT_MAX}, ${base[q.id]} from tradition`}>{Array.from({ length: GIFT_MAX }, (_, i) => <i key={i} className={i < base[q.id] ? 'own' : ''} style={i < base[q.id] ? { background: q.color } : i < gifts[q.id] ? { boxShadow: `inset 0 0 0 5px ${q.color}` } : undefined} />)}</span><button type="button" className="step" aria-label={`More ${q.name}`} disabled={left <= 0 || gifts[q.id] >= GIFT_MAX} onClick={() => move(q.id, 1)}><Icon n="plus" s={18} /></button></li>)}</ul>
    <div className="go2"><Btn cls="big" on={() => setStep(1)}>Back</Btn><Btn kind="main" cls="big grow" sound={null} off={!shelf} on={go}>{left > 0 ? `Start, ${left} unused` : `Start in ${from}`}</Btn></div></div></main>;
  if (step === 0 && shelf) return <main className="start"><div className="spanel"><h1>World of Sport</h1><h2>Your games</h2>
    <ul className="shelf">{shelf.map((x, i) => { const n = (i + 1) as Slot; return <li key={n}>{!x ? <button type="button" className="empty" onClick={() => { sfx.click(); setSlot(n); setStep(1); }}><Icon n="plus" s={24} /><span><b>New game</b><small>Slot {n}</small></span></button>
      : <>{x.game ? <button type="button" className="resume" onClick={() => { sfx.open(); begin(x.game!, n); }}><Flag c={x.game.nat} w={48} /><span><b>{country(x.game.nat).name}</b><small>{MONTHS[monthOf(x.game)]} {yearOf(x.game)}. Played {DAY(x.at)}</small></span><Medals m={totals(x.game)} /></button> : <p className="note bad">{x.trouble === 'newer' ? 'This game was saved by a newer version. Refresh the page to open it.' : 'This game cannot be read.'}</p>}
        {x.older && x.game && <p className="hint">The newest copy {x.trouble === 'newer' ? 'needs a newer version of the game' : 'was damaged'}. This is an earlier one.</p>}
        {sure === n ? <p className="sure">Delete it for good? <Btn on={() => { void erase(n).then(look); setSure(null); }}>Delete</Btn><Btn on={() => setSure(null)}>Keep</Btn></p> : <Btn kind="quiet" on={() => setSure(n)}>Delete</Btn>}</>}</li>; })}</ul>
    {!shelf.some((x) => !x) && <p className="hint">All three slots are full. Delete one to start a new game.</p>}</div></main>;
  return <main className="start"><div className="spanel"><h1>World of Sport</h1><p className="lead">Run one country’s Olympic team from 1893 to today.</p>
    <h2>Choose your country</h2>
    <div className="nations">{list.map((x) => <button type="button" key={x.code} aria-pressed={x.code === nat} className={x.code === nat ? 'on' : ''} onClick={() => { sfx.click(); setNat(x.code); }}><Flag c={x.code} w={48} /><small>{x.name}</small></button>)}</div>
    <div className="pitch"><p><b>{c.name}</b> <em className={['', 'good', 'mid', 'low'][c.play ?? 2]}>{['', 'Gentle start', 'Fair start', 'Hard start'][c.play ?? 2]}</em></p><p>{c.pitch} {waysOf(nat).note}.</p><p className="needs">{GIFTS.filter((q) => giftBase(nat)[q.id]).sort((a, b) => giftBase(nat)[b.id] - giftBase(nat)[a.id]).map((q) => <em key={q.id} className="tag" style={{ boxShadow: `inset 5px 0 0 ${q.color}` }}>{q.name} {giftBase(nat)[q.id]}</em>)}<em className="tag good">+{giftPoints(nat)} to add</em></p></div>
    <div className="go2">{shelf?.some(Boolean) && <Btn cls="big" on={() => setStep(0)}>Back</Btn>}<Btn kind="main" cls="big grow" off={!shelf} on={() => { setGifts(giftBase(nat)); setStep(2); }}>Lead {c.name}</Btn></div></div></main>;
}
