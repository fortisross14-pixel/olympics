/** Finding people is a day's work: choose who to invite, for which events, how long it lasts, what you write down, and the date. */
export type Reach = 'local' | 'school' | 'country' | 'scouts';
export interface ReachDef { id: Reach; name: string; does: string; cost: number; /** share who live nearby */ near: number; /** extra talent */ lift: number; /** how many come, compared with the usual */ crowd: number; young?: boolean; needs?: 'scouts' | 'dorm' }
export const REACH: Record<Reach, ReachDef> = {
  local: { id: 'local', name: 'The neighbourhood', does: 'Cheap. Few need a bed.', cost: 6, near: 0.85, lift: -0.8, crowd: 1 },
  school: { id: 'school', name: 'Schools', does: 'Ages 14 to 16. Years of work, high ceilings.', cost: 11, near: 0.45, lift: 1.8, crowd: 1, young: true },
  country: { id: 'country', name: 'The whole country', does: 'More and better people. Most need a bed.', cost: 25, near: 0.12, lift: 2.8, crowd: 1.25, needs: 'dorm' },
  scouts: { id: 'scouts', name: 'By invitation', does: 'Your scouts pick a few names. All worth a look.', cost: 30, near: 0, lift: 6, crowd: 0.55, needs: 'scouts' },
};
export const REACHES = Object.values(REACH);
export type Days = 0 | 1 | 2;
export interface DayDef { name: string; people: number; events: number; cost: number; /** a longer look is a better look */ blur: number }
export const DAYS: DayDef[] = [{ name: 'Half a day', people: 4, events: 2, cost: 1, blur: 1.15 }, { name: 'A full day', people: 7, events: 4, cost: 1.6, blur: 1 }, { name: 'Two days', people: 10, events: 6, cost: 2.4, blur: 0.78 }];
/** What you write down decides how much you know about each person afterwards. */
export interface ReportDef { name: string; does: string; cost: number; /** half the width of the guess about potential, in rating points */ wide: number; /** the same for today's level */ now: number }
export const REPORTS: ReportDef[] = [{ name: 'A stopwatch', does: 'A rough idea', cost: 0, wide: 8, now: 3.6 }, { name: 'Coaches take notes', does: 'A fair idea, and their strengths', cost: 6, wide: 5, now: 2 }, { name: 'Full tests', does: 'A close look, and their character', cost: 15, wide: 2.6, now: 1 }];
/** Interviews with coaches use the same three questions. */
export const TALKS: ReportDef[] = [{ name: 'Read their letters', does: 'Shows 2 strengths', cost: 0, wide: 2, now: 0 }, { name: 'Interview them', does: 'Shows 4 strengths', cost: 5, wide: 4, now: 0 }, { name: 'Watch them teach', does: 'Shows everything', cost: 12, wide: 8, now: 0 }];
export const TALK_PEOPLE = [2, 3, 5];
/** Weeks of notice. News needs time to travel. */
export const NOTICE = [{ w: 1, name: 'Next week', crowd: 0.7 }, { w: 2, name: 'In two weeks', crowd: 0.85 }, { w: 4, name: 'In a month', crowd: 1 }, { w: 8, name: 'In two months', crowd: 1.2 }];
export interface Spec { k: 'trial' | 'coach'; who: Reach; evs: string[]; days: Days; rep: Days; /** weeks from now */ wait: number; /** coaches: the strength you look for, -1 for any */ craft?: number }
export interface Job extends Spec { id: number; /** in weeks since January 1893 */ due: number; from: number }
