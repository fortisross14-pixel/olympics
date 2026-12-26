import type { BuildingId } from './sports';
/** Every kind of building has a colour of its own: on its roof, in the build menu and on the bubble above it. */
export const TONE: Record<BuildingId, string> = {
  hq: '#2f5f9e', study: '#7288a8', track: '#d4572f', gym: '#7b4bb3', pool: '#1b9ad1', combat: '#c22f55', tennis: '#4f9e34', range: '#857426', boathouse: '#17748a', velodrome: '#dc9a12', gymhall: '#d9589f', stables: '#94592f', pitch: '#2f8a4c', wall: '#e2692b',
  throws: '#d4572f', jumps: '#d4572f', straight: '#d4572f', lanes: '#1b9ad1', piste: '#c22f55', ring: '#c22f55', mats: '#7b4bb3', stand: '#ab8427', academy: '#3f8fbf',
  dorm: '#e0a52a', canteen: '#e5782a', clinic: '#25a587', lab: '#5562d8', scouts: '#6a8a34', press: '#b83a2e', museum: '#ab8427',
  garden: '#5f9e45', tree: '#5f9e45', hedge: '#5f9e45', flowers: '#d9589f', bench: '#94592f', lamp: '#7288a8', flags: '#2f5f9e', fountain: '#1b9ad1', pond: '#1b9ad1', statue: '#ab8427',
};
/** The picture on the bubble. */
export const SIGN: Record<BuildingId, string> = {
  hq: 'b-hq', study: 'research', track: 'b-run', gym: 'b-lift', pool: 'b-swim', combat: 'b-swords', tennis: 'b-racket', range: 'b-target', boathouse: 'b-oars', velodrome: 'b-bike', gymhall: 'b-rings', stables: 'b-horse', pitch: 'b-ball', wall: 'b-climb',
  throws: 'b-disc', jumps: 'b-jump', straight: 'b-run', lanes: 'b-swim', piste: 'b-swords', ring: 'b-gloves', mats: 'b-mat', stand: 'b-stand', academy: 'b-school',
  dorm: 'bed', canteen: 'b-food', clinic: 'hurt', lab: 'b-atom', scouts: 'b-scout', press: 'b-press', museum: 'world', garden: 'flower', tree: 'tree', hedge: 'hedge', flowers: 'flower', bench: 'bench', lamp: 'lamp', flags: 'flag', fountain: 'b-swim', pond: 'b-swim', statue: 'star',
};
