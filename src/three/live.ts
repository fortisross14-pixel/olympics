import type { Campus } from './campus';
/** The campus on screen, for the few windows that want to point the camera at something. Null without 3D. */
export const live: { campus: Campus | null } = { campus: null };
