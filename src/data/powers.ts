/** Talents: chosen one of two whenever an athlete breaks through. Each one changes how you use them, not just how good they are. */
export type TalentId = 'mate' | 'lone' | 'iron' | 'fresh' | 'crowd' | 'cool' | 'both' | 'sharp';
export interface TalentDef { id: TalentId; name: string; does: string; /** what to do differently from now on */ so: string; icon: string }
export const TALENTS: TalentDef[] = [
  { id: 'mate', name: 'Great partner', does: 'Pulls others along far more', so: 'Put them where others need pulling.', icon: 'squad' },
  { id: 'lone', name: 'Lone wolf', does: 'Learns fast when nobody else does the same work there', so: 'Give them a place of their own.', icon: 'b-target' },
  { id: 'iron', name: 'Iron will', does: 'Extreme training tires them far less', so: 'Extreme is a real choice now.', icon: 'b-lift' },
  { id: 'fresh', name: 'Never bored', does: 'One kind of work stays good for eight months', so: 'Leave them on their weak spot.', icon: 'clock' },
  { id: 'crowd', name: 'Crowd favourite', does: 'Every place on a podium brings extra fame', so: 'Send them to every competition.', icon: 'star' },
  { id: 'cool', name: 'Nerves of steel', does: 'Never nervous at the Games', so: 'They can stay at home and train.', icon: 'medal' },
  { id: 'both', name: 'Two events', does: 'Loses almost nothing in a second event', so: 'Enter them twice.', icon: 'plus' },
  { id: 'sharp', name: 'Stays sharp', does: 'Rest no longer costs form', so: 'Rest them just before the Games.', icon: 'bed' },
];
export const talent = (id: TalentId) => TALENTS.find((t) => t.id === id)!;
/** Points of ability until the first breakthrough, and between the later ones. */
export const FIRST = 4, NEXT = 6, MOST_TALENTS = 3;

/** Powers: new things you can do. Each step up opens two. Trust learns one for good, fame pays every time it is used. */
export type PowerId = 'champion' | 'school' | 'camp' | 'switch' | 'visit' | 'host' | 'again' | 'home';
export interface PowerDef { id: PowerId; /** the step that opens it, 2 to 5 */ tier: 2 | 3 | 4 | 5; way: 'deep' | 'wide'; name: string; does: string; icon: string; /** fame for each use, for an institution of middling fame */ fame: number }
export const POWERS: PowerDef[] = [
  { id: 'champion', tier: 2, way: 'deep', name: 'Invite a champion', does: 'A star from abroad trains in one of your venues for a year. Everybody in that sport learns almost twice as fast, and more people want to join.', icon: 'medal', fame: 3 },
  { id: 'school', tier: 2, way: 'wide', name: 'Ask the schools', does: 'Three gifted pupils for an event you choose, whenever you like.', icon: 'trials', fame: 2 },
  { id: 'camp', tier: 3, way: 'deep', name: 'Camp abroad', does: 'One athlete goes away for two months and comes back clearly better, and a little tired.', icon: 'world', fame: 3 },
  { id: 'switch', tier: 3, way: 'wide', name: 'Change of sport', does: 'Move somebody to another sport. The body stays, the technique starts again.', icon: 'to', fame: 2 },
  { id: 'visit', tier: 4, way: 'deep', name: 'Visit a laboratory', does: 'One project of your choice at half the price and half the time.', icon: 'b-atom', fame: 2 },
  { id: 'host', tier: 4, way: 'wide', name: 'Host a gala', does: 'Fill one of your venues with visitors. Coins come eight months later.', icon: 'flag', fame: 3 },
  { id: 'again', tier: 5, way: 'deep', name: 'Second try', does: 'Once at each Games, take one lost event again.', icon: 'back', fame: 6 },
  { id: 'home', tier: 5, way: 'wide', name: 'Call somebody home', does: 'A star with family roots here leaves a rival country and competes for you.', icon: 'home', fame: 10 },
];
export const power = (id: PowerId) => POWERS.find((p) => p.id === id)!;
/** Trust to learn the first power of a step, and what the other one costs on top. */
export const LEARN: Record<2 | 3 | 4 | 5, number> = { 2: 18, 3: 24, 4: 30, 5: 36 }, SECOND = 14, FLOOR = 25;
