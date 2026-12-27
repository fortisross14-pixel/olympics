import type { Region } from '../data/scenes';
import type { Stars } from '../sim/ladder';
import type { Campus } from './campus';
/** The campus on screen, for the few windows that want to point the camera at something. Null without 3D. */
export const live: { campus: Campus | null; /** this browser cannot draw 3D */ flat?: boolean } = { campus: null };
/** What the campaign map shows, and how much of the screen its panel and header cover. */
export interface MapView { region: Region; got: Stars; right: number; top: number }
