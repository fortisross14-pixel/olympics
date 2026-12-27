import { useEffect, useRef, useState } from 'react';
import { COUNTRIES, country } from '../data/countries';
import { waysOf } from '../data/institution';
import { GIFTS, GIFT_MAX, giftBase, giftPoints, giftsFor, type Gifts } from '../data/gifts';
import { STARTS, showcase, totals } from '../sim/game';
import type { Game } from '../sim/types';
import { MONTHS, monthOf, yearOf } from '../sim/world';
import type { Scene } from '../data/scenes';
import { Campaign, campaignLine, grades } from './scenes';
import { S, begin, bump, findSaves, fresh, freshScene, readSave, ui } from '../store';
import { install, ipad, isApp, saveFile } from '../install';
import { Version } from './version';
import { erase, type Found, type Slot } from '../save';
import { sfx } from '../audio';
import { Btn, Flag, Icon, Medals, Seg } from './bits';

type Shelf = Array<Found<Game> | null> & { silent?: boolean };
const DAY = (at: number) => (at ? new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'earlier');
export function Start() {
  const [shelf, setShelf] = useState<Shelf | null>(null), [nat, setNat] = useState('ITA'), [step, setStep] = useState<0 | 1 | 2 | 3 | 4>(3), [slot, setSlot] = useState<Slot>(1), [sure, setSure] = useState<Slot | null>(null), [gifts, setGifts] = useState<Gifts>(() => giftsFor('ITA')), [from, setFrom] = useState(1893), [hard, setHard] = useState<1 | 2 | 3>(2), [any, setAny] = useState<Scene | null>(null), c = country(nat), list = COUNTRIES.filter((x) => x.play);
  const look = async () => { const l = await findSaves(); setShelf(l); const free = l.findIndex((x) => !x); if (free >= 0) setSlot((free + 1) as Slot); setStep(l.some(Boolean) ? 0 : 3); const best = l.filter((x) => x?.game).sort((a, b) => b!.at - a!.at)[0]; if (best?.game) setNat(best.game.nat); return l; };
  useEffect(() => { void look(); }, []); // eslint-disable-line
  // the campus behind the menu wears the colours of the country you point at
  // the saves come first: building the 3D scene keeps the device busy and would hold them up
  useEffect(() => { if (!shelf && !S.g) return; const s = step === 0 ? shelf?.filter((x) => x?.game).sort((a, b) => b!.at - a!.at)[0]?.game : null; S.g = s ?? showcase(nat); bump(); }, [nat, shelf, step]); // eslint-disable-line
  // another window may have played or saved since this list was drawn, so look again before opening anything
  const play = async (x: Scene) => { sfx.fanfare(); const l = await findSaves(), n = l[slot - 1] ? l.findIndex((y) => !y) + 1 : slot; if (!n) return void look(); begin(freshScene(x.id), n as Slot, 0); };
  const go = async () => { sfx.fanfare(); const l = await findSaves(), n = l[slot - 1] ? l.findIndex((x) => !x) + 1 : slot; if (!n) return void look(); begin(any ? freshScene(any.id, nat, gifts) : fresh(nat, gifts, { from, hard }), n as Slot, 0); }, resume = async (n: Slot) => { sfx.open(); const x = (await findSaves())[n - 1]; if (x?.game) begin(x.game, n, x.top); else void look(); }, base = giftBase(nat), left = giftPoints(nat) - GIFTS.reduce((n, q) => n + gifts[q.id] - base[q.id], 0), move = (id: keyof Gifts, by: number) => { sfx.click(); setGifts({ ...gifts, [id]: gifts[id] + by }); };
  if (step === 2) return <main className="start"><div className="spanel talent"><h2 className="who2"><Flag c={nat} w={52} /> {c.name}’s talent</h2>
    {!any && <div className="setup"><label className="field evpick">Begin in <select value={from} onChange={(e) => setFrom(+e.target.value)}>{STARTS.map((s) => <option key={s.y} value={s.y}>{s.y}: {s.does.toLowerCase()}</option>)}</select></label><Seg label="Difficulty" v={hard} set={setHard} opts={[{ v: 1, l: 'Relaxed' }, { v: 2, l: 'Normal' }, { v: 3, l: 'Hard' }]} /></div>}
    <p className="hint">Solid blocks are what the country is known for. Add your own points on top: more points, better people at your trials.</p>
    <p className="left"><b>{left}</b> point{left === 1 ? '' : 's'} to add <Btn kind="quiet" on={() => setGifts(giftsFor(nat))}>Add for me</Btn><Btn kind="quiet" on={() => setGifts(base)}>Reset</Btn></p>
    <ul className="gifts">{GIFTS.map((q) => <li key={q.id}><span className="who"><b>{q.name}</b><small>{q.does}</small></span><button type="button" className="step" aria-label={`Less ${q.name}`} disabled={gifts[q.id] <= base[q.id]} onClick={() => move(q.id, -1)}><Icon n="minus" s={18} /></button><span className="pips" role="img" aria-label={`${gifts[q.id]} of ${GIFT_MAX}, ${base[q.id]} from tradition`}>{Array.from({ length: GIFT_MAX }, (_, i) => <i key={i} className={i < base[q.id] ? 'own' : ''} style={i < base[q.id] ? { background: q.color } : i < gifts[q.id] ? { boxShadow: `inset 0 0 0 5px ${q.color}` } : undefined} />)}</span><button type="button" className="step" aria-label={`More ${q.name}`} disabled={left <= 0 || gifts[q.id] >= GIFT_MAX} onClick={() => move(q.id, 1)}><Icon n="plus" s={18} /></button></li>)}</ul>
    <div className="go2"><Btn cls="big" on={() => setStep(1)}>Back</Btn><Btn kind="main" cls="big grow" sound={null} off={!shelf} on={() => void go()}>{left > 0 ? `Start, ${left} unused` : `Start in ${any ? any.from : from}`}</Btn></div></div></main>;
  const quiet = shelf?.silent && <p className="note bad" role="alert">Your saved games did not answer. They are still there. <Btn on={() => { setShelf(null); void look(); }}>Try again</Btn></p>;
  if (!shelf) return <main className="start"><div className="spanel"><h1>World of Sport</h1><p className="lead">Looking for your games...</p></div></main>;
  if (step === 0) return <main className="start"><div className="spanel"><h1>World of Sport</h1><h2>Your games</h2>{quiet}{S.ui.away && <p className="note" role="status">Your game is now open in another window. It is saved there.</p>}
    <ul className="shelf">{shelf.map((x, i) => { const n = (i + 1) as Slot; return <li key={n}>{!x ? <button type="button" className="empty" onClick={() => { sfx.click(); setSlot(n); setStep(3); }}><Icon n="plus" s={24} /><span><b>New game</b><small>Campaign or sandbox. Slot {n}</small></span></button>
      : <>{x.game ? <button type="button" className="resume" onClick={() => void resume(n)}><Flag c={x.game.nat} w={48} /><span><b>{country(x.game.nat).name}</b><small>{MONTHS[monthOf(x.game)]} {yearOf(x.game)}. Played {DAY(x.at)}</small></span><Medals m={totals(x.game)} /></button> : <p className="note bad">{x.trouble === 'newer' ? 'This game was saved by a newer version. Press Look for a new version, then update.' : 'This game cannot be read.'}</p>}
        {x.older && x.game && <p className="hint">The newest copy {x.trouble === 'newer' ? 'needs a newer version of the game' : 'was damaged'}. This is an earlier one.</p>}
        {sure === n ? <p className="sure">Delete it for good? <Btn on={() => { void erase(n).then(look); setSure(null); }}>Delete</Btn><Btn on={() => setSure(null)}>Keep</Btn></p> : <p className="sure">{x.game && <Btn kind="quiet" on={() => void saveFile(x.json, `world-of-sport-${x.game!.nat}-${yearOf(x.game!)}`)}>Save to a file</Btn>}<Btn kind="quiet" on={() => setSure(n)}>Delete</Btn></p>}</>}</li>; })}</ul>
    {!shelf.some((x) => !x) && <p className="hint">All three slots are full. Delete one to start a new game.</p>}</div><Extras /></main>;
  if (step === 3) return <main className="start"><div className="spanel"><h1>World of Sport</h1><p className="lead">Build a campus. Raise champions. See every fourth summer whether you were right.</p>{quiet}{ipad && isApp() && !shelf.some(Boolean) && <p className="note">Games you played in the browser stay there. Save them to a file in the browser, then load the file here.</p>}
    <button type="button" className="freeplay mode" onClick={() => { sfx.click(); setStep(4); }}><Icon n="medal" s={44} /><span className="who"><b>Campaign</b><small>One country, one goal, a deadline.</small><em>{campaignLine(grades(shelf.map((x) => x?.game)))}</em></span></button>
    <button type="button" className="freeplay mode" onClick={() => { sfx.click(); setAny(null); setStep(1); }}><Icon n="world" s={44} /><span className="who"><b>Sandbox</b><small>Your own country, from 1893 to today.</small><em>24 countries, four starting years</em></span></button>
    {shelf.some(Boolean) && <div className="go2"><Btn cls="big" on={() => setStep(0)}>Back</Btn></div>}</div><Extras /></main>;
  if (step === 4) return <main className="start"><div className="spanel campaign"><h1>Campaign</h1><p className="lead">Reach the goal for bronze. Two extra goals make it silver and gold.</p>{quiet}
    <Campaign got={grades(shelf.map((x) => x?.game))} off={!shelf.some((x) => !x)} go={(s) => { if (s.any) { sfx.click(); setAny(s); setStep(1); } else void play(s); }} />
    <div className="go2"><Btn cls="big" on={() => setStep(3)}>Back</Btn></div></div></main>;
  return <main className="start"><div className="spanel"><h1>World of Sport</h1><p className="lead">{any ? any.story : 'Run one country’s Olympic team from 1893 to today.'}</p>{quiet}
    <h2>Choose your country</h2>
    <div className="nations">{list.map((x) => <button type="button" key={x.code} aria-pressed={x.code === nat} className={x.code === nat ? 'on' : ''} onClick={() => { sfx.click(); setNat(x.code); }}><Flag c={x.code} w={48} /><small>{x.name}</small></button>)}</div>
    <div className="pitch"><p><b>{c.name}</b> <em className={['', 'good', 'mid', 'low'][c.play ?? 2]}>{['', 'Gentle start', 'Fair start', 'Hard start'][c.play ?? 2]}</em></p><p>{c.pitch} {waysOf(nat).note}.</p><p className="needs">{GIFTS.filter((q) => giftBase(nat)[q.id]).sort((a, b) => giftBase(nat)[b.id] - giftBase(nat)[a.id]).map((q) => <em key={q.id} className="tag" style={{ boxShadow: `inset 5px 0 0 ${q.color}` }}>{q.name} {giftBase(nat)[q.id]}</em>)}<em className="tag good">+{giftPoints(nat)} to add</em></p></div>
    <div className="go2">{<Btn cls="big" on={() => setStep(any ? 4 : 3)}>Back</Btn>}<Btn kind="main" cls="big grow" off={!shelf} on={() => { setGifts(giftBase(nat)); setStep(2); }}>Lead {c.name}</Btn></div></div><Extras /></main>;
}
/** Install the game, or bring one over from another device. */
function Extras() {
  const [msg, setMsg] = useState(''), file = useRef<HTMLInputElement>(null);
  const load = async (f?: File) => { if (!f) return; const r = readSave(await f.text()), l = await findSaves(), n = l.findIndex((x) => !x) + 1; if (!r.ok) return setMsg(r.why === 'newer' ? 'That file was made by a newer version of the game. Close the game, open it again and retry.' : 'That file is not a World of Sport save, or it is damaged.'); if (!n) return setMsg('All three slots are full. Delete a game first.'); sfx.open(); begin(r.g, n as Slot, 0); };
  return <div className="extras">{msg && <p role="status">{msg}</p>}<div>{!isApp() && <Btn on={() => void install().then((m) => { setMsg(m ?? ''); ui({}); })}><Icon n="install" s={20} /> Install the game</Btn>}<Btn on={() => file.current?.click()}>Load a game from a file</Btn></div><Version /><input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ''; }} /></div>;
}
