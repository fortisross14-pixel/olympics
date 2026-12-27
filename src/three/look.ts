import { clamp, gauss, hash, lerp, pick, rng, weighted } from '../sim/rng';

/**
 * What a person looks like. Everything is derived from one seed, the nation's mix of ancestries,
 * and the person's age and the year (fashion), so a save only stores the seed.
 */
export type Ancestry = 'north' | 'south' | 'east' | 'southAsia' | 'mena' | 'westAfrica' | 'eastAfrica' | 'latin' | 'pacific';
export type HairStyle =
  | 'buzz' | 'crop' | 'sidepart' | 'slick' | 'quiff' | 'curly' | 'afro' | 'fade' | 'mop' | 'bald' | 'receding' | 'rows'
  | 'bob' | 'bun' | 'ponytail' | 'long' | 'pixie' | 'waves' | 'puffs' | 'braid';
export type Beard = 'none' | 'stubble' | 'moustache' | 'handlebar' | 'goatee' | 'full' | 'chops';

export interface Look {
  seed: number;
  sex: 'M' | 'W';
  age: number;
  skin: string;
  lip: string;
  hair: string;
  hairStyle: HairStyle;
  beard: Beard;
  eye: string;
  // proportions, all around 1 or 0
  faceW: number; jaw: number; chinW: number; chinLen: number; cheek: number; brow: number; browThick: number; browTilt: number;
  eyeSize: number; eyeGap: number; eyeTilt: number; lid: number;
  noseW: number; noseLen: number; noseH: number; noseHump: number; noseTip: number;
  mouthW: number; lipFull: number; smile: number; ear: number; freckles: number; cleft: boolean; mole: number;
  height: number; mass: number;
  /** the body their event asks for (people.ts) */ build?: 'thin' | 'normal' | 'strong' | 'heavy'; /** never competed: a coach or a visitor */ idle?: boolean;
}

const SKIN: Record<Ancestry, string[]> = {
  north: ['#f3cdb4', '#efc3a6', '#f6d6c0', '#e8b596'],
  south: ['#e6b48f', '#dda57c', '#d29a70', '#ecc09d'],
  mena: ['#d6a277', '#c79066', '#b87f56', '#dfb088'],
  latin: ['#cf9a6e', '#b98055', '#dcab80', '#a06a43', '#8a5836'],
  east: ['#efc8a0', '#e6ba8e', '#f1d0ad', '#d9a878'],
  southAsia: ['#b07a50', '#99663f', '#c48e62', '#825333'],
  westAfrica: ['#6b4027', '#58331f', '#7d4d30', '#472817'],
  eastAfrica: ['#73472c', '#5d3822', '#87573a', '#4d2d1b'],
  pacific: ['#a8714a', '#8f5c3a', '#bd8459', '#7a4c2e'],
};
const HAIR: Record<Ancestry, string[]> = {
  north: ['#d9b36c', '#b98a4a', '#8a5a33', '#5a3a24', '#b5532a', '#3b2619', '#e3c88b'],
  south: ['#2f1e15', '#46301f', '#1e1512', '#5b3d26'],
  mena: ['#1c1412', '#2b1c15', '#3a261a'],
  latin: ['#1b1311', '#2c1c14', '#3f2919'],
  east: ['#15120f', '#1c1714', '#241a15'],
  southAsia: ['#14100e', '#1d1512'],
  westAfrica: ['#120e0d', '#1a1311'],
  eastAfrica: ['#120e0d', '#1a1311'],
  pacific: ['#15100e', '#221611'],
};
const EYES: Record<Ancestry, string[]> = {
  north: ['#5b8fb0', '#6b9a86', '#7d6a44', '#4d7ba3', '#8fa9b5', '#5a4229'],
  south: ['#5a3d24', '#6d5230', '#42301f', '#6c7d52'],
  mena: ['#4a3220', '#3a271a', '#6a5532'],
  latin: ['#3e2a1c', '#53391f'],
  east: ['#33221a', '#45301f'],
  southAsia: ['#33211a', '#422c1c'],
  westAfrica: ['#2f1e17', '#3d281c'],
  eastAfrica: ['#2f1e17', '#3d281c'],
  pacific: ['#33211a', '#45301f'],
};

const mix = (a: string, b: string, t: number) => {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(lerp(p(a, i), p(b, i), t)).toString(16).padStart(2, '0')).join('');
};
export { mix as mixHex };

export function makeLook(seed: number, sex: 'M' | 'W', mixOf: Partial<Record<Ancestry, number>>, age: number, year: number, bodyBias = 0): Look {
  const r = rng(hash('look' + seed));
  const keys = Object.keys(mixOf) as Ancestry[];
  const anc = weighted(r, keys, (k) => mixOf[k] ?? 0);
  const g = (m: number, sd: number) => m + clamp(gauss(r), -2.2, 2.2) * sd;
  const m = sex === 'M';
  const african = anc === 'westAfrica' || anc === 'eastAfrica';
  const east = anc === 'east';
  let skin = pick(r, SKIN[anc]);
  skin = mix(skin, pick(r, SKIN[anc]), r());
  let hair = pick(r, HAIR[anc]);
  const greyAt = g(47, 7);
  hair = mix(hair, '#c9c6c1', clamp((age - greyAt) / 16, 0, 0.92));
  const eye = pick(r, EYES[anc]);
  const roll = r();
  const old = year < 1920, mid = year < 1960, seventies = year >= 1965 && year < 1985;
  const balding = m && r() < 0.35;
  let hairStyle: HairStyle;
  if (m) {
    if (balding && age > g(40, 6)) hairStyle = age > 48 && roll < 0.5 ? 'bald' : 'receding';
    else if (african) hairStyle = seventies ? (roll < 0.6 ? 'afro' : 'crop') : year > 1985 ? pick(r, ['fade', 'buzz', 'fade', 'rows', 'crop', 'bald', 'afro']) : roll < 0.7 ? 'buzz' : 'crop';
    else if (old) hairStyle = pick(r, ['sidepart', 'slick', 'sidepart', 'crop', 'curly', 'quiff']);
    else if (mid) hairStyle = pick(r, ['slick', 'sidepart', 'crop', 'quiff', 'curly', 'slick']);
    else if (seventies) hairStyle = pick(r, ['mop', 'curly', 'waves', 'mop', 'sidepart']);
    else hairStyle = pick(r, ['crop', 'quiff', 'buzz', 'fade', 'curly', 'mop', 'sidepart', 'crop']);
  } else if (african) hairStyle = year < 1960 ? pick(r, ['bun', 'waves', 'puffs']) : pick(r, ['afro', 'puffs', 'rows', 'bun', 'braid', 'ponytail']);
  else if (old) hairStyle = pick(r, ['bun', 'waves', 'bun']);
  else if (mid) hairStyle = pick(r, ['bob', 'waves', 'bun', 'bob']);
  else if (seventies) hairStyle = pick(r, ['long', 'bob', 'ponytail', 'pixie', 'waves']);
  else hairStyle = pick(r, ['ponytail', 'bun', 'ponytail', 'braid', 'pixie', 'bob', 'long']);
  let beard: Beard = 'none';
  if (m && age >= 19) {
    const b = r();
    if (old) beard = b < 0.34 ? 'handlebar' : b < 0.55 ? 'moustache' : b < 0.63 ? 'chops' : b < 0.72 && age > 28 ? 'full' : 'none';
    else if (mid) beard = b < 0.16 ? 'moustache' : 'none';
    else if (seventies) beard = b < 0.22 ? 'moustache' : b < 0.34 ? 'chops' : b < 0.46 ? 'full' : 'none';
    else beard = b < 0.2 ? 'stubble' : b < 0.32 ? 'full' : b < 0.42 ? 'goatee' : 'none';
    if (east && (beard === 'full' || beard === 'chops') && r() < 0.7) beard = 'none';
  }
  return {
    seed, sex, age, skin, hair, eye, hairStyle, beard,
    lip: mix(skin, african ? '#8a4540' : '#b8524c', m ? 0.38 : 0.55),
    faceW: g(m ? 1 : 0.955, 0.045), jaw: g(m ? 1.05 : 0.93, 0.085), chinW: g(m ? 1.08 : 0.9, 0.12), chinLen: g(m ? 0.02 : -0.015, 0.035),
    cheek: g(east ? 1.25 : 1, 0.3), brow: g(m ? 1.05 : 0.35, 0.3), browThick: clamp(g(m ? 1.1 : 0.68, 0.24), 0.4, 1.7), browTilt: g(0.25, 0.5),
    eyeSize: g(m ? 0.98 : 1.1, 0.07), eyeGap: g(1, 0.05), eyeTilt: g(east ? 0.14 : 0.02, 0.06), lid: clamp(g(east ? 0.62 : 0.42, 0.13), 0.12, 0.8),
    noseW: clamp(g(anc === 'westAfrica' || anc === 'pacific' ? 1.42 : east || anc === 'eastAfrica' ? 1.12 : m ? 1 : 0.86, 0.15), 0.7, 1.75),
    noseLen: g(m ? 1.02 : 0.93, 0.08), noseH: clamp(g(anc === 'westAfrica' || east ? 0.72 : anc === 'mena' || anc === 'south' ? 1.16 : 1, 0.17), 0.5, 1.5),
    noseHump: Math.max(0, g(anc === 'mena' || anc === 'south' ? 0.5 : 0.12, 0.45)), noseTip: g(m ? 0 : 0.4, 0.5),
    mouthW: g(m ? 1 : 0.95, 0.09), lipFull: clamp(g(african ? 1.55 : m ? 0.85 : 1.12, 0.2), 0.45, 2), smile: clamp(g(0.25, 0.3), -0.2, 0.9),
    ear: g(1, 0.16), freckles: anc === 'north' && r() < 0.28 ? r() : 0, cleft: m && r() < 0.2, mole: r() < 0.14 ? r() * 2 - 1 : 0,
    height: g(m ? 1.79 : 1.67, 0.06), mass: clamp(g(0.42, 0.16) + bodyBias, 0, 1.25),
  };
}
