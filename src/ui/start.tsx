import { useEffect, useState } from 'react';
import { COUNTRIES, country } from '../data/countries';
import { totals } from '../sim/game';
import type { Game } from '../sim/types';
import { MONTHS, monthOf, yearOf } from '../sim/world';
import { S, begin, bump, fresh, readSave } from '../store';
import { sfx } from '../audio';
import { Btn, Flag, Medals } from './bits';

export function Start() {
  const [save] = useState<Game | null>(() => readSave()), [nat, setNat] = useState(save?.nat ?? 'ITA'), [sure, setSure] = useState(false), c = country(nat), list = COUNTRIES.filter((x) => x.play);
  // the campus behind the menu wears the colours of the country you point at
  useEffect(() => { S.g = save && nat === save.nat && !sure ? save : fresh(nat); bump(); }, [nat]); // eslint-disable-line
  const go = () => { if (save && !sure) { setSure(true); sfx.click(); return; } sfx.fanfare(); begin(S.g && S.g !== save && S.g.nat === nat ? S.g : fresh(nat)); };
  return <main className="start"><div className="spanel"><h1>World of Sport</h1><p className="lead">Run one country’s Olympic team from 1893 to today.</p>
    {save && <button type="button" className="resume" onClick={() => { sfx.open(); begin(save); }}><Flag c={save.nat} w={52} /><span><b>Continue</b><small>{country(save.nat).name}, {MONTHS[monthOf(save)]} {yearOf(save)}</small></span><Medals m={totals(save)} /></button>}
    <h2>{save ? 'Or start again with' : 'Choose your country'}</h2>
    <div className="nations">{list.map((x) => <button type="button" key={x.code} aria-pressed={x.code === nat} className={x.code === nat ? 'on' : ''} onClick={() => { sfx.click(); setNat(x.code); setSure(false); }}><Flag c={x.code} w={48} /><small>{x.name}</small></button>)}</div>
    <div className="pitch"><p><b>{c.name}</b> <em className={['', 'good', 'mid', 'low'][c.play ?? 2]}>{['', 'Gentle start', 'Fair start', 'Hard start'][c.play ?? 2]}</em></p><p>{c.pitch}</p></div>
    {sure && <p className="note bad" role="alert">This replaces your saved game. Press again to confirm.</p>}
    <Btn kind={save ? 'plain' : 'main'} cls="wide big" sound={null} on={go}>{sure ? 'Yes, replace it' : `Start in 1893`}</Btn></div></main>;
}
