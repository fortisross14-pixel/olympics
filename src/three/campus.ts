import * as THREE from 'three';
import { sharp, shadows, tune } from './quality';
import { BUILDINGS, LAND } from '../data/buildings';
import { country } from '../data/countries';
import { SPORTS, type BuildingId, type SportId } from '../data/sports';
import { canPlace } from '../sim/game';
import { sizeOf } from '../sim/athletes';
import { clamp, lerp, rng } from '../sim/rng';
import type { Athlete, Building, Game } from '../sim/types';
import { decYear, monthOf, yearOf } from '../sim/world';
import { pose, type Pose } from './anim';
import { buildPerson, disposePerson, type Outfit, type Rig } from './body';
import { makeBuilding, ovalAt, type Spot, type Style } from './buildings';
import { surface } from './geo';
import { Kit, TILE, glassMat, shade, solidMat } from './kit';
import { makeLook } from './look';
import { equip, makeBoat, type Prop } from './props';

export const natStyle = (nat: string): { main: string; trim: string } => { const c = country(nat); return { main: c.main, trim: c.trim }; };
export function wearFor(a: { sport: SportId; sex: 'M' | 'W' }, nat: string, year: number, outfit?: Outfit) { const c = natStyle(nat); return { outfit: outfit ?? (SPORTS[a.sport].outfit as Outfit), main: c.main, trim: c.trim, year }; }
export const lookOf = (seed: number, sex: 'M' | 'W', nat: string, age: number, year: number, sport?: SportId) => makeLook(seed, sex, country(nat).mix, age, year, sport ? SPORTS[sport].bulk : 0);

interface Actor { id: number; rig: Rig; ry: number; x: number; y: number; z: number; mode: 'train' | 'walk' | 'rest'; spot: Spot | null; home: number; clock: number; path: Array<[number, number]>; prop: Prop | null; phase: number; key: string; after: 'train' | 'rest'; mate?: Rig; boat?: ReturnType<typeof makeBoat>; restPose: Pose }
interface Placed { b: Building; key: string; group: THREE.Group; spots: Spot[]; pop: number }
export interface GhostInfo { ok: boolean; why: string | null; helps: string[]; sx: number; sy: number }
export interface CampusEvents { pick: (kind: 'building' | 'athlete' | 'none', id: number) => void; ghost: (i: GhostInfo | null) => void; place: (x: number, z: number, r: 0 | 1) => void; cancel: () => void; hover: (h: { text: string; sx: number; sy: number } | null) => void }

const GREEN = new THREE.Color('#ffffff');
export class Campus {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1.6, 1, 900); renderer: THREE.WebGLRenderer;
  private tgt = new THREE.Vector3(36, 0, 34); private yaw = 0.42; private pitch = 0.72; private dist = 104;
  private goal = { tgt: new THREE.Vector3(36, 0, 34), yaw: 0.42, pitch: 0.72, dist: 104 };
  private world = new THREE.Group(); private land = new THREE.Group(); private placed = new Map<number, Placed>(); private actors = new Map<number, Actor>();
  private ground!: THREE.Mesh; private groundTex!: THREE.CanvasTexture; private groundCv = document.createElement('canvas');
  private sun = new THREE.DirectionalLight('#fff0d8', 3); private hemi = new THREE.HemisphereLight('#eaf4ff', '#93a06c', 1.55);
  private ghost: { id: BuildingId; r: 0 | 1; move?: number; group: THREE.Group; plate: THREE.Mesh; x: number; z: number } | null = null;
  private grid: THREE.LineSegments | null = null; private ring: THREE.Mesh; private pads: THREE.Group = new THREE.Group();
  private keys = new Set<string>(); private pathGrid: Uint8Array = new Uint8Array(0); private landKey = ''; private treeMat!: THREE.MeshStandardMaterial; private grassMat!: THREE.MeshStandardMaterial;
  private sel: { kind: 'building' | 'athlete'; id: number } | null = null; private t = 0; private off: Array<() => void> = []; private sail: THREE.Group[] = [];
  paused = false; g!: Game; private groundKey = '';

  constructor(private canvas: HTMLCanvasElement, private ev: CampusEvents) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const r = this.renderer; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.06; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(sharp());
    this.scene.background = new THREE.Color('#bfe0ee'); this.scene.fog = new THREE.Fog('#bfe0ee', 190, 460);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.world, this.land, this.sun, this.sun.target, this.hemi, this.pads);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd75a', transparent: true, opacity: 0.95, depthWrite: false })); this.ring.visible = false; this.scene.add(this.ring);
    this.listen();
  }

  // ---------- input ----------
  private listen(): void {
    const c = this.canvas; let drag: { x: number; y: number; b: number; moved: boolean } | null = null;
    const on = <K extends string>(t: EventTarget, n: K, f: (e: any) => void, o?: AddEventListenerOptions) => { t.addEventListener(n, f, o); this.off.push(() => t.removeEventListener(n, f, o)); };
    // two fingers: pinch to zoom, twist to turn, slide up or down to tilt
    const fingers = new Map<number, { x: number; y: number }>(); let pinch: { d: number; a: number; y: number } | null = null, multi = false;
    const shape = () => { const [p, q] = [...fingers.values()]; return { d: Math.hypot(p.x - q.x, p.y - q.y), a: Math.atan2(q.y - p.y, q.x - p.x), y: (p.y + q.y) / 2 }; };
    const lift = (e: PointerEvent) => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; if (!fingers.size) multi = false; };
    on(c, 'pointerdown', (e: PointerEvent) => { if (e.pointerType === 'touch') { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { multi = true; drag = null; pinch = shape(); return; } if (multi) return; } drag = { x: e.clientX, y: e.clientY, b: e.button, moved: false }; c.setPointerCapture(e.pointerId); });
    on(c, 'pointercancel', (e: PointerEvent) => { lift(e); drag = null; });
    on(c, 'pointermove', (e: PointerEvent) => {
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size === 2) { const s = shape(); let da = s.a - pinch.a; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; this.goal.dist = clamp((this.goal.dist * pinch.d) / Math.max(20, s.d), 16, 190); this.goal.yaw += da; this.goal.pitch = clamp(this.goal.pitch + (s.y - pinch.y) * 0.004, 0.28, 1.35); this.pan(0, 0); pinch = s; return; }
      if (multi) return;
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 11 : 5)) return;
        drag.moved = true; drag.x = e.clientX; drag.y = e.clientY;
        if (drag.b === 0) { const k = (this.dist * 0.56) / c.clientHeight, s = Math.sin(this.goal.yaw), q = Math.cos(this.goal.yaw); this.pan(-(dx * q + (dy / Math.sin(this.goal.pitch)) * s) * k, (dx * s - (dy / Math.sin(this.goal.pitch)) * q) * k); this.tgt.copy(this.goal.tgt); }
        else { this.goal.yaw -= dx * 0.006; this.goal.pitch = clamp(this.goal.pitch + dy * 0.005, 0.28, 1.35); }
      } else if (e.pointerType !== 'touch') this.moveGhost(e.clientX, e.clientY);
    });
    on(c, 'pointerup', (e: PointerEvent) => {
      const was = multi, d = drag; lift(e); drag = null; if (was || !d || d.moved) return;
      if (this.ghost) { if (d.b === 2) return this.ev.cancel(); this.moveGhost(e.clientX, e.clientY); if (e.pointerType === 'touch') return; const g = this.ghost; this.ev.place(g.x, g.z, g.r); return; }
      if (d.b !== 0) return;
      const p = this.pickAt(e.clientX, e.clientY); this.ev.pick(p?.kind ?? 'none', p?.id ?? 0);
    });
    on(c, 'pointerleave', () => this.ev.hover(null));
    on(c, 'wheel', (e: WheelEvent) => { e.preventDefault(); const f = Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), nd = clamp(this.goal.dist * f, 16, 190); const p = this.groundAt(e.clientX, e.clientY); if (p) this.goal.tgt.lerp(p, clamp(1 - nd / this.goal.dist, -0.2, 0.25)); this.goal.dist = nd; this.pan(0, 0); }, { passive: false });
    on(c, 'contextmenu', (e: Event) => e.preventDefault());
    const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '');
    on(window, 'keydown', (e: KeyboardEvent) => { if (typing() || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase(); this.keys.add(k); if (k === 'r' && this.ghost) this.turnGhost(); });
    on(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase())); on(window, 'blur', () => this.keys.clear());
  }
  private pan(dx: number, dz: number): void { const L = LAND[this.g?.land ?? 0]; this.goal.tgt.x = clamp(this.goal.tgt.x + dx, -4, L.w * TILE + 4); this.goal.tgt.z = clamp(this.goal.tgt.z + dz, -14, L.d * TILE + 4); this.goal.tgt.y = 0; }
  private ray(cx: number, cy: number): THREE.Raycaster { const b = this.canvas.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), this.cam); return r; }
  private groundAt(cx: number, cy: number): THREE.Vector3 | null { return this.ray(cx, cy).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()); }
  private pickAt(cx: number, cy: number): { kind: 'building' | 'athlete'; id: number } | null {
    const b = this.canvas.getBoundingClientRect(), v = new THREE.Vector3(); let best = matchMedia('(pointer: coarse)').matches ? 34 : 26, id = 0;
    for (const a of this.actors.values()) { v.set(a.x, a.y + 1.1, a.z).project(this.cam); const sx = b.left + ((v.x + 1) / 2) * b.width, sy = b.top + ((1 - v.y) / 2) * b.height, d = Math.hypot(sx - cx, sy - cy); if (d < best) { best = d; id = a.id; } }
    if (id) return { kind: 'athlete', id };
    const hit = this.ray(cx, cy).intersectObjects([...this.placed.values()].map((p) => p.group), true)[0];
    if (hit) for (const p of this.placed.values()) { let o: THREE.Object3D | null = hit.object; while (o) { if (o === p.group) return { kind: 'building', id: p.b.id }; o = o.parent; } }
    const q = this.groundAt(cx, cy); if (q) { const tx = Math.floor(q.x / TILE), tz = Math.floor(q.z / TILE); for (const p of this.placed.values()) { const s = sizeOf(p.b); if (tx >= p.b.x && tx < p.b.x + s.w && tz >= p.b.z && tz < p.b.z + s.d) return { kind: 'building', id: p.b.id }; } }
    return null;
  }

  // ---------- placing ----------
  startGhost(id: BuildingId, move?: number, r: 0 | 1 = 0): void {
    this.stopGhost(); const st = this.style(1), g = makeBuilding(id, Math.max(1, move ? this.g.buildings.find((b) => b.id === move)?.lv ?? 1 : 1), 0, st).group;
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = (m.material as THREE.MeshStandardMaterial).clone(); const q = m.material as THREE.MeshStandardMaterial; q.transparent = true; q.opacity = 0.78; m.castShadow = false; } });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5fd08a', transparent: true, opacity: 0.45, depthWrite: false }));
    this.scene.add(g, plate); this.ghost = { id, r, move, group: g, plate, x: -9, z: -9 }; if (move) { const p = this.placed.get(move); if (p) p.group.visible = false; }
    const L = LAND[this.g.land], pts: number[] = []; for (let x = 0; x <= L.w; x++) pts.push(x * TILE, 0.16, 0, x * TILE, 0.16, L.d * TILE); for (let z = 0; z <= L.d; z++) pts.push(0, 0.16, z * TILE, L.w * TILE, 0.16, z * TILE);
    this.grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 })); this.scene.add(this.grid);
    const b = this.canvas.getBoundingClientRect(); this.moveGhost(b.left + b.width / 2, b.top + b.height / 2);
  }
  /** The confirm button for fingers: a tap only moves the plan. */
  confirmGhost(): void { const g = this.ghost; if (g) this.ev.place(g.x, g.z, g.r); }
  turnGhost(): void { if (this.ghost && !BUILDINGS[this.ghost.id].lake) { this.ghost.r = this.ghost.r ? 0 : 1; this.updateGhost(); } }
  stopGhost(): void { const g = this.ghost; if (!g) return; g.group.removeFromParent(); g.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); g.plate.removeFromParent(); this.grid?.removeFromParent(); this.grid = null; if (g.move) { const p = this.placed.get(g.move); if (p) p.group.visible = true; } this.ghost = null; this.pads.clear(); this.ev.ghost(null); }
  private moveGhost(cx: number, cy: number): void {
    if (!this.ghost) { const p = this.pickAt(cx, cy); if (p?.kind === 'athlete') { const a = this.g.athletes.find((x) => x.id === p.id); this.ev.hover(a ? { text: `${a.name}, ${SPORTS[a.sport].name.toLowerCase()}`, sx: cx, sy: cy } : null); } else if (p) { const b = this.g.buildings.find((x) => x.id === p.id); this.ev.hover(b ? { text: `${BUILDINGS[b.b].name}${BUILDINGS[b.b].max > 1 && b.lv ? `, level ${b.lv}` : ''}`, sx: cx, sy: cy } : null); } else this.ev.hover(null); this.canvas.style.cursor = p ? 'pointer' : 'grab'; return; }
    const q = this.groundAt(cx, cy); if (!q) return; const d = BUILDINGS[this.ghost.id], w = this.ghost.r ? d.d : d.w, h = this.ghost.r ? d.w : d.d, L = LAND[this.g.land];
    this.ghost.x = clamp(Math.round(q.x / TILE - w / 2), 0, L.w - w); this.ghost.z = d.lake ? 0 : clamp(Math.round(q.z / TILE - h / 2), 0, L.d - h); this.canvas.style.cursor = 'crosshair'; this.updateGhost();
  }
  private updateGhost(): void {
    const g = this.ghost!, d = BUILDINGS[g.id], w = g.r ? d.d : d.w, h = g.r ? d.w : d.d, cx = (g.x + w / 2) * TILE, cz = (g.z + h / 2) * TILE;
    g.group.position.set(cx, 0.05, cz); g.group.rotation.y = g.r ? Math.PI / 2 : 0; g.plate.position.set(cx, 0.18, cz); g.plate.scale.set(w * TILE, 1, h * TILE);
    const why = canPlace(this.g, g.id, g.x, g.z, g.r, g.move); (g.plate.material as THREE.MeshBasicMaterial).color.set(why ? '#e0523a' : '#5fd08a');
    // show who gains from standing next to whom
    this.pads.clear(); const helps: string[] = [], support = ['canteen', 'clinic', 'lab', 'garden'];
    if (!why) for (const o of this.g.buildings) {
      if (o.id === g.move) continue; const s = sizeOf(o), od = BUILDINGS[o.b], gx = Math.max(o.x - (g.x + w), g.x - (o.x + s.w)), gz = Math.max(o.z - (g.z + h), g.z - (o.z + s.d));
      if (Math.max(gx, gz) > 1) continue;
      if ((support.includes(g.id) && od.sports) || (d.sports && support.includes(o.b))) { helps.push(od.name); const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w * TILE, s.d * TILE).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd75a', transparent: true, opacity: 0.42, depthWrite: false })); m.position.set((o.x + s.w / 2) * TILE, 0.3, (o.z + s.d / 2) * TILE); this.pads.add(m); }
    }
    const v = new THREE.Vector3(cx, 7, cz).project(this.cam), b = this.canvas.getBoundingClientRect(); this.ev.ghost({ ok: !why, why, helps, sx: b.left + ((v.x + 1) / 2) * b.width, sy: b.top + ((1 - v.y) / 2) * b.height });
  }

  // ---------- keeping the scene in step with the game ----------
  private style(seed: number): Style { const n = natStyle(this.g.nat); const pale = new THREE.Color(n.main).getHSL({ h: 0, s: 0, l: 0 }).l > 0.8; return { accent: pale ? n.trim : n.main, trim: pale ? '#d9b44a' : n.trim, seed }; }
  sync(g: Game): void {
    if (this.g && (this.g.nat !== g.nat || this.g.seed !== g.seed)) { for (const p of this.placed.values()) this.drop(p); this.placed.clear(); for (const a of this.actors.values()) this.dropActor(a); this.actors.clear(); this.landKey = ''; }
    this.g = g; const lk = `${g.land}|${Math.floor((yearOf(g) - 1893) / 12)}`; if (lk !== this.landKey) { this.landKey = lk; this.makeLand(); this.groundKey = ''; }
    const seen = new Set<number>();
    for (const b of g.buildings) {
      seen.add(b.id); const key = `${b.b}${b.lv}${b.wip > 0}${b.x},${b.z},${b.r}${b.who?.seed ?? ''}`, old = this.placed.get(b.id); if (old?.key === key) continue;
      const lvUp = old && old.b.lv !== undefined && old.key.replace(/true|false/, '') !== key.replace(/true|false/, ''); if (old) this.drop(old);
      const st = this.style(b.id), m = makeBuilding(b.b, b.lv, b.wip, st), s = sizeOf(b); if (b.who) m.group.add(this.bronze(b.who));
      m.group.position.set((b.x + s.w / 2) * TILE, 0.04, (b.z + s.d / 2) * TILE); m.group.rotation.y = b.r ? Math.PI / 2 : 0; this.world.add(m.group); this.placed.set(b.id, { b, key, group: m.group, spots: m.spots, pop: lvUp || !old ? 0 : 1 });
      for (const a of this.actors.values()) if (a.home === b.id) a.key = '';
    }
    for (const [id, p] of this.placed) if (!seen.has(id)) { this.drop(p); this.placed.delete(id); }
    const gk = g.buildings.map((b) => `${b.b}${b.x},${b.z}${b.r}`).join() + g.land; if (gk !== this.groundKey) { this.groundKey = gk; this.paintGround(); }
    this.syncPeople(); this.season();
  }
  private drop(p: Placed): void { p.group.removeFromParent(); p.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); }
  private bronze(w: NonNullable<Building['who']>): THREE.Group {
    const r = buildPerson(lookOf(w.seed, w.sex, this.g.nat, 26, w.year), { outfit: 'track', main: '#fff', trim: '#fff', year: w.year }, 1), mat = new THREE.MeshStandardMaterial({ color: '#a8743a', metalness: 0.65, roughness: 0.42 }); r.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = mat; }); pose(r, 'wave', 0.4); r.root.position.y = 2.2; r.root.scale.setScalar(1.5); const g = new THREE.Group(); g.add(r.root); return g;
  }
  private syncPeople(): void {
    const g = this.g, y = yearOf(g), idx: Record<number, number> = {}, want = new Set<number>();
    const list = [...g.athletes].filter((a) => !a.team).sort((a, b) => b.skill - a.skill).slice(0, 26);
    const team = g.athletes.find((a) => a.team); const all: Array<{ a: Athlete; id: number; coach?: boolean }> = list.map((a) => ({ a, id: a.id })); if (team) for (let i = 0; i < 3; i++) all.push({ a: { ...team, seed: team.seed + i * 13, inj: 0, load: 2, partner: undefined }, id: -team.id * 10 - i });
    const rowed = new Set<number>();
    for (const { a, id } of all) {
      if (rowed.has(id)) continue; const own0 = [...this.placed.values()].filter((p) => BUILDINGS[p.b.b].sports?.includes(a.sport) && p.b.lv > 0)[0], hall = !a.team && a.plan[0] >= 5 && !a.partner ? [...this.placed.values()].find((p) => p.b.b === 'gym' && p.b.lv > 0 && p.spots.some((s) => !s.sport || s.sport === 'weightlifting')) : undefined, home = hall ?? own0; want.add(id);
      if (a.sport === 'rowing' && a.partner) rowed.add(a.partner);
      const age = Math.floor((decYear(g) - a.born) / 3), n = home ? (idx[home.b.id] = (idx[home.b.id] ?? -1) + 1) : 0, own = home?.spots.filter((s) => !s.sport || s.sport === a.sport || (home === hall && s.sport === 'weightlifting')) ?? [], fit = home?.spots.filter((s) => s.sport === a.sport) ?? [], pool = fit.length ? [...fit, ...own.filter((s) => !s.sport)] : own;
      const spot = pool.length ? pool[(fit.length ? 0 : n) % pool.length] : null, key = `${a.sport}${age}${home?.b.id}${home?.b.lv}${home?.b.x},${home?.b.z}${n}${a.partner ?? ''}${Math.floor(y / 16)}`; let q = this.actors.get(id);
      if (q && q.key !== key) { this.dropActor(q); this.actors.delete(id); q = undefined; }
      if (!q) {
        const rig = buildPerson(lookOf(a.seed, a.sex, g.nat, Math.floor(decYear(g) - a.born), y, a.sport), wearFor(a, g.nat, y), 0); rig.root.scale.setScalar(1.28); this.world.add(rig.root);
        q = { id, rig, x: 0, y: 0, z: 0, ry: 0, mode: 'train', spot, home: home?.b.id ?? 0, clock: 18 + (id % 7) * 6, path: [], prop: null, phase: (id % 97) * 0.37, key, after: 'train', restPose: 'idle' };
        if (spot) { this.arm(q, a, y); const [x, yy, z, ry] = this.spotWorld(q, 0); q.x = x; q.y = yy; q.z = z; q.ry = ry; } else { const h = this.placed.values().next().value as Placed | undefined; q.x = h ? h.group.position.x + (id % 5) : 0; q.z = h ? h.group.position.z + 9 : 0; q.mode = 'rest'; }
        this.actors.set(id, q);
      }
      const still = a.inj > 0 || (a.load === 0 && !a.team); if (still && q.mode === 'train') this.send(q, 'rest'); if (!still && q.mode === 'rest' && q.clock > 50) q.clock = 3; if (still && q.mode === 'rest') q.clock = 99;
    }
    for (const [id, a] of this.actors) if (!want.has(id)) { this.dropActor(a); this.actors.delete(id); }
  }
  private arm(q: Actor, a: Athlete, y: number): void {
    const s = q.spot!, st = this.style(q.id); const lifting = this.placed.get(q.home)?.b.b === 'gym'; let kind = s.pose; if (!lifting) { if (a.sport === 'archery') kind = 'bow'; if (a.sport === 'rowing' && !a.partner) kind = 'stretch'; if (a.sport === 'triathlon') kind = 'swim'; }
    q.prop = kind === 'kick' && q.id % 2 ? null : equip(q.rig, kind, { color: st.accent, trim: st.trim, year: y, coat: a.horse?.coat ?? q.id % 5 });
    if (s.path === 'boat' && a.partner) { q.boat = makeBoat(st.accent, y); q.boat.g.scale.setScalar(1.2); this.world.add(q.boat.g); }
    if ((s.pair && s.sport === a.sport) || q.boat) { const p = q.boat ? this.g.athletes.find((x) => x.id === a.partner) : this.g.athletes.find((x) => x.id !== a.id && x.sport === a.sport); q.mate = buildPerson(p ? lookOf(p.seed, p.sex, this.g.nat, 26, y, p.sport) : lookOf(a.seed + 999, a.sex, this.g.nat, 30, y, a.sport), { ...wearFor(a, this.g.nat, y), main: q.boat ? st.accent : '#8a9098', trim: '#f4f6f0' }, 0); q.mate.root.scale.setScalar(q.boat ? 1.05 : 1.28); this.world.add(q.mate.root); if (a.sport === 'fencing') equip(q.mate, 'fence', { color: '#888', trim: '#fff', year: y }); }
    q.phase = (q.id % 97) * 0.37; (q as Actor & { kind?: Pose }).kind = kind;
  }
  private dropActor(q: Actor): void { q.prop?.dispose(); disposePerson(q.rig); if (q.mate) disposePerson(q.mate); if (q.boat) { q.boat.g.removeFromParent(); q.boat.g.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); } }
  /** World position of an actor's training spot at a moment. */
  private spotWorld(q: Actor, t: number): [number, number, number, number, number?] {
    const p = this.placed.get(q.home), s = q.spot; if (!p || !s) return [q.x, 0, q.z, q.ry]; let lx = s.x, lz = s.z, ry = s.ry, y = s.y ?? 0, tilt = 0; const f = q.phase;
    if (s.path === 'oval') { const lane = 4.7 + 0.45 + (q.id % 5) * 0.72, sp = 5.2; const L = 4 * 8.4 + 2 * Math.PI * lane, u = ((t * sp) / L + f * 0.61) % 1, [a, b, c] = ovalAt(u, 8.4, lane); lx = a; lz = b + s.z; ry = Math.PI / 2 + c; }
    else if (s.path === 'bank') { const v = 0.32 + (q.id % 3) * 0.16, r = 3.6 + 3.3 * v, L = 28 + 2 * Math.PI * r, u = ((t * 9) / L + f * 0.61) % 1, [a, b, c] = ovalAt(u, 7, r), k = clamp((Math.abs(a) - 3) / 6, 0, 1); lx = a; lz = b; ry = Math.PI / 2 + c; y = 0.16 + v * v * (0.6 + k * 1.5); tilt = 0.12 + k * 0.38; }
    else if (s.path === 'lane' && s.pose === 'swim') { const W = 17, c = ((t * 1.7 + f * 9) % (W * 2)), back = c > W; lx = back ? W / 2 - (c - W) : -W / 2 + c; ry = back ? -Math.PI / 2 : Math.PI / 2; }
    else if (s.path === 'paddock') { const a = -(t * 0.42 + f * 2); lx = Math.cos(a) * 8.6; lz = 2.6 + Math.sin(a) * 3; ry = Math.atan2(Math.sin(a) * 8.6, -Math.cos(a) * 3); }
    else if (s.path === 'boat') { const c = (t * 0.045 + f * 0.2) % 1, a = c * Math.PI * 2; lx = Math.cos(a) * 24; lz = s.z - 9 - Math.sin(a) * 7; ry = Math.atan2(-Math.sin(a) * 24, -Math.cos(a) * 7); }
    else if (s.pose === 'jog') { const a = t * 0.5 + f; lx = s.x + Math.cos(a) * 4; lz = s.z + Math.sin(a) * 2.6; ry = Math.atan2(-Math.sin(a) * 4, Math.cos(a) * 2.6); }
    const c = Math.cos(p.group.rotation.y), n = Math.sin(p.group.rotation.y); return [p.group.position.x + lx * c + lz * n, y + 0.04, p.group.position.z - lx * n + lz * c, ry + p.group.rotation.y, tilt];
  }
  private send(q: Actor, to: 'train' | 'rest'): void {
    const g = this.g; let gx: number, gz: number; q.prop && (q.prop.obj.visible = false); if (q.mate) q.mate.root.visible = false; if (q.boat) q.boat.g.visible = false;
    if (q.y > 2 || q.spot?.path === 'boat') { const p = this.placed.get(q.home); if (p) { q.x = p.group.position.x; q.z = p.group.position.z + (sizeOf(p.b).d / 2) * TILE + 1; } }
    if (to === 'rest') { const opts = g.buildings.filter((b) => ['canteen', 'dorm', 'garden', 'hq', 'museum'].includes(b.b) && b.lv > 0), b = opts[(q.id + Math.floor(this.t / 40)) % Math.max(1, opts.length)]; if (!b) return; const s = sizeOf(b); gx = (b.x + s.w / 2) * TILE + ((q.id % 5) - 2) * 1.1; gz = (b.z + s.d) * TILE + 0.8 - (b.b === 'garden' ? 3.4 : 0); q.restPose = q.id % 3 === 0 ? 'stretch' : 'idle'; }
    else { const w = this.spotWorld(q, this.t); gx = w[0]; gz = w[2]; if (q.spot?.path === 'boat') { const p = this.placed.get(q.home)!; gx = p.group.position.x + 4; gz = 2; } }
    q.path = this.route(q.x, q.z, gx, gz); q.mode = 'walk'; q.after = to;
  }
  private route(x0: number, z0: number, x1: number, z1: number): Array<[number, number]> {
    const L = LAND[this.g.land], W = L.w, D = L.d, id = (x: number, z: number) => clamp(Math.floor(z / TILE), 0, D - 1) * W + clamp(Math.floor(x / TILE), 0, W - 1), a = id(x0, z0), b = id(x1, z1), dist = new Float32Array(W * D).fill(1e9), prev = new Int32Array(W * D).fill(-1), open = [a]; dist[a] = 0;
    while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[k]]) k = i; const c = open.splice(k, 1)[0]; if (c === b) break; const cx = c % W, cz = Math.floor(c / W); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue; const n = nz * W + nx, w = this.pathGrid[n] === 1 ? 14 : this.pathGrid[n] === 2 ? 1 : 2; if (dist[c] + w < dist[n]) { if (dist[n] > 1e8) open.push(n); dist[n] = dist[c] + w; prev[n] = c; } } }
    const out: Array<[number, number]> = [[x1, z1]]; for (let c = prev[b]; c >= 0 && c !== a; c = prev[c]) out.unshift([((c % W) + 0.5) * TILE, (Math.floor(c / W) + 0.5) * TILE]); return out;
  }

  // ---------- land ----------
  private makeLand(): void {
    this.land.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); this.land.clear(); this.sail = [];
    const L = LAND[this.g.land], W = L.w * TILE, D = L.d * TILE, r = rng(77), y = yearOf(this.g);
    this.grassMat ??= new THREE.MeshStandardMaterial({ color: '#8fb865', roughness: 1 }); this.treeMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const far = surface(60, 44, (u, v, o) => { const x = -420 + u * (W + 840), z = v * (D + 420); const dx = Math.max(0, -x - 26, x - W - 26), dz = Math.max(0, z - D - 26), d = Math.hypot(dx, dz), h = clamp(d / 190, 0, 1) ** 1.5; o.set(x, -0.06 + h * (18 + 9 * Math.sin(x * 0.021) + 7 * Math.cos(z * 0.027 + x * 0.011)), z); }, undefined, false);
    far.deleteAttribute('color'); const f = new THREE.Mesh(far, this.grassMat); f.receiveShadow = true; this.land.add(f);
    // lake and the far shore
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(W + 840, 150).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5aa9c6', roughness: 0.16, metalness: 0.15 })); lake.position.set(W / 2, -0.55, -75); lake.receiveShadow = true; this.land.add(lake);
    const shore = new Kit(); shore.box(W / 2, -1.2, -0.5, W + 840, 1.2, 1.6, '#d9c89c').box(W / 2, -1.2, -112.6, W + 840, 1.3, 2.4, '#d9c89c'); for (let i = 0; i < 90; i++) { const x = -60 + r() * (W + 120); shore.ball(x, -0.45, -1.4 - r() * 1.2, 0.35 + r() * 0.5, r() < 0.5 ? '#b9b2a2' : '#a59d8c', 0.6, 7); if (r() < 0.6) for (let j = 0; j < 4; j++) shore.rod([x + 1 + r(), -0.5, -1.8 - r()], [x + 1 + r(), 0.6 + r() * 0.5, -1.9 - r()], 0.03, '#7d9a4a', 4); } this.land.add(shore.build());
    const hills = surface(60, 10, (u, v, o) => { const x = W + 420 - u * (W + 840); o.set(x, -1 + Math.sin(v * Math.PI * 0.5) * (22 + 13 * Math.sin(x * 0.017 + 1) + 8 * Math.sin(x * 0.043)), -112 - v * 116); }, (p) => new THREE.Color(p.y > 30 ? '#7f9a78' : '#7fa562'), false); hills.computeVertexNormals(); const hm = new THREE.Mesh(hills, solidMat); hm.receiveShadow = true; this.land.add(hm);
    // the town across the water grows with the century
    const town = new Kit(), n = 10 + Math.floor((y - 1893) / 3.2), roofs = ['#b9583e', '#a9523a', '#8c5a44', '#6f7f86'], walls = ['#efe2c8', '#e6cfa8', '#f3ecdd', '#d9b99a']; const q = rng(5);
    for (let i = 0; i < n; i++) { const x = W / 2 + (q() - 0.5) * (70 + n * 2.6), z = -122 - q() * 14, s = 3 + q() * 2.6, h = y > 1960 && q() < (y - 1950) / 190 ? 9 + q() * 13 : 3 + q() * 2.5, base = 1 + (-118 - z) * 0.32; if (h > 8) { town.box(x, base - 3, z, s, h + 3, s, q() < 0.5 ? '#e9ecec' : '#c9d3d6'); for (let k = 1; k < h / 1.6; k++) town.box(x, base + k * 1.6, z + 0.05, s + 0.1, 0.55, s, '#6f98aa'); } else town.box(x, base - 3, z, s, h + 3, s, walls[Math.floor(q() * 4)]).hip(x, base + h, z, s, 1.7, s, roofs[Math.floor(q() * 4)], '#8a4a34', 0.3); }
    town.box(W / 2 + 14, 0, -128, 4, 14, 4, '#f0e6cf').hip(W / 2 + 14, 14, -128, 4, 8, 4, '#5f8270', '#527363', 0.3); this.land.add(town.build(false));
    // trees
    const kinds = [(k: Kit) => k.tree(0, 0, 1.5, 'round', '#6c9c48'), (k: Kit) => k.tree(0, 0, 1.6, 'pine', '#4e7f52'), (k: Kit) => k.tree(0, 0, 1.7, 'poplar', '#7aa650')], spots: Array<Array<[number, number, number]>> = [[], [], []];
    for (let i = 0; i < 620; i++) { const side = r(); let x: number, z: number; if (side < 0.3) { x = -8 - r() ** 1.4 * 130; z = 2 + r() * (D + 60); } else if (side < 0.6) { x = W + 8 + r() ** 1.4 * 130; z = 2 + r() * (D + 60); } else if (side < 0.82) { x = -60 + r() * (W + 120); z = D + 9 + r() ** 1.3 * 90; } else { x = -130 + r() * (W + 260); z = -124 - r() * 60; if (Math.abs(x - W / 2) < 60) continue; } if (z > 0 && (x > W ? x - W : -x) < 0 && z < D + 8) continue; const h = z < 0 ? 1 + Math.sin(clamp((-118 - z) / 110, 0, 1) * 1.57) * 22 : (() => { const dx = Math.max(0, -x - 26, x - W - 26), dz = Math.max(0, z - D - 26), d = clamp(Math.hypot(dx, dz) / 190, 0, 1) ** 1.5; return d * (18 + 9 * Math.sin(x * 0.021) + 7 * Math.cos(z * 0.027 + x * 0.011)); })(); spots[Math.floor(r() * 2.6)].push([x, h - 0.1, z]); }
    const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(); kinds.forEach((mk, i) => { const k = new Kit(); mk(k); const src = k.build(), geo = (src.children[0] as THREE.Mesh).geometry, im = new THREE.InstancedMesh(geo, this.treeMat, spots[i].length); spots[i].forEach(([x, h, z], j) => { const s = 0.8 + r() * 0.7; m4.compose(new THREE.Vector3(x, h, z), qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.3), new THREE.Vector3(s, s * (0.9 + r() * 0.3), s)); im.setMatrixAt(j, m4); im.setColorAt(j, new THREE.Color().setHSL(0.1, 0.05 * r(), 0.86 + r() * 0.14)); }); im.castShadow = true; im.receiveShadow = true; this.land.add(im); });
    // boundary, gate and road
    const e = new Kit(); const hedge = (x: number, z: number, w: number, d: number) => e.box(x, 0, z, w, 1, d, '#5c8a45').box(x, 0.95, z, w * 0.99, 0.12, d * 0.8, '#6d9c50'); hedge(-1.4, D / 2, 0.9, D + 2.8); hedge(W + 1.4, D / 2, 0.9, D + 2.8); hedge(W * 0.25 - 2.4, D + 1.4, W * 0.5 - 3.4, 0.9); hedge(W * 0.75 + 2.4, D + 1.4, W * 0.5 - 3.4, 0.9);
    const st = this.style(1); for (const s of [-1, 1]) e.box(W / 2 + s * 3.6, 0, D + 1.4, 1.1, 3.3, 1.1, '#efe2c8').box(W / 2 + s * 3.6, 3.3, D + 1.4, 1.4, 0.3, 1.4, '#d8c9a8').ball(W / 2 + s * 3.6, 3.95, D + 1.4, 0.42, '#d8b24a'); e.box(W / 2, 3.9, D + 1.4, 7, 0.8, 0.24, st.accent).box(W / 2, 4.75, D + 1.4, 7.4, 0.14, 0.34, '#d8b24a'); e.box(W / 2, -0.05, D + 60, 6, 0.1, 118, '#d6c49a'); this.land.add(e.build());
    for (let i = 0; i < 4; i++) { const k = new Kit(); k.raw(surface(10, 8, (u, v, o) => { const a = Math.PI + u * Math.PI; o.set(-Math.cos(a) * 0.9 * Math.sin(v * Math.PI) ** 0.5, 0.5 + Math.sin(a) * 0.7, (v - 0.5) * 5); }, () => new THREE.Color('#f4f0e4'), false)).box(0, 0.35, 0, 1.4, 0.1, 3.6, '#b98f62').rod([0, 0.3, 0.3], [0, 6, 0.3], 0.06, '#a9784d'); const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(2.3, 0), new THREE.Vector2(0, 4.6)]); for (const f2 of [0, 1]) { const sg = new THREE.ShapeGeometry(sh); sg.rotateY(f2 ? Math.PI / 2 : Math.PI / 2); if (f2) { const ix = sg.index!; for (let j = 0; j < ix.count; j += 3) { const a = ix.getX(j); ix.setX(j, ix.getX(j + 1)); ix.setX(j + 1, a); } sg.computeVertexNormals(); } sg.translate(0, 1.1, 0.2); k.add(sg, ['#ffffff', st.accent, '#f0d9a0', '#ffffff'][i]); } const b = k.build(); b.position.set(-30 + i * 46, -0.6, -48 - i * 13); this.land.add(b); this.sail.push(b); }
    // the grounds
    if (this.ground) { this.ground.removeFromParent(); this.ground.geometry.dispose(); this.groundTex.dispose(); }
    this.groundCv.width = L.w * 56; this.groundCv.height = L.d * 56; this.groundTex = new THREE.CanvasTexture(this.groundCv); this.groundTex.colorSpace = THREE.SRGBColorSpace; this.groundTex.anisotropy = 8;
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.groundTex, roughness: 1 })); this.ground.position.set(W / 2, 0.02, D / 2); this.ground.receiveShadow = true; this.scene.add(this.ground);
  }
  private paintGround(): void {
    const L = LAND[this.g.land], P = 56, c = this.groundCv.getContext('2d')!, r = rng(3), W = L.w, D = L.d; c.fillStyle = '#8fb865'; c.fillRect(0, 0, W * P, D * P);
    for (let i = 0; i < W * D * 5; i++) { c.fillStyle = r() < 0.5 ? 'rgba(120,160,80,.12)' : 'rgba(170,205,120,.13)'; c.beginPath(); c.ellipse(r() * W * P, r() * D * P, 10 + r() * 46, 6 + r() * 26, r() * 3, 0, 7); c.fill(); }
    const grid = (this.pathGrid = new Uint8Array(W * D)); for (const b of this.g.buildings) { const s = sizeOf(b); for (let z = b.z; z < b.z + s.d; z++) for (let x = b.x; x < b.x + s.w; x++) if (z < D && x < W) grid[z * W + x] = 1; }
    // gravel paths from the gate to every front door
    const lines: Array<Array<[number, number]>> = [], gate: [number, number] = [(W / 2) * TILE, (D - 0.5) * TILE]; const order = [...this.g.buildings].filter((b) => BUILDINGS[b.b].group !== 'looks' || b.b === 'garden' || b.b === 'statue').sort((a, b) => b.z - a.z);
    for (const b of order) { const s = sizeOf(b), doors: Array<[number, number, number]> = [[b.x + s.w / 2, b.z + s.d + 0.5, 0], [b.x + s.w + 0.5, b.z + s.d / 2, 1], [b.x - 0.5, b.z + s.d / 2, 1.2], [b.x + s.w / 2, b.z - 0.5, 1.4]]; const d = doors.filter(([x, z]) => x > 0 && z > 0 && x < W && z < D && grid[Math.floor(z) * W + Math.floor(x)] !== 1).sort((p, q) => p[2] - q[2])[0]; if (!d) continue; const way = this.route(gate[0], gate[1], d[0] * TILE, d[1] * TILE); let prev = gate; const line: Array<[number, number]> = [gate]; for (const [x, z] of way) { line.push([x, z]); const t = Math.floor(z / TILE) * W + Math.floor(x / TILE); if (grid[t] === 0) grid[t] = 2; prev = [x, z]; } void prev; const dx = clamp(d[0], b.x + 0.4, b.x + s.w - 0.4), dz = clamp(d[1], b.z + 0.2, b.z + s.d - 0.2); line.push([dx * TILE, dz * TILE]); lines.push(line); }
    c.lineCap = 'round'; c.lineJoin = 'round'; for (const [w, col] of [[2.5, 'rgba(116,146,78,.9)'], [2.1, '#d9c79c'], [1.6, '#e3d3ac']] as const) { c.strokeStyle = col; c.lineWidth = (w / TILE) * P; for (const l of lines) { c.beginPath(); l.forEach(([x, z], i) => { const px = (x / TILE) * P, pz = (z / TILE) * P; if (i === 0) c.moveTo(px, pz); else if (i < l.length - 1) { const [nx, nz] = l[i + 1]; c.arcTo(px, pz, (nx / TILE) * P, (nz / TILE) * P, P * 0.3); } else c.lineTo(px, pz); }); c.stroke(); } }
    for (const l of lines) for (const [x, z] of l) for (let i = 0; i < 6; i++) { c.fillStyle = r() < 0.5 ? 'rgba(180,155,105,.5)' : 'rgba(250,240,210,.6)'; c.fillRect((x / TILE) * P + (r() - 0.5) * 16, (z / TILE) * P + (r() - 0.5) * 16, 2, 2); }
    this.groundTex.needsUpdate = true;
  }
  private season(): void {
    const m = monthOf(this.g) + 0.5, warm = Math.cos(((m - 6.5) / 12) * Math.PI * 2) * 0.5 + 0.5, aut = Math.exp(-(((m - 10) / 1.5) ** 2)), g = new THREE.Color('#c3bc8a').lerp(new THREE.Color('#8fb865'), clamp(warm * 1.7, 0, 1)); this.grassMat.color.copy(g); (this.ground.material as THREE.MeshStandardMaterial).color.copy(new THREE.Color('#e9dfc4').lerp(GREEN, clamp(warm * 1.7, 0, 1)));
    this.treeMat.color.set('#ffffff').lerp(new THREE.Color('#ffb060'), aut * 0.85).lerp(new THREE.Color('#d9c9b0'), (1 - warm) * 0.35); this.sun.color.set('#fff2dc').lerp(new THREE.Color('#ffd9a8'), 1 - warm); this.sun.intensity = lerp(2.5, 3.1, warm);
  }

  // ---------- focus ----------
  select(s: { kind: 'building' | 'athlete'; id: number } | null): void { this.sel = s; if (s?.kind === 'building') { const p = this.placed.get(s.id); if (p) this.goal.tgt.set(p.group.position.x, 0, p.group.position.z); } }
  look(id: BuildingId): void { const p = [...this.placed.values()].find((x) => x.b.b === id); if (p) { this.goal.tgt.set(p.group.position.x, 0, p.group.position.z); this.goal.dist = 58; } }
  view(o: { x?: number; z?: number; dist?: number; yaw?: number; pitch?: number }, snap = false): void { if (o.x !== undefined) this.goal.tgt.x = o.x; if (o.z !== undefined) this.goal.tgt.z = o.z; Object.assign(this.goal, { dist: o.dist ?? this.goal.dist, yaw: o.yaw ?? this.goal.yaw, pitch: o.pitch ?? this.goal.pitch }); if (snap) { this.tgt.copy(this.goal.tgt); this.dist = this.goal.dist; this.yaw = this.goal.yaw; this.pitch = this.goal.pitch; } }

  // ---------- every frame ----------
  frame(dt: number, moving: boolean): void {
    const c = this.canvas, w = c.clientWidth, h = c.clientHeight; if (!w || !h || !this.g) return; const s = this.renderer.getSize(new THREE.Vector2()); if (tune(this.renderer) || s.x !== w || s.y !== h) { this.renderer.setSize(w, h, false); this.sun.castShadow = shadows(); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    const k = this.keys, sp = this.dist * 0.75 * dt; let dx = 0, dz = 0; if (k.has('a') || k.has('arrowleft')) dx -= sp; if (k.has('d') || k.has('arrowright')) dx += sp; if (k.has('w') || k.has('arrowup')) dz -= sp; if (k.has('s') || k.has('arrowdown')) dz += sp; if (k.has('q')) this.goal.yaw -= dt * 1.4; if (k.has('e')) this.goal.yaw += dt * 1.4; if (dx || dz) { const S = Math.sin(this.goal.yaw), C = Math.cos(this.goal.yaw); this.pan(dx * C + dz * S, -dx * S + dz * C); }
    const f = 1 - Math.exp(-dt * 9); this.tgt.lerp(this.goal.tgt, f); this.yaw += (this.goal.yaw - this.yaw) * f; this.pitch += (this.goal.pitch - this.pitch) * f; this.dist += (this.goal.dist - this.dist) * f;
    this.cam.position.set(this.tgt.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist, Math.sin(this.pitch) * this.dist + 1, this.tgt.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist); this.cam.lookAt(this.tgt.x, 1, this.tgt.z);
    const R = clamp(this.dist * 0.8, 24, 105); if (Math.abs(this.sun.shadow.camera.right - R) > R * 0.12) { Object.assign(this.sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 420 }); this.sun.shadow.camera.updateProjectionMatrix(); } const step = R / 200; this.sun.target.position.set(Math.round(this.tgt.x / step) * step, 0, Math.round(this.tgt.z / step) * step); this.sun.position.copy(this.sun.target.position).add(new THREE.Vector3(-95, 130, 88));
    if (moving) this.t += dt; const t = this.t; this.sail.forEach((b, i) => { b.position.x += moving ? dt * (0.7 + i * 0.2) : 0; const W = LAND[this.g.land].w * TILE; if (b.position.x > W + 120) b.position.x = -110; b.rotation.set(0, Math.PI / 2, 0.05 * Math.sin(t * 0.9 + i)); });
    for (const p of this.placed.values()) if (p.pop < 1) { p.pop = Math.min(1, p.pop + dt * 1.8); const q = p.pop - 1, e = 1 + 2.4 * q * q * q + 1.4 * q * q; p.group.scale.set(1, Math.max(0.05, e), 1); }
    const near = this.dist < 150; for (const a of this.actors.values()) this.act(a, dt, t, moving, near);
    const S = this.sel; this.ring.visible = false; if (S?.kind === 'athlete') { const a = this.actors.get(S.id); if (a) { this.ring.visible = true; this.ring.position.set(a.x, a.y + 0.22, a.z); const q = 1.15 + 0.08 * Math.sin(performance.now() / 220); this.ring.scale.setScalar(q); } } else if (S) { const p = this.placed.get(S.id); if (p) { const z = sizeOf(p.b); this.ring.visible = true; this.ring.position.set(p.group.position.x, 0.12, p.group.position.z); this.ring.scale.set(z.w * TILE * 0.78, 1, z.d * TILE * 0.78); } }
    this.renderer.render(this.scene, this.cam);
  }
  private act(a: Actor & { kind?: Pose }, dt: number, t: number, moving: boolean, near: boolean): void {
    a.rig.root.visible = near || a.mode === 'train'; const L = t + a.phase, kind = a.kind ?? 'idle';
    if (moving) a.clock -= dt;
    if (a.mode === 'walk' && moving) { const n = a.path[0]; if (!n) { a.mode = a.after; a.clock = a.after === 'rest' ? 9 + (a.id % 5) * 2 : 34 + (a.id % 7) * 7; if (a.mode === 'train') { if (a.prop) a.prop.obj.visible = true; if (a.mate) a.mate.root.visible = true; if (a.boat) a.boat.g.visible = true; } } else { const dx = n[0] - a.x, dz = n[1] - a.z, d = Math.hypot(dx, dz), v = 3.1 * dt; if (d <= v) { a.x = n[0]; a.z = n[1]; a.path.shift(); } else { a.x += (dx / d) * v; a.z += (dz / d) * v; let q = Math.atan2(dx, dz) - a.ry; q = Math.atan2(Math.sin(q), Math.cos(q)); a.ry += q * Math.min(1, dt * 8); } a.y = 0.05; } }
    else if (a.clock < 0 && a.spot && moving) this.send(a, a.mode === 'train' ? 'rest' : 'train');
    let tilt = 0;
    if (a.mode === 'train' && a.spot) { const [x, y, z, ry, ti] = this.spotWorld(a, t); a.x = x; a.y = y; a.z = z; a.ry = ry; tilt = ti ?? 0; }
    const R = a.rig.root;
    if (a.mode === 'walk') pose(a.rig, 'walk', L, 0, 1.5); else if (a.mode === 'rest') pose(a.rig, a.restPose, L);
    else {
      const one = kind === 'discus' ? clamp(((L * 0.24) % 1) * 1.5, 0, 1) : kind === 'leap' ? (L * 0.2) % 1 : kind === 'bow' ? clamp(((L * 0.22) % 1) * 1.6, 0, 1) : 0.3; let y = a.y;
      if (kind === 'leap') { const q = one; const p = this.placed.get(a.home)!, c = Math.cos(p.group.rotation.y), n = Math.sin(p.group.rotation.y), s = a.spot!; const lx = q < 0.62 ? s.x - 7 + (q / 0.62) * 8.8 : q < 0.8 ? s.x + 1.8 + ((q - 0.62) / 0.18) * 3 : s.x + 4.8; a.x = p.group.position.x + lx * c + s.z * n; a.z = p.group.position.z - lx * n + s.z * c; if (q < 0.62) pose(a.rig, 'sprint', L); else if (q < 0.8) { const u = (q - 0.62) / 0.18; y += Math.sin(u * Math.PI) * 1.1; pose(a.rig, 'leap', 0, u); } else pose(a.rig, 'idle', L); }
      else if (kind === 'swim') { pose(a.rig, 'swim', L); } else pose(a.rig, kind, L, one, 1);
      a.prop?.update?.(L, one, kind === 'cycle' ? 0.9 : 1); a.y = y;
      if (a.boat) { a.boat.g.position.set(a.x, -0.62, a.z); a.boat.g.rotation.y = a.ry; a.boat.row(L, 1); const C = Math.cos(a.ry), S = Math.sin(a.ry); [a.rig, a.mate].forEach((q, i) => { if (!q) return; const z = a.boat!.seats[i] * 1.2; q.root.scale.setScalar(1.05); q.root.position.set(a.x + S * z, -0.32 - q.hipY * 1.05, a.z + C * z); q.root.rotation.set(0, a.ry + Math.PI, 0); pose(q, 'row', L); }); return; }
      if (a.mate && a.spot!.pair) { const g = kind === 'fence' ? 1.5 : kind === 'box' ? 0.62 : 0.5, fx = Math.sin(a.ry), fz = Math.cos(a.ry), m = a.mate; m.root.position.set(a.x + fx * g, a.y, a.z + fz * g); m.root.rotation.y = a.ry + Math.PI; pose(m, kind, L + 1.3); R.position.set(a.x - fx * g, a.y, a.z - fz * g); R.rotation.set(0, a.ry, 0); return; }
    }
    R.scale.setScalar(1.28); R.position.set(a.x, a.y + (a.mode === 'train' ? (a.prop?.lift ?? 0) * 1.28 : 0), a.z); R.rotation.set(0, a.ry, 0); if (tilt) R.rotateZ(-tilt);
  }
  /** Screen position above an athlete, for name tags. */
  tag(id: number): { x: number; y: number } | null { const a = this.actors.get(id); if (!a) return null; const v = new THREE.Vector3(a.x, a.y + 2.9, a.z).project(this.cam), b = this.canvas.getBoundingClientRect(); return v.z > 1 ? null : { x: ((v.x + 1) / 2) * b.width, y: ((1 - v.y) / 2) * b.height }; }
  stats() { return { calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles, actors: this.actors.size }; }
  dispose(): void { for (const f of this.off) f(); for (const a of this.actors.values()) this.dropActor(a); this.renderer.dispose(); }
}
void glassMat; void shade;
