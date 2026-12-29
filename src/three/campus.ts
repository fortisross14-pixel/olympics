import * as THREE from 'three';
import { Atlas } from './atlas';
import type { MapView } from './live';
import { Watch, giveBack } from './health';
import { sharp, shadows, tune } from './quality';
import { BUILDINGS, LAND } from '../data/buildings';
import { country } from '../data/countries';
import { SPORTS, eventOf, type BuildingId, type SportId } from '../data/sports';
import { canPlace } from '../sim/game';
import { around4, isPaved, sizeOf, tile, tx, tz } from '../sim/ground';
import { clamp, lerp, rng } from '../sim/rng';
import type { Athlete, Building, Game } from '../sim/types';
import { annexFor, homeFor } from '../sim/athletes';
import { whereOf } from '../sim/place';
import { decYear, monthOf, yearOf } from '../sim/world';
import { pose, type Pose } from './anim';
import { buildPerson, disposePerson, type Outfit, type Rig } from './body';
import { makeBuilding, makeKit, ovalAt, spotsOf, type Spot, type Style } from './buildings';
import { leaf, plantMesh, blade, type Plant, type Seat } from './flora';
import { surface } from './geo';
import { Kit, TILE, solidMat } from './kit';
import { makeLook, type Look } from './look';
import { buildFor, peopleReady } from './people';
import { equip, makeBoat, type Prop } from './props';
import { groundMat, lakeMat, land as soil, skyLight, tick } from './textures';

export const natStyle = (nat: string): { main: string; trim: string } => { const c = country(nat); return { main: c.main, trim: c.trim }; };
export function wearFor(a: { sport: SportId; sex: 'M' | 'W' }, nat: string, year: number, outfit?: Outfit) { const c = natStyle(nat); return { outfit: outfit ?? (SPORTS[a.sport].outfit as Outfit), main: c.main, trim: c.trim, year }; }
export const lookOf = (seed: number, sex: 'M' | 'W', nat: string, age: number, year: number, sport?: SportId, ev?: string): Look => ({ ...makeLook(seed, sex, country(nat).mix, age, year, sport ? SPORTS[sport].bulk : 0), build: buildFor(seed, sex, sport, ev), idle: !sport });
/** A coach who once competed for us keeps the body and the face they had. */
export const coachLook = (c: { seed: number; sex: 'M' | 'W'; born: number; was?: string }, nat: string, year: number) => lookOf(c.seed, c.sex, nat, year - c.born, year, c.was ? eventOf(c.was)?.sport : undefined, c.was);

interface Actor { id: number; rig: Rig; ry: number; x: number; y: number; z: number; mode: 'train' | 'walk' | 'rest' | 'hang'; /** falling the last metres, 1 to 0 */ fall: number; spot: Spot | null; home: number; clock: number; path: Array<[number, number]>; prop: Prop | null; phase: number; key: string; after: 'train' | 'rest'; mate?: Rig; boat?: ReturnType<typeof makeBoat>; restPose: Pose; close?: boolean }
interface Placed { b: Building; key: string; group: THREE.Group; spots: Spot[]; pop: number; top: number }
export interface GhostInfo { ok: boolean; why: string | null; helps: string[] }
/** Somebody who came for the trials. */
export interface Guest { seed: number; sex: 'M' | 'W'; age: number; sport: SportId; ev?: string; /** who comes from the same country looks alike */ order?: number }
interface GuestRig { rig: Rig; x: number; z: number; ry: number; t: number; born: number; pose: Pose; prop: Prop | null }
export interface CampusEvents { pick: (kind: 'building' | 'athlete' | 'none', id: number) => void; ghost: (i: GhostInfo | null) => void; place: (x: number, z: number, r: 0 | 1) => void; cancel: () => void; /** a building is held long enough to be picked up */ lift: (id: number) => boolean; /** somebody is held long enough to be picked up */ grab: (id: number, pointer: number, x: number, y: number) => boolean; paint: (tiles: Array<[number, number]>) => void; hover: (h: { text: string; sx: number; sy: number } | null) => void }

const GP = 32;
const TREES: Plant[] = ['oak', 'broad', 'poplar', 'oak', 'blossom', 'broad', 'pine'];
const smallKit = (id: BuildingId, st: Style) => makeKit(id, st);
export class Campus {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1.6, 1, 900); renderer: THREE.WebGLRenderer;
  private tgt = new THREE.Vector3(36, 0, 34); private yaw = 0.42; private pitch = 0.72; private dist = 104;
  private goal = { tgt: new THREE.Vector3(36, 0, 34), yaw: 0.42, pitch: 0.72, dist: 104 };
  private hop: { id: number; t: number; k: number } | null = null;
  private world = new THREE.Group(); private land = new THREE.Group(); private placed = new Map<number, Placed>(); private actors = new Map<number, Actor>();
  private groundTex: THREE.CanvasTexture | null = null; private groundCv = document.createElement('canvas');
  private sun = new THREE.DirectionalLight('#fff4e2', 2.7); private hemi = new THREE.HemisphereLight('#f6f8ff', '#a8b890', 1.35);
  private ghost: { id: BuildingId; r: 0 | 1; move?: number; group: THREE.Group; plate: THREE.Mesh; x: number; z: number } | null = null;
  private grid: THREE.LineSegments | null = null; private ring: THREE.Mesh; private pads: THREE.Group = new THREE.Group();
  private keys = new Set<string>(); private pathGrid: Uint8Array = new Uint8Array(0); private landKey = ''; private wild = new THREE.Group();
  private sel: { kind: 'building' | 'athlete'; id: number } | null = null; private t = 0; private off: Array<() => void> = []; private sail: THREE.Group[] = [];
  paused = false; g!: Game; private groundKey = ''; private groundDirty = false; private paintedRoads: number[] | null = null;
  /** What one finger does right now. */
  private mode: 'pan' | 'ghost' | 'brush' | null = null; private held: { x: number; y: number } | null = null; private grab: { dx: number; dz: number } | null = null; private speed = new THREE.Vector2(); private holdTimer = 0;
  private brushOn = false; private lastTile: [number, number] | null = null; private mark: THREE.Mesh | null = null;
  private small = new Map<string, THREE.InstancedMesh>(); private smallKey = ''; private people: GuestRig[] = []; private busy = false; private back: { x: number; z: number; dist: number; yaw: number; pitch: number } | null = null; private guestT = 0;

  constructor(private canvas: HTMLCanvasElement, private ev: CampusEvents) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const r = this.renderer; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.06; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(sharp());
    this.scene.background = new THREE.Color('#c4e6f2'); this.scene.fog = new THREE.Fog('#c4e6f2', 250, 660);
    this.scene.environment = skyLight(r); this.scene.environmentIntensity = 0.42;
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.world, this.land, this.wild, this.sun, this.sun.target, this.hemi, this.pads);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd75a', transparent: true, opacity: 0.95, depthWrite: false })); this.ring.visible = false; this.scene.add(this.ring);
    this.listen();
  }

  // ---------- input ----------
  private listen(): void {
    const c = this.canvas; let drag: { x: number; y: number; x0: number; y0: number; b: number; moved: boolean; touch: boolean } | null = null;
    const on = <K extends string>(t: EventTarget, n: K, f: (e: any) => void, o?: AddEventListenerOptions) => { t.addEventListener(n, f, o); this.off.push(() => t.removeEventListener(n, f, o)); };
    // one finger moves the map, or whatever is being built; two fingers always move the map: slide, pinch, twist
    const fingers = this.fingers; let pinch: { d: number; a: number; x: number; y: number } | null = null, multi = false;
    const shape = () => { const [p, q] = [...fingers.values()]; return { d: Math.max(20, Math.hypot(p.x - q.x, p.y - q.y)), a: Math.atan2(q.y - p.y, q.x - p.x), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; };
    const lift = (e: PointerEvent) => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; if (!fingers.size) multi = false; clearTimeout(this.holdTimer); };
    on(c, 'pointerdown', (e: PointerEvent) => {
      const touch = e.pointerType === 'touch'; this.speed.set(0, 0); clearTimeout(this.holdTimer);
      if (touch) { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { multi = true; drag = null; this.mode = null; this.held = null; this.grab = null; this.lastTile = null; pinch = shape(); return; } if (multi) return; }
      drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b: e.button, moved: false, touch }; try { c.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ }
      this.mode = this.brushOn && e.button === 0 ? 'brush' : this.ghost && touch ? 'ghost' : 'pan';
      // hold a building to pick it up
      if (this.mode === 'pan' && !this.ghost && e.button === 0) { const x = e.clientX, y = e.clientY; this.holdTimer = window.setTimeout(() => { if (!drag || drag.moved || multi) return; const who = this.pickAt(x, y); if (who?.kind === 'athlete' && who.id > 0 && this.ev.grab(who.id, e.pointerId, x, y)) { drag = null; this.mode = null; navigator.vibrate?.(12); return; } const p = this.pickAt(x, y, true); if (p?.kind === 'building' && this.ev.lift(p.id)) { drag.moved = true; this.held = { x, y }; this.mode = 'ghost'; navigator.vibrate?.(12); } }, 430); }
    });
    on(c, 'pointercancel', (e: PointerEvent) => { lift(e); drag = null; this.mode = null; this.held = null; this.lastTile = null; });
    on(c, 'pointermove', (e: PointerEvent) => {
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size === 2) {
        const s = shape(), was = this.groundAt(pinch.x, pinch.y); let da = s.a - pinch.a; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
        this.zoomTo((this.dist * pinch.d) / s.d); this.yaw += Math.abs(da) > 0.004 ? da : 0; this.goal.yaw = this.yaw; this.keep(was, s.x, s.y); pinch = s; return;
      }
      if (multi) return;
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < (drag.touch ? 9 : 5)) return;
        if (!drag.moved) { drag.moved = true; clearTimeout(this.holdTimer); if (this.mode === 'ghost') this.takeHold(drag.x0, drag.y0); }
        if (this.mode === 'brush') this.stroke(e.clientX, e.clientY);
        else if (this.mode === 'ghost') { this.held = { x: e.clientX, y: e.clientY }; this.follow(e.clientX, e.clientY); }
        else if (drag.b === 0) { const was = this.groundAt(drag.x, drag.y); this.keep(was, e.clientX, e.clientY, true); }
        else { this.goal.yaw -= dx * 0.006; this.goal.pitch = clamp(this.goal.pitch + dy * 0.005, 0.28, 1.35); }
        drag.x = e.clientX; drag.y = e.clientY;
      } else if (this.mode === 'ghost' && this.held) { this.held = { x: e.clientX, y: e.clientY }; this.follow(e.clientX, e.clientY); }
      else if (e.pointerType !== 'touch') { if (this.brushOn) this.hoverTile(e.clientX, e.clientY); else this.moveGhost(e.clientX, e.clientY); }
    });
    on(c, 'pointerup', (e: PointerEvent) => {
      const was = multi, d = drag, m = this.mode; lift(e); drag = null; this.mode = null; this.held = null; this.grab = null;
      if (was || !d) return;
      if (m === 'brush') { if (!d.moved) this.stroke(e.clientX, e.clientY); this.lastTile = null; return; }
      if (d.moved) { if (m === 'pan' && d.b === 0) { this.goal.tgt.x += this.speed.x * 0.22; this.goal.tgt.z += this.speed.y * 0.22; this.pan(0, 0); } return; }
      if (this.ghost) { if (d.b === 2) return this.ev.cancel(); if (d.touch) { this.grab = null; this.moveGhost(e.clientX, e.clientY); return; } this.moveGhost(e.clientX, e.clientY); const g = this.ghost; this.ev.place(g.x, g.z, g.r); return; }
      if (this.brushOn) return this.ev.cancel();
      if (d.b !== 0) return;
      const p = this.pickAt(e.clientX, e.clientY); this.ev.pick(p?.kind ?? 'none', p?.id ?? 0);
    });
    on(c, 'pointerleave', () => this.ev.hover(null));
    on(c, 'wheel', (e: WheelEvent) => { e.preventDefault(); const f = Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), nd = clamp(this.goal.dist * f, 16, 240); const p = this.groundAt(e.clientX, e.clientY); if (p) this.goal.tgt.lerp(p, clamp(1 - nd / this.goal.dist, -0.2, 0.25)); this.goal.dist = nd; this.pan(0, 0); }, { passive: false });
    on(c, 'contextmenu', (e: Event) => e.preventDefault());
    const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '');
    on(window, 'keydown', (e: KeyboardEvent) => { if (typing() || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase(); this.keys.add(k); if (k === 'r' && this.ghost) this.turnGhost(); });
    on(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase())); on(window, 'blur', () => this.keys.clear());
  }
  private fingers = new Map<number, { x: number; y: number }>();
  /** Put the camera where its numbers say, at once. */
  private aim(): void { this.cam.position.set(this.tgt.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist, Math.sin(this.pitch) * this.dist + 1, this.tgt.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist); this.cam.lookAt(this.tgt.x, 1, this.tgt.z); this.cam.updateMatrixWorld(); }
  /** Slide the map so that a piece of ground stays under a finger. */
  private keep(ground: THREE.Vector3 | null, cx: number, cy: number, glide = false): void {
    this.aim(); const q = this.groundAt(cx, cy); if (!ground || !q) return; let dx = ground.x - q.x, dz = ground.z - q.z; const far = Math.hypot(dx, dz), cap = this.dist * 0.6; if (far > cap) { dx *= cap / far; dz *= cap / far; }
    this.goal.tgt.copy(this.tgt); this.pan(dx, dz); if (glide) { const now = performance.now(), dt = Math.max(0.008, (now - this.slideT) / 1000); this.slideT = now; if (dt < 0.1) this.speed.lerp(new THREE.Vector2((this.goal.tgt.x - this.tgt.x) / dt, (this.goal.tgt.z - this.tgt.z) / dt), 0.35); else this.speed.set(0, 0); this.speed.clampLength(0, this.dist * 2.2); } this.tgt.copy(this.goal.tgt); this.aim();
  }
  private slideT = 0;
  /** Closer views look flatter, wide views look more from above. */
  private zoomTo(d: number, now = true): void { this.goal.dist = clamp(d, 16, 240); this.goal.pitch = clamp(0.5 + (this.goal.dist - 20) * 0.0032, 0.46, 1); if (now) { this.dist = this.goal.dist; this.pitch = this.goal.pitch; } }
  zoom(f: number): void { this.zoomTo(this.goal.dist * f, false); }
  spin(a: number): void { this.goal.yaw += a; }
  /** Over the middle of what has been built. */
  home(snap = false): void { const l = this.g ? this.g.buildings.filter((b) => BUILDINGS[b.b].group !== 'looks') : []; if (!l.length) return; let x0 = 1e9, z0 = 1e9, x1 = 0, z1 = 0; for (const b of l) { const s = sizeOf(b); x0 = Math.min(x0, b.x); z0 = Math.min(z0, b.z); x1 = Math.max(x1, b.x + s.w); z1 = Math.max(z1, b.z + s.d); } const wide = Math.max(x1 - x0, (z1 - z0) * 1.3) * TILE; const far = clamp(Math.max(wide * 1.3, (z1 - z0) * TILE * 1.9), 70, 165); /* the goal stands on the left of the screen */ this.view({ x: ((x0 + x1) / 2) * TILE - far * 0.1, z: ((z0 + z1) / 2) * TILE + far * 0.07, dist: far, yaw: 0.42, pitch: 0.74 }, snap); }

  // ---------- roads and small things, painted with a finger ----------
  setBrush(on: boolean): void { this.brushOn = on; this.lastTile = null; if (on) { this.drawGrid(); this.mark ??= new THREE.Mesh(new THREE.PlaneGeometry(TILE, TILE).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd75a', transparent: true, opacity: 0.5, depthWrite: false })); this.mark.visible = false; this.scene.add(this.mark); } else { this.mark?.removeFromParent(); if (!this.ghost) { this.grid?.removeFromParent(); this.grid = null; } } }
  private tileAt(cx: number, cy: number): [number, number] | null { const q = this.groundAt(cx, cy), L = LAND[this.g.land]; if (!q) return null; const x = Math.floor(q.x / TILE), z = Math.floor(q.z / TILE); return x < 0 || z < 0 || x >= L.w || z >= L.d ? null : [x, z]; }
  private hoverTile(cx: number, cy: number): void { const t = this.tileAt(cx, cy); if (!this.mark) return; this.mark.visible = !!t; if (t) this.mark.position.set((t[0] + 0.5) * TILE, 0.2, (t[1] + 0.5) * TILE); this.canvas.style.cursor = 'crosshair'; }
  private stroke(cx: number, cy: number): void {
    const t = this.tileAt(cx, cy); if (!t) { this.lastTile = null; return; } this.hoverTile(cx, cy); const p = this.lastTile ?? t; if (this.lastTile && p[0] === t[0] && p[1] === t[1]) return;
    // walk from the last tile to this one without cutting corners, so that roads stay connected
    const out: Array<[number, number]> = this.lastTile ? [] : [t]; let [x, z] = p; while (x !== t[0] || z !== t[1]) { if (Math.abs(t[0] - x) >= Math.abs(t[1] - z)) x += Math.sign(t[0] - x); else z += Math.sign(t[1] - z); out.push([x, z]); } this.lastTile = t; this.ev.paint(out);
  }
  private drawGrid(): void {
    this.grid?.removeFromParent(); const L = LAND[this.g.land], pts: number[] = []; for (let x = 0; x <= L.w; x++) pts.push(x * TILE, 0.16, 0, x * TILE, 0.16, L.d * TILE); for (let z = 0; z <= L.d; z++) pts.push(0, 0.16, z * TILE, L.w * TILE, 0.16, z * TILE);
    this.grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 })); this.scene.add(this.grid);
  }
  private pan(dx: number, dz: number): void { const L = LAND[this.g?.land ?? 0]; this.goal.tgt.x = clamp(this.goal.tgt.x + dx, -4, L.w * TILE + 4); this.goal.tgt.z = clamp(this.goal.tgt.z + dz, -14, L.d * TILE + 14); this.goal.tgt.y = 0; }
  private ray(cx: number, cy: number): THREE.Raycaster { const b = this.canvas.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), this.cam); return r; }
  private groundAt(cx: number, cy: number): THREE.Vector3 | null { return this.ray(cx, cy).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()); }
  private pickAt(cx: number, cy: number, house = false): { kind: 'building' | 'athlete'; id: number } | null {
    const b = this.canvas.getBoundingClientRect(), v = new THREE.Vector3(); let best = matchMedia('(pointer: coarse)').matches ? 34 : 26, id = 0;
    if (!house) for (const a of this.actors.values()) { v.set(a.x, a.y + 1.1, a.z).project(this.cam); const sx = b.left + ((v.x + 1) / 2) * b.width, sy = b.top + ((1 - v.y) / 2) * b.height, d = Math.hypot(sx - cx, sy - cy); if (d < best) { best = d; id = a.id; } }
    if (id) return { kind: 'athlete', id };
    const hit = this.ray(cx, cy).intersectObjects([...this.placed.values()].map((p) => p.group), true)[0];
    if (hit) for (const p of this.placed.values()) { let o: THREE.Object3D | null = hit.object; while (o) { if (o === p.group) return { kind: 'building', id: p.b.id }; o = o.parent; } }
    const q = this.groundAt(cx, cy); if (q) { const x = Math.floor(q.x / TILE), z = Math.floor(q.z / TILE); for (const b of this.g.buildings) { const s = sizeOf(b); if (x >= b.x && x < b.x + s.w && z >= b.z && z < b.z + s.d) return { kind: 'building', id: b.id }; } }
    return null;
  }

  // ---------- placing ----------
  startGhost(id: BuildingId, move?: number, r: 0 | 1 = 0): void {
    this.stopGhost(); const st = this.style(1), g = makeBuilding(id, Math.max(1, move ? this.g.buildings.find((b) => b.id === move)?.lv ?? 1 : 1), 0, st).group;
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = (m.material as THREE.MeshStandardMaterial).clone(); const q = m.material as THREE.MeshStandardMaterial; q.transparent = true; q.opacity = 0.78; m.castShadow = false; } });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5fd08a', transparent: true, opacity: 0.45, depthWrite: false }));
    this.scene.add(g, plate); this.ghost = { id, r, move, group: g, plate, x: -9, z: -9 }; if (move) { const p = this.placed.get(move); if (p) p.group.visible = false; }
    this.drawGrid();
    const old = move ? this.g.buildings.find((b) => b.id === move) : undefined, gh = this.ghost;
    if (old) { gh.x = old.x; gh.z = old.z; this.updateGhost(); if (this.held) this.takeHold(this.held.x, this.held.y); return; }
    if (this.held) { this.follow(this.held.x, this.held.y); return; }
    // start on the nearest free spot to the middle of the screen
    this.freeSpot(this.tgt.x / TILE, this.tgt.z / TILE);
  }
  /** Take the building being placed to the closest spot where it fits. */
  freeSpot(tx?: number, tz?: number): void {
    const gh = this.ghost; if (!gh) return; const { id, r, move } = gh, d = BUILDINGS[id], L = LAND[this.g.land], w = r ? d.d : d.w, h = r ? d.w : d.d, mx = tx === undefined ? gh.x : tx - w / 2, mz = d.lake ? 0 : tz === undefined ? gh.z : tz - h / 2; let best = 1e9;
    for (let z = 0; z <= (d.lake ? 0 : L.d - h); z++) for (let x = 0; x <= L.w - w; x++) { const q = Math.hypot(x - mx, z - mz); if (q < best && !canPlace(this.g, id, x, z, r, move)) { best = q; gh.x = x; gh.z = z; } }
    if (best > 1e8) { gh.x = clamp(Math.round(mx), 0, L.w - w); gh.z = clamp(Math.round(mz), 0, L.d - h); }
    this.updateGhost(); const cx = (gh.x + w / 2) * TILE, cz = (gh.z + h / 2) * TILE; if (Math.hypot(cx - this.goal.tgt.x, cz - this.goal.tgt.z) > this.dist * 0.3) { this.goal.tgt.set(cx, 0, cz); this.pan(0, 0); }
  }
  /** A finger that came from the build menu, or that has just picked a building up. */
  carry(id: number, x: number, y: number): void { this.fingers.set(id, { x, y }); this.mode = 'ghost'; this.held = { x, y }; try { this.canvas.setPointerCapture(id); } catch { /* lifted already */ } if (this.ghost) this.follow(x, y); }
  /** Where the finger holds the building: it keeps that distance, or hangs just above the finger. */
  private takeHold(x: number, y: number): void { const g = this.ghost, q = this.groundAt(x, y); this.grab = null; if (!g || !q) return; const s = sizeOf({ b: g.id, r: g.r }), dx = (g.x + s.w / 2) * TILE - q.x, dz = (g.z + s.d / 2) * TILE - q.z; if (Math.abs(dx) < (s.w / 2 + 1) * TILE && Math.abs(dz) < (s.d / 2 + 1) * TILE) this.grab = { dx, dz }; }
  private follow(x: number, y: number): void { this.moveGhost(x, this.grab ? y : y - 46); }
  /** The middle of the building being placed, on screen. */
  ghostAt(): { x: number; y: number } | null { const g = this.ghost; if (!g) return null; const v = g.group.position.clone().setY(8).project(this.cam), b = this.canvas.getBoundingClientRect(); return { x: b.left + ((v.x + 1) / 2) * b.width, y: b.top + ((1 - v.y) / 2) * b.height }; }
  /** The confirm button for fingers: a tap only moves the plan. */
  confirmGhost(): void { const g = this.ghost; if (g) this.ev.place(g.x, g.z, g.r); }
  turnGhost(): void { if (this.ghost && !BUILDINGS[this.ghost.id].lake) { this.ghost.r = this.ghost.r ? 0 : 1; const s = sizeOf({ b: this.ghost.id, r: this.ghost.r }), L = LAND[this.g.land]; this.ghost.x = clamp(this.ghost.x, 0, L.w - s.w); this.ghost.z = clamp(this.ghost.z, 0, L.d - s.d); this.updateGhost(); } }
  stopGhost(): void { const g = this.ghost; if (!g) return; g.group.removeFromParent(); g.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); g.plate.removeFromParent(); if (!this.brushOn) { this.grid?.removeFromParent(); this.grid = null; } this.grab = null; if (g.move) { const p = this.placed.get(g.move); if (p) p.group.visible = true; } this.ghost = null; this.pads.clear(); this.ev.ghost(null); }
  private moveGhost(cx: number, cy: number): void {
    if (!this.ghost) { const p = this.pickAt(cx, cy); if (p?.kind === 'athlete') { const a = this.g.athletes.find((x) => x.id === p.id); this.ev.hover(a ? { text: `${a.name}, ${SPORTS[a.sport].name.toLowerCase()}`, sx: cx, sy: cy } : null); } else if (p) { const b = this.g.buildings.find((x) => x.id === p.id); this.ev.hover(b ? { text: `${BUILDINGS[b.b].name}${BUILDINGS[b.b].max > 1 && b.lv ? `, level ${b.lv}` : ''}`, sx: cx, sy: cy } : null); } else this.ev.hover(null); this.canvas.style.cursor = p ? 'pointer' : 'grab'; return; }
    const q = this.groundAt(cx, cy); if (!q) return; if (this.grab) { q.x += this.grab.dx; q.z += this.grab.dz; } const ox = this.ghost.x, oz = this.ghost.z, d = BUILDINGS[this.ghost.id], w = this.ghost.r ? d.d : d.w, h = this.ghost.r ? d.w : d.d, L = LAND[this.g.land];
    this.ghost.x = clamp(Math.round(q.x / TILE - w / 2), 0, L.w - w); this.ghost.z = d.lake ? 0 : clamp(Math.round(q.z / TILE - h / 2), 0, L.d - h); this.canvas.style.cursor = 'crosshair'; if (ox !== this.ghost.x || oz !== this.ghost.z) this.updateGhost();
  }
  private updateGhost(): void {
    const g = this.ghost!, d = BUILDINGS[g.id], w = g.r ? d.d : d.w, h = g.r ? d.w : d.d, cx = (g.x + w / 2) * TILE, cz = (g.z + h / 2) * TILE;
    g.group.position.set(cx, 0.05, cz); g.group.rotation.y = g.r ? Math.PI / 2 : 0; g.plate.position.set(cx, 0.18, cz); g.plate.scale.set(w * TILE, 1, h * TILE);
    const why = canPlace(this.g, g.id, g.x, g.z, g.r, g.move); (g.plate.material as THREE.MeshBasicMaterial).color.set(why ? '#e0523a' : '#5fd08a');
    // show who gains from standing next to whom
    this.pads.clear(); const helps: string[] = [], support = ['canteen', 'clinic', 'lab'];
    if (!why) for (const o of this.g.buildings) {
      if (o.id === g.move) continue; const s = sizeOf(o), od = BUILDINGS[o.b], gx = Math.max(o.x - (g.x + w), g.x - (o.x + s.w)), gz = Math.max(o.z - (g.z + h), g.z - (o.z + s.d));
      if (Math.max(gx, gz) > 1) continue;
      if ((support.includes(g.id) && od.sports) || (d.sports && support.includes(o.b)) || d.joins?.includes(o.b) || od.joins?.includes(g.id)) { helps.push(od.name); const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w * TILE, s.d * TILE).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd75a', transparent: true, opacity: 0.42, depthWrite: false })); m.position.set((o.x + s.w / 2) * TILE, 0.3, (o.z + s.d / 2) * TILE); this.pads.add(m); }
    }
    this.ev.ghost({ ok: !why, why, helps });
  }

  // ---------- keeping the scene in step with the game ----------
  private style(seed: number): Style { const n = natStyle(this.g.nat); const pale = new THREE.Color(n.main).getHSL({ h: 0, s: 0, l: 0 }).l > 0.8; return { accent: pale ? n.trim : n.main, trim: pale ? '#d9b44a' : n.trim, seed }; }
  sync(g: Game): void {
    if (this.g && (this.g.nat !== g.nat || this.g.seed !== g.seed)) { for (const p of this.placed.values()) this.drop(p); this.placed.clear(); for (const a of this.actors.values()) this.dropActor(a); this.actors.clear(); for (const o of this.staff.values()) disposePerson(o.rig); this.staff.clear(); for (const f of this.folk) disposePerson(f.rig); this.folk = []; this.landKey = ''; }
    this.g = g; const lk = `${g.tier}|${g.land}|${Math.floor((yearOf(g) - 1893) / 12)}`; if (lk !== this.landKey) { this.landKey = lk; this.makeLand(); this.groundKey = ''; }
    const seen = new Set<number>();
    for (const b of g.buildings) {
      if (BUILDINGS[b.b].brush) continue; seen.add(b.id); const key = `${b.b}${b.lv}${b.wip > 0}${b.x},${b.z},${b.r}${b.who ? `${b.who.seed}${peopleReady()}` : ''}`, old = this.placed.get(b.id); if (old?.key === key) continue;
      const lvUp = old && old.b.lv !== undefined && old.key.replace(/true|false/, '') !== key.replace(/true|false/, ''); if (old) this.drop(old);
      const st = this.style(b.id), m = makeBuilding(b.b, b.lv, b.wip, st), s = sizeOf(b); if (b.who && peopleReady()) m.group.add(this.bronze(b.who));
      m.group.position.set((b.x + s.w / 2) * TILE, 0.04, (b.z + s.d / 2) * TILE); m.group.rotation.y = b.r ? Math.PI / 2 : 0; this.world.add(m.group); this.placed.set(b.id, { b, key, group: m.group, spots: m.spots, pop: lvUp || !old ? 0 : 1, top: Math.min(13, new THREE.Box3().setFromObject(m.group).max.y) });
      for (const a of this.actors.values()) if (a.home === b.id) a.key = '';
    }
    for (const [id, p] of this.placed) if (!seen.has(id)) { this.drop(p); this.placed.delete(id); }
    const gk = g.buildings.map((b) => (BUILDINGS[b.b].brush ? '' : `${b.b}${b.x},${b.z}${b.r}`)).join('') + g.land; if (gk !== this.groundKey || g.roads !== this.paintedRoads) { this.groundKey = gk; this.paintedRoads = g.roads; this.groundDirty = true; }
    this.syncSmall(); this.syncPeople(); this.syncStaff(); this.season();
  }
  /** Trees, benches and flowers can be many: one drawing per kind. */
  private syncSmall(): void {
    const l = this.g.buildings.filter((b) => BUILDINGS[b.b].brush), key = l.map((b) => `${b.b}${b.x},${b.z}`).join() + this.g.nat; if (key === this.smallKey) return; this.smallKey = key;
    for (const m of this.small.values()) { m.removeFromParent(); if (!(TREES as string[]).includes(m.name)) m.geometry.dispose(); m.dispose(); } this.small.clear(); const st = this.style(4), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const kinds = new Map<string, Building[]>(), hedges = new Set<number>(); for (const b of l) { if (b.b === 'hedge') hedges.add(tile(b.x, b.z)); const k = b.b === 'tree' ? TREES[(b.x * 7 + b.z * 13) % TREES.length] : b.b === 'bench' || b.b === 'flags' || b.b === 'lamp' || b.b === 'flowers' ? b.b : ''; if (k) kinds.set(k, [...(kinds.get(k) ?? []), b]); }
    const put = (name: string, k: Kit, at: Array<{ x: number; z: number; s: number; a: number }>, mat: THREE.Material) => { const src = k.build().children[0] as THREE.Mesh | undefined; if (!src) return; const im = new THREE.InstancedMesh(src.geometry, mat, at.length); at.forEach((p, i) => { m4.compose(new THREE.Vector3((p.x + 0.5) * TILE, 0.04, (p.z + 0.5) * TILE), qt.setFromAxisAngle(up, p.a), new THREE.Vector3(p.s, p.s, p.s)); im.setMatrixAt(i, m4); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.world.add(im); this.small.set(name, im); };
    const roads = new Set(this.g.roads.map((t) => t & 4095));
    for (const [name, bs] of kinds) {
      if ((TREES as string[]).includes(name)) { const m = plantMesh(name as Plant, bs.map((b) => ({ x: (b.x + 0.5) * TILE, z: (b.z + 0.5) * TILE, s: 1.15 + ((b.x * 31 + b.z * 17) % 10) * 0.05, a: (b.x * 3 + b.z * 5) % 6 }))); m.frustumCulled = false; m.name = name; this.world.add(m); this.small.set(name, m); continue; }
      const k = new Kit(); k.solid.push(...smallKit(name as BuildingId, st).solid);
      // benches and flags look at the nearest road
      const face = (b: Building) => (roads.has(tile(b.x, b.z + 1)) ? 0 : roads.has(tile(b.x + 1, b.z)) ? Math.PI / 2 : roads.has(tile(Math.max(0, b.x - 1), b.z)) ? -Math.PI / 2 : roads.has(tile(b.x, Math.max(0, b.z - 1))) ? Math.PI : 0);
      put(name, k, bs.map((b) => ({ x: b.x, z: b.z, s: 1, a: name === 'bench' || name === 'flags' ? face(b) : 0 })), solidMat); }
    if (hedges.size) { const k = new Kit(), bar = (x: number, z: number, w: number, d: number) => k.as('leaf').box(x, 0, z, w, 1.1, d, '#4f8d3e').box(x, 1.06, z, w - 0.12, 0.14, d - 0.16, '#6fae4c').as(); for (const t of hedges) { const x = tx(t), z = tz(t), cx = (x + 0.5) * TILE, cz = (z + 0.5) * TILE, E = hedges.has(tile(x + 1, z)), W = x > 0 && hedges.has(tile(x - 1, z)), S = hedges.has(tile(x, z + 1)), N = z > 0 && hedges.has(tile(x, z - 1)); if (!E && !W && !S && !N) { bar(cx, cz, 5.4, 1.2); continue; } bar(cx, cz, 1.3, 1.3); if (E) bar(cx + 1.8, cz, 2.4, 1.2); if (W) bar(cx - 1.8, cz, 2.4, 1.2); if (S) bar(cx, cz + 1.8, 1.2, 2.4); if (N) bar(cx, cz - 1.8, 1.2, 2.4); } const src = k.build().children[0] as THREE.Mesh, im = new THREE.InstancedMesh(src.geometry, solidMat, 1); im.setMatrixAt(0, m4.makeTranslation(0, 0.02, 0)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.world.add(im); this.small.set('hedge', im); }
  }
  private drop(p: Placed): void { p.group.removeFromParent(); p.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); }
  private bronze(w: NonNullable<Building['who']>): THREE.Group {
    const r = buildPerson(lookOf(w.seed, w.sex, this.g.nat, 26, w.year, w.ev ? eventOf(w.ev)?.sport : 'athletics', w.ev), { outfit: 'track', main: '#fff', trim: '#fff', year: w.year }, 1), mat = new THREE.MeshStandardMaterial({ color: '#a8743a', metalness: 0.65, roughness: 0.42 }); r.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = mat; }); pose(r, 'wave', 0.4); r.root.position.y = 2.2; r.root.scale.setScalar(1.5); const g = new THREE.Group(); g.add(r.root); return g;
  }
  private syncPeople(): void {
    if (!peopleReady()) return; // the app syncs again when they are here
    const g = this.g, y = yearOf(g), idx: Record<number, number> = {}, want = new Set<number>();
    const list = [...g.athletes].filter((a) => !a.team).sort((a, b) => b.skill - a.skill).slice(0, 26);
    const team = g.athletes.find((a) => a.team); const all: Array<{ a: Athlete; id: number; coach?: boolean }> = list.map((a) => ({ a, id: a.id })); if (team) for (let i = 0; i < 3; i++) all.push({ a: { ...team, seed: team.seed + i * 13, inj: 0, load: 2, partner: undefined }, id: -team.id * 10 - i });
    const rowed = new Set<number>();
    for (const { a, id } of all) {
      if (rowed.has(id)) continue; const own0 = this.placed.get(homeFor(g, a)?.id ?? -1), at = a.team || a.partner || a.block === 'rest' ? undefined : this.placed.get(whereOf(g, a)?.id ?? -1), hall = at && at !== own0 ? at : undefined, yard = hall || a.team ? undefined : this.placed.get(annexFor(g, a)?.id ?? -1), home = hall ?? yard ?? own0; want.add(id);
      if (a.sport === 'rowing' && a.partner) rowed.add(a.partner);
      const age = Math.floor((decYear(g) - a.born) / 3), n = home ? (idx[home.b.id] = (idx[home.b.id] ?? -1) + 1) : 0, own = home?.spots.filter((s) => !s.sport || s.sport === a.sport || (home === hall && s.sport === 'weightlifting')).filter((s) => home !== hall || home?.b.b !== 'track' || s.path === 'oval') ?? [], fit = home?.spots.filter((s) => s.sport === a.sport) ?? [], pool = fit.length ? [...fit, ...own.filter((s) => !s.sport)] : own;
      const spot = pool.length ? pool[(fit.length ? 0 : n) % pool.length] : null, key = `${a.sport}${age}${home?.b.id}${home?.b.lv}${home?.b.x},${home?.b.z}${n}${a.partner ?? ''}${Math.floor(y / 16)}`; let q = this.actors.get(id);
      if (q?.mode === 'hang') { q.key = key; continue; }
      if (q && q.key !== key) { this.dropActor(q); this.actors.delete(id); q = undefined; }
      if (!q) {
        const rig = buildPerson(lookOf(a.seed, a.sex, g.nat, Math.floor(decYear(g) - a.born), y, a.sport, a.ev), wearFor(a, g.nat, y), 0); rig.root.scale.setScalar(1.28); this.world.add(rig.root);
        q = { id, rig, x: 0, y: 0, z: 0, ry: 0, mode: 'train', spot, home: home?.b.id ?? 0, clock: 18 + (id % 7) * 6, path: [], prop: null, fall: this.dropped === id ? 1 : 0, phase: (id % 97) * 0.37, key, after: 'train', restPose: 'idle' };
        if (spot) { this.arm(q, a, y); const [x, yy, z, ry] = this.spotWorld(q, 0); q.x = x; q.y = yy; q.z = z; q.ry = ry; } else { const h = this.placed.values().next().value as Placed | undefined; q.x = h ? h.group.position.x + (id % 5) : 0; q.z = h ? h.group.position.z + 9 : 0; q.mode = 'rest'; }
        this.actors.set(id, q);
      }
      const still = a.inj > 0 || (a.block === 'rest' && !a.team); if (still && q.mode === 'train') this.send(q, 'rest'); if (!still && q.mode === 'rest' && q.clock > 50) q.clock = 3; if (still && q.mode === 'rest') q.clock = 99;
    }
    for (const [id, a] of this.actors) if (!want.has(id)) { this.dropActor(a); this.actors.delete(id); }
  }
  private arm(q: Actor, a: Athlete, y: number): void {
    const s = q.spot!, st = this.style(q.id); const at = this.placed.get(q.home)?.b.b, lifting = at === 'gym' || (at === 'track' && a.sport !== 'athletics'); let kind = s.pose; if (!lifting) { if (a.sport === 'archery') kind = 'bow'; if (a.sport === 'rowing' && !a.partner) kind = 'stretch'; if (a.sport === 'triathlon') kind = 'swim'; }
    q.prop = kind === 'kick' && q.id % 2 ? null : equip(q.rig, kind, { color: st.accent, trim: st.trim, year: y, coat: a.horse?.coat ?? q.id % 5 });
    if (s.path === 'boat' && a.partner) { q.boat = makeBoat(st.accent, y); q.boat.g.scale.setScalar(1.2); this.world.add(q.boat.g); }
    if ((s.pair && s.sport === a.sport) || q.boat) { const p = q.boat ? this.g.athletes.find((x) => x.id === a.partner) : this.g.athletes.find((x) => x.id !== a.id && x.sport === a.sport); q.mate = buildPerson(p ? lookOf(p.seed, p.sex, this.g.nat, 26, y, p.sport, p.ev) : lookOf(a.seed + 999, a.sex, this.g.nat, 30, y, a.sport, a.ev), { ...wearFor(a, this.g.nat, y), main: q.boat ? st.accent : '#8a9098', trim: '#f4f6f0' }, 0); q.mate.root.scale.setScalar(q.boat ? 1.05 : 1.28); this.world.add(q.mate.root); if (a.sport === 'fencing') equip(q.mate, 'fence', { color: '#888', trim: '#fff', year: y }); }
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
    if (to === 'rest') { const opts = g.buildings.filter((b) => ['canteen', 'dorm', 'garden', 'hq', 'museum', 'fountain', 'pond'].includes(b.b) && b.lv > 0), b = opts[(q.id + Math.floor(this.t / 40)) % Math.max(1, opts.length)]; if (!b) return; const s = sizeOf(b); gx = (b.x + s.w / 2) * TILE + ((q.id % 5) - 2) * 1.1; gz = (b.z + s.d) * TILE + 0.8 - (b.b === 'garden' ? 3.4 : 0); q.restPose = q.id % 3 === 0 ? 'stretch' : 'idle'; }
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
    this.land.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh) m.geometry.dispose(); else if (m.isMesh) (m as unknown as THREE.InstancedMesh).dispose(); }); this.land.clear(); this.sail = [];
    const L = LAND[this.g.land], W = L.w * TILE, D = L.d * TILE, r = rng(77), y = yearOf(this.g), earth = groundMat();
    const rise = (x: number, z: number) => { const dx = Math.max(0, -x - 26, x - W - 26), dz = Math.max(0, z - D - 26); return clamp(Math.hypot(dx, dz) / 190, 0, 1) ** 1.5 * (18 + 9 * Math.sin(x * 0.021) + 7 * Math.cos(z * 0.027 + x * 0.011)); };
    const lay = (g: THREE.BufferGeometry) => { g.deleteAttribute('color'); const m = new THREE.Mesh(g, earth); m.receiveShadow = true; this.land.add(m); };
    lay(surface(70, 44, (u, v, o) => { const x = -420 + u * (W + 840), z = v * (D + 420); o.set(x, rise(x, z), z); }, undefined, false));
    // the beach runs down into the lake
    lay(surface(170, 12, (u, v, o) => { const x = -420 + u * (W + 840), z = -14 + v * 14, t = clamp((-z + Math.sin(x * 0.11) * 0.5 * v) / 9, 0, 1); o.set(x, (v >= 1 ? 0 : -1.7 * t * t * (3 - 2 * t)) + rise(x, 0) * (v >= 1 ? 1 : 1 - t), z); }, undefined, false));
    const water = new THREE.Mesh(new THREE.PlaneGeometry(W + 840, 150).rotateX(-Math.PI / 2), lakeMat()); water.position.set(W / 2, -0.55, -75); water.receiveShadow = true; this.land.add(water);
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(W + 840, 130).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3f93a8', roughness: 1 })); bed.position.set(W / 2, -1.72, -76); this.land.add(bed);
    lay(surface(70, 12, (u, v, o) => { const x = -420 + u * (W + 840); o.set(x, -1.6 + Math.sin((1 - v) * Math.PI * 0.5) * (22 + 13 * Math.sin(x * 0.017 + 1) + 8 * Math.sin(x * 0.043)), -112 - (1 - v) * 116); }, undefined, false));
    const grow = (p: Plant, at: Seat[], shadow = true) => { if (at.length) this.land.add(plantMesh(p, at, shadow)); };
    { const rocks: Seat[] = [], reeds: Seat[] = []; for (let i = 0; i < 70; i++) { const x = -60 + r() * (W + 120); rocks.push({ x, y: -0.62, z: -2.4 - r() * 2.6, s: 0.5 + r() * 1.1, a: r() * 6 }); if (r() < 0.75) for (let q = 0; q < 3; q++) reeds.push({ x: x + 1 + r() * 2.4, y: -0.75, z: -3 - r() * 1.6, s: 0.7 + r() * 0.5, a: r() * 6 }); } grow('rock', rocks, false); grow('reed', reeds, false); }
    // the town across the water grows with the century
    const town = new Kit(), n = 10 + Math.floor((y - 1893) / 3.2), roofs = ['#b9583e', '#a9523a', '#8c5a44', '#6f7f86'], walls = ['#efe2c8', '#e6cfa8', '#f3ecdd', '#d9b99a']; const q = rng(5);
    for (let i = 0; i < n; i++) { const x = W / 2 + (q() - 0.5) * (70 + n * 2.6), z = -122 - q() * 14, s = 3 + q() * 2.6, h = y > 1960 && q() < (y - 1950) / 190 ? 9 + q() * 13 : 3 + q() * 2.5, base = 1 + (-118 - z) * 0.32; if (h > 8) { town.box(x, base - 3, z, s, h + 3, s, q() < 0.5 ? '#e9ecec' : '#c9d3d6'); for (let k = 1; k < h / 1.6; k++) town.box(x, base + k * 1.6, z + 0.05, s + 0.1, 0.55, s, '#6f98aa'); } else town.box(x, base - 3, z, s, h + 3, s, walls[Math.floor(q() * 4)]).hip(x, base + h, z, s, 1.7, s, roofs[Math.floor(q() * 4)], '#8a4a34', 0.3); }
    town.box(W / 2 + 14, 0, -128, 4, 14, 4, '#f0e6cf').hip(W / 2 + 14, 14, -128, 4, 8, 4, '#5f8270', '#527363', 0.3); this.land.add(town.build(false));
    // woods and meadows around the grounds: full and shaded near by, plainer far away
    const all: Plant[] = ['oak', 'broad', 'pine', 'poplar', 'oak', 'broad'], near = new Map<Plant, Seat[]>(), far = new Map<Plant, Seat[]>(), put = (m: Map<Plant, Seat[]>, p: Plant, s: Seat) => m.set(p, [...(m.get(p) ?? []), s]);
    for (let i = 0; i < 660; i++) { const side = r(); let x: number, z: number; if (side < 0.3) { x = -8 - r() ** 1.4 * 130; z = 2 + r() * (D + 60); } else if (side < 0.6) { x = W + 8 + r() ** 1.4 * 130; z = 2 + r() * (D + 60); } else if (side < 0.84) { x = -60 + r() * (W + 120); z = D + 9 + r() ** 1.3 * 90; } else { x = -130 + r() * (W + 260); z = -126 - r() * 60; if (Math.abs(x - W / 2) < 60) continue; }
      if (z > 0 && x > -6 && x < W + 6 && z < D + 8) continue; if (Math.abs(x - W / 2 - TILE / 2) < 6 && z > D) continue; const grove = Math.sin(x * 0.07) + Math.sin(z * 0.09 + x * 0.03), y0 = z < 0 ? -1.6 + Math.sin(clamp((-112 - z) / 116, 0, 1) * 1.57) * (22 + 13 * Math.sin(x * 0.017 + 1) + 8 * Math.sin(x * 0.043)) : rise(x, z), close = z > 0 && x > -40 && x < W + 40 && z < D + 34;
      const p = grove > 0.9 ? 'pine' : all[Math.floor(r() * all.length)]; put(close ? near : far, p, { x, y: y0 - 0.1, z, s: 1 + r() * 0.85, a: r() * 6.3 });
      if (close) { if (r() < 0.6) put(near, 'bush', { x: x + 2 + r() * 2, y: y0, z: z + r() * 3, s: 0.9 + r() * 0.8, a: r() * 6 }); for (let q = 0; q < 3; q++) put(near, 'tuft', { x: x + (r() - 0.5) * 9, y: y0, z: z + (r() - 0.5) * 9, s: 1 + r(), a: r() * 6 }); if (r() < 0.3) put(near, 'bloom', { x: x - 2 - r() * 2, y: y0, z: z + r() * 3, s: 1.1, a: r() * 6 }); } }
    for (const [p, l] of near) grow(p, l); for (const [p, l] of far) grow(`${p}Far` as Plant, l, false);
    // boundary, gate and road
    const e = new Kit(), tops: Seat[] = []; const hedge = (x: number, z: number, w: number, d: number) => { e.as('leaf').box(x, 0, z, w, 1, d, '#4f8d3e').as(); const n = Math.floor(Math.max(w, d) / 1.7); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; tops.push({ x: x + (w > d ? t * w : 0), y: 0.55, z: z + (d > w ? t * d : 0), s: 0.85 + r() * 0.25, a: r() * 6 }); } }; hedge(-1.4, D / 2, 0.9, D + 2.8); hedge(W + 1.4, D / 2, 0.9, D + 2.8); const X = W / 2 + TILE / 2; hedge((X - 4.4 - 1.8) / 2, D + 1.4, X - 4.4 + 1.8, 0.9); hedge((X + 4.4 + W + 1.8) / 2, D + 1.4, W + 1.8 - X - 4.4, 0.9);
    const st = this.style(1); for (const s of [-1, 1]) e.as('stone').box(X + s * 3.6, 0, D + 1.4, 1.1, 3.3, 1.1, '#efe2c8').as().box(X + s * 3.6, 3.3, D + 1.4, 1.4, 0.3, 1.4, '#d8c9a8').ball(X + s * 3.6, 3.95, D + 1.4, 0.42, '#d8b24a'); e.box(X, 3.9, D + 1.4, 7, 0.8, 0.24, st.accent).box(X, 4.75, D + 1.4, 7.4, 0.14, 0.34, '#d8b24a'); for (const s of [-1, 1]) e.planter(X + s * 5.2, D + 2.6, 2, '#e6dac0').lantern(X + s * 3.6, 2.7, D + 2.1); const T = this.g.tier; for (let i = 0; i < T - 1; i++) for (const s of [-1, 1]) e.flag(X + s * 5.4, D + 5.6 + i * 4.6, 6.4 + (T === 5 ? 1 : 0), st.accent, st.trim);
    if (T >= 3) for (const s of [-1, 1]) e.box(X + s * 3.6, 3.9, D + 1.4, 0.9, 1.4, 0.9, '#efe2c8').ball(X + s * 3.6, 5.7, D + 1.4, 0.5, '#d8b24a'); if (T >= 4) e.box(X, 4.9, D + 1.4, 4.4, 0.7, 0.3, st.accent).box(X, 5.62, D + 1.4, 4.8, 0.14, 0.4, '#d8b24a'); if (T >= 5) e.ball(X, 6.6, D + 1.4, 0.85, '#d8b24a');
    this.land.add(e.build()); grow('bush', tops);
    for (let i = 0; i < 4; i++) { const k = new Kit(); k.raw(surface(10, 8, (u, v, o) => { const a = Math.PI + u * Math.PI; o.set(-Math.cos(a) * 0.9 * Math.sin(v * Math.PI) ** 0.5, 0.5 + Math.sin(a) * 0.7, (v - 0.5) * 5); }, () => new THREE.Color('#f4f0e4'), false)).box(0, 0.35, 0, 1.4, 0.1, 3.6, '#b98f62').rod([0, 0.3, 0.3], [0, 6, 0.3], 0.06, '#a9784d'); const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(2.3, 0), new THREE.Vector2(0, 4.6)]); for (const f2 of [0, 1]) { const sg = new THREE.ShapeGeometry(sh); sg.rotateY(f2 ? Math.PI / 2 : Math.PI / 2); if (f2) { const ix = sg.index!; for (let j = 0; j < ix.count; j += 3) { const a = ix.getX(j); ix.setX(j, ix.getX(j + 1)); ix.setX(j + 1, a); } sg.computeVertexNormals(); } sg.translate(0, 1.1, 0.2); k.add(sg, ['#ffffff', st.accent, '#f0d9a0', '#ffffff'][i]); } const b = k.build(); b.position.set(-30 + i * 46, -0.6, -48 - i * 13); this.land.add(b); this.sail.push(b); }
    this.groundCv.width = L.w * GP; this.groundCv.height = (L.d + 20) * GP; this.groundTex?.dispose(); const t = (this.groundTex = new THREE.CanvasTexture(this.groundCv)); t.flipY = false; t.anisotropy = 4; soil.tMap.value = t; soil.uSize.value.set(W, D + 20 * TILE);
  }
  /** Paths, roads and the shade of walls, as a map the ground is coloured by. */
  private paintGround(): void {
    const L = LAND[this.g.land], P = GP, c = this.groundCv.getContext('2d')!, W = L.w, D = L.d; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, this.groundCv.width, this.groundCv.height); c.globalCompositeOperation = 'lighten';
    const grid = (this.pathGrid = new Uint8Array(W * D)); for (const b of this.g.buildings) { const s = sizeOf(b); for (let z = b.z; z < b.z + s.d; z++) for (let x = b.x; x < b.x + s.w; x++) if (z < D && x < W) grid[z * W + x] = 1; }
    const kind = new Map<number, boolean>(); for (const t of this.g.roads) { kind.set(t & 4095, isPaved(t)); if (tx(t) < W && tz(t) < D) grid[tz(t) * W + tx(t)] = 2; }
    // every road reaches for its neighbours, for the gate and for the doors beside it
    const gx = Math.floor(W / 2), legs: Array<[number, number, number, number, boolean]> = [], add = (x: number, z: number, x1: number, z1: number, p: boolean) => legs.push([x * P, z * P, x1 * P, z1 * P, p]);
    for (const [t, p] of kind) { const x = tx(t), z = tz(t), cx = x + 0.5, cz = z + 0.5; let n = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (x + dx < 0 || z + dz < 0) continue; const o = kind.get(tile(x + dx, z + dz)); if (o === undefined) continue; n++; add(cx, cz, cx + dx / 2, cz + dz / 2, p); } if (x === gx && z === D - 1) { add(cx, cz, cx, D, p); n++; } if (!n) add(cx, cz, cx + 0.001, cz, p); }
    for (const b of this.g.buildings) { if (BUILDINGS[b.b].brush) continue; const s = sizeOf(b), d = around4(b).filter(([x, z]) => kind.has(tile(x, z))).map(([x, z]) => ({ x, z, v: (z === b.z + s.d ? 0 : 3) + Math.hypot(x + 0.5 - b.x - s.w / 2, z + 0.5 - b.z - s.d / 2) * 0.4 })).sort((p, q) => p.v - q.v)[0]; if (d) add(d.x + 0.5, d.z + 0.5, clamp(d.x + 0.5, b.x + 0.12, b.x + s.w - 0.12), clamp(d.z + 0.5, b.z + 0.12, b.z + s.d - 0.12), kind.get(tile(d.x, d.z))!); }
    add(gx + 0.5, D, gx + 0.5, D + 21, true);
    c.lineCap = 'round'; c.lineJoin = 'round'; const draw = (paved: boolean, w: number, col: string) => { c.strokeStyle = col; c.lineWidth = (w / TILE) * P; c.beginPath(); for (const [x, z, x1, z1, p] of legs) if (p === paved) { c.moveTo(x, z); c.lineTo(x1, z1); } c.stroke(); };
    for (let i = 0; i < 6; i++) { const v = Math.round((255 * (i + 1)) / 6); draw(false, 3.7 - i * 0.36, `rgb(${v},0,0)`); draw(true, 5.3 - i * 0.3, `rgb(0,${v},0)`); }
    for (const b of this.g.buildings) { const s = sizeOf(b), flat = BUILDINGS[b.b].brush; if (flat && b.b !== 'hedge' && b.b !== 'tree') continue; for (let i = 0; i < 5; i++) { const q = ((flat ? 0.2 : 1.7) - i * 0.42) * (P / TILE); c.fillStyle = `rgb(0,0,${(flat ? 20 : 34) * (i + 1)})`; c.beginPath(); c.roundRect(b.x * P - q, b.z * P - q, s.w * P + 2 * q, s.d * P + 2 * q, Math.max(1, P * 0.3 + q)); c.fill(); } }
    this.groundTex!.needsUpdate = true; this.sow(grid, W, D);
  }
  /** Tufts, wild flowers and stones on the lawn nobody has built on. */
  private sow(grid: Uint8Array, W: number, D: number): void {
    for (const m of this.wild.children) (m as THREE.InstancedMesh).dispose(); this.wild.clear(); const l: Partial<Record<Plant, Seat[]>> = {}, put = (p: Plant, x: number, z: number, s: number, a: number) => (l[p] ??= []).push({ x: x * TILE, z: z * TILE, s, a });
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const r = rng(x * 131 + z * 977 + 5), road = grid[z * W + x] === 2; if (grid[z * W + x] === 1) continue; const meadow = Math.sin(x * 0.7) + Math.sin(z * 0.9 + x * 0.35) > 0.5;
      for (let i = 0; i < (road ? 2 : meadow ? 5 : 2); i++) { const u = r(), v = r(), a = r() * 6; if (road && (Math.abs(u - 0.5) < 0.38 || Math.abs(v - 0.5) < 0.38)) continue; put('tuft', x + u, z + v, 0.6 + r() * 0.6, a); }
      if (!road && r() < (meadow ? 0.3 : 0.06)) put('bloom', x + 0.2 + r() * 0.6, z + 0.2 + r() * 0.6, 0.8 + r() * 0.5, r() * 6); if (!road && r() < 0.035) put('bush', x + 0.5, z + 0.5, 0.8 + r() * 0.4, r() * 6); if (!road && r() < 0.02) put('rock', x + r(), z + r(), 0.5 + r() * 0.5, r() * 6); }
    for (const [p, at] of Object.entries(l)) this.wild.add(plantMesh(p as Plant, at!));
  }
  private season(): void {
    const m = monthOf(this.g) + 0.5, warm = Math.cos(((m - 6.5) / 12) * Math.PI * 2) * 0.5 + 0.5, aut = Math.exp(-(((m - 10) / 1.5) ** 2)), green = clamp(warm * 1.7, 0, 1); soil.uDry.value = (1 - green) * 0.16; soil.uTint.value.set('#ffffff').lerp(new THREE.Color('#f1f2e6'), 1 - green); blade.color.set('#ffffff').lerp(new THREE.Color('#e6e6b4'), 1 - green);
    leaf.color.set('#ffffff').lerp(new THREE.Color('#ffa850'), aut * 0.8).lerp(new THREE.Color('#d9c9b0'), (1 - warm) * 0.3); this.sun.color.set('#fff4e2').lerp(new THREE.Color('#ffd9a8'), 1 - warm); this.sun.intensity = lerp(2.4, 2.75, warm);
  }

  // ---------- focus ----------
  select(s: { kind: 'building' | 'athlete'; id: number } | null): void { this.sel = s; if (s?.kind === 'building') { const p = this.placed.get(s.id); if (p) this.goal.tgt.set(p.group.position.x, 0, p.group.position.z); } }
  look(id: BuildingId): void { const p = [...this.placed.values()].find((x) => x.b.b === id); if (p) { this.goal.tgt.set(p.group.position.x, 0, p.group.position.z); this.goal.dist = 58; } }
  view(o: { x?: number; z?: number; dist?: number; yaw?: number; pitch?: number }, snap = false): void { if (o.x !== undefined) this.goal.tgt.x = o.x; if (o.z !== undefined) this.goal.tgt.z = o.z; Object.assign(this.goal, { dist: o.dist ?? this.goal.dist, yaw: o.yaw ?? this.goal.yaw, pitch: o.pitch ?? this.goal.pitch }); if (snap) { this.tgt.copy(this.goal.tgt); this.dist = this.goal.dist; this.yaw = this.goal.yaw; this.pitch = this.goal.pitch; } }

  // ---------- visitors ----------
  private hidden: THREE.Object3D[] = [];
  /** People who came for the trials line up in front of the venue. Returns false when they cannot be shown. */
  guests(list: Guest[] | null): boolean {
    for (const q of this.people) { q.prop?.dispose(); disposePerson(q.rig); } this.people = []; this.busy = false; for (const p of this.hidden) p.visible = true; this.hidden = [];
    if (!list) { if (this.back) { this.view(this.back); this.back = null; } return true; }
    if (!list.length || !this.g) return false; const y = yearOf(this.g), home = [...this.placed.values()].find((p) => p.b.lv > 0 && BUILDINGS[p.b.b].sports?.includes(list[0].sport)); if (!home) return false;
    const s = sizeOf(home.b), X = home.group.position.x, edge = home.group.position.z + (s.d / 2) * TILE, others = [...this.placed.values()].filter((p) => p !== home && BUILDINGS[p.b.b].group !== 'looks').map((p) => { const q = sizeOf(p.b); return { g: p.group, x: p.group.position.x, z: p.group.position.z, w: (q.w * TILE) / 2 + 1, d: (q.d * TILE) / 2 + 1 }; }), wide = (Math.min(7, list.length) * 2.7) / 2, inWay = (x: number, z: number, m = 0) => others.filter((o) => Math.abs(o.x - x) < o.w + m && Math.abs(o.z - z) < o.d);
    // in front of the venue, or on it when a neighbour stands too close
    const Z = [0, 2.8, 5].some((k) => inWay(X, edge + 2.4 + k, wide).length) ? edge - 5 : edge + 2.4, per = list.length > 7 ? Math.ceil(list.length / 2) : list.length, st = this.style(2); this.guestT = 0;
    list.forEach((g, i) => { const row = Math.floor(i / per), n = Math.min(per, list.length - row * per), k = i % per; const rig = buildPerson(lookOf(g.seed, g.sex, this.g.nat, g.age, y, g.sport, g.ev), wearFor(g, this.g.nat, y), 0); rig.root.visible = false; this.world.add(rig.root); const spot = spotsOf(home.b.b, home.b.lv, st).find((q) => q.sport === g.sport) ?? spotsOf(home.b.b, home.b.lv, st)[0], kind: Pose = !spot || ['swim', 'row', 'ride', 'cycle', 'climb', 'rings', 'handstand', 'leap'].includes(spot.pose) ? 'stretch' : spot.pose; this.people.push({ rig, x: X + (k - (n - 1) / 2) * 2.7, z: Z + row * 2.8, ry: 0.12 * (((i * 7) % 5) - 2), t: 0, born: 0.5 + i * 0.42, pose: kind, prop: null }); });
    this.back = { x: this.goal.tgt.x, z: this.goal.tgt.z, dist: this.goal.dist, yaw: this.goal.yaw, pitch: this.goal.pitch };
    // look from the side with the fewest buildings in the way, and lift out whatever still blocks the view
    const dist = 9 + per * 1.9, block = (yaw: number) => { const hit = new Set<THREE.Object3D>(); for (let k = 0; k <= 12; k++) for (const side of [-wide, 0, wide]) { const u = k / 12, c = dist * 0.94 * u; for (const o of inWay(X + side * (1 - u * 0.6) + Math.sin(yaw) * c, Z + 3 + Math.cos(yaw) * c)) hit.add(o.g); } return [...hit]; };
    const yaw = [0.16, -0.2, 0.5, -0.5, 0.8, -0.8].map((v) => ({ v, n: block(v).length })).sort((a, b) => a.n - b.n)[0].v; this.hidden = block(yaw); for (const o of this.hidden) o.visible = false;
    // the second row stands in the gaps of the first, as seen from here
    if (list.length > per) { const s = (1.35 + 2.8 * Math.sin(yaw)) / Math.cos(yaw) / 2; this.people.forEach((q, i) => { q.x += i < per ? -s : s; }); }
    this.view({ x: X, z: Z + (list.length > per ? 1.4 : -0.8), dist, yaw, pitch: 0.24 }); return true;
  }
  /** Everybody shows what they can do. */
  guestsGo(on: boolean): void { this.busy = on; }
  guestTag(i: number): { x: number; y: number } | null { const q = this.people[i]; if (!q || !q.rig.root.visible) return null; const v = new THREE.Vector3(q.x, 3.1, q.z).project(this.cam), b = this.canvas.getBoundingClientRect(); return { x: b.left + ((v.x + 1) / 2) * b.width, y: b.top + ((1 - v.y) / 2) * b.height }; }
  private guestFrame(dt: number): void {
    this.guestT += dt; for (const q of this.people) { const a = this.guestT - q.born; if (a < 0) continue; const R = q.rig.root; R.visible = true; const u = Math.min(1, a / 0.45), v = u - 1, e = 1 + 2.6 * v * v * v + 1.6 * v * v; R.scale.setScalar(1.28 * Math.max(0.02, e)); R.position.set(q.x, 0.05 + Math.sin(Math.min(1, a / 0.35) * Math.PI) * 0.7, q.z); R.rotation.set(0, q.ry, 0); const t = this.guestT + q.born * 3; if (this.busy) pose(q.rig, q.pose, t, (t * 0.5) % 1, 1); else pose(q.rig, a < 1.5 ? 'wave' : 'idle', t); }
  }

  // ---------- the campaign map takes over the picture ----------
  private atlas: Atlas | null = null; private atlasView: MapView | null = null;
  showMap(v: MapView | null): Atlas | null { this.atlas?.dispose(); this.atlas = v ? new Atlas(v.region, v.got, this.scene.environment) : null; this.atlasView = v; if (!v) { this.cam.aspect = 0; this.renderer.setSize(1, 1, false); } return this.atlas; }
  // ---------- every frame ----------
  frame(dt: number, moving: boolean): void {
    const c = this.canvas, w = c.clientWidth, h = c.clientHeight; if (this.atlas && this.atlasView && w && h) { const s = this.renderer.getSize(new THREE.Vector2()); if (tune(this.renderer) || s.x !== w || s.y !== h) this.renderer.setSize(w, h, false); this.atlas.frame(dt, this.renderer, w, h, this.atlasView.right, this.atlasView.top); this.lost ??= this.watch.look(this.renderer, dt); return; }
    if (!w || !h || !this.g) return; const s = this.renderer.getSize(new THREE.Vector2()); if (tune(this.renderer) || s.x !== w || s.y !== h) { this.renderer.setSize(w, h, false); this.sun.castShadow = shadows(); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    const k = this.keys, sp = this.dist * 0.75 * dt; let dx = 0, dz = 0; if (k.has('a') || k.has('arrowleft')) dx -= sp; if (k.has('d') || k.has('arrowright')) dx += sp; if (k.has('w') || k.has('arrowup')) dz -= sp; if (k.has('s') || k.has('arrowdown')) dz += sp; if (k.has('q')) this.goal.yaw -= dt * 1.4; if (k.has('e')) this.goal.yaw += dt * 1.4; if (dx || dz) { const S = Math.sin(this.goal.yaw), C = Math.cos(this.goal.yaw); this.pan(dx * C + dz * S, -dx * S + dz * C); }
    // a building carried to the edge of the screen pulls the map along
    const F = this.held; if (F && this.ghost && this.mode === 'ghost') { const b = c.getBoundingClientRect(), m = 70, ex = F.x < b.left + m ? -(1 - (F.x - b.left) / m) : F.x > b.right - m ? 1 - (b.right - F.x) / m : 0, ez = F.y < b.top + m ? -(1 - (F.y - b.top) / m) : F.y > b.bottom - m ? 1 - (b.bottom - F.y) / m : 0; if (ex || ez) { const v = this.dist * 0.7 * dt, S = Math.sin(this.goal.yaw), C = Math.cos(this.goal.yaw); this.pan((ex * C + ez * S) * v, (-ex * S + ez * C) * v); this.follow(F.x, F.y); } }
    { const H = this.hung; if (H) { const b = c.getBoundingClientRect(), m = 60, ex = H.x < b.left + m ? -1 : H.x > b.right - m ? 1 : 0, ez = H.y < b.top + 100 ? -1 : 0; if (ex || ez) { const v = this.dist * 0.5 * dt, S = Math.sin(this.goal.yaw), C = Math.cos(this.goal.yaw); this.pan((ex * C + ez * S) * v, (-ex * S + ez * C) * v); } } }
    if (this.groundDirty) { this.groundDirty = false; this.paintGround(); }
    const f = 1 - Math.exp(-dt * 9); this.tgt.lerp(this.goal.tgt, f); this.yaw += (this.goal.yaw - this.yaw) * f; this.pitch += (this.goal.pitch - this.pitch) * f; this.dist += (this.goal.dist - this.dist) * f;
    this.aim();
    const R = clamp(this.dist * 0.8, 24, 105); if (Math.abs(this.sun.shadow.camera.right - R) > R * 0.12) { Object.assign(this.sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 420 }); this.sun.shadow.camera.updateProjectionMatrix(); } const step = R / 200; this.sun.target.position.set(Math.round(this.tgt.x / step) * step, 0, Math.round(this.tgt.z / step) * step); this.sun.position.copy(this.sun.target.position).add(new THREE.Vector3(-95, 130, 88));
    tick(dt); if (moving) this.t += dt; const t = this.t; this.sail.forEach((b, i) => { b.position.x += moving ? dt * (0.7 + i * 0.2) : 0; const W = LAND[this.g.land].w * TILE; if (b.position.x > W + 120) b.position.x = -110; b.rotation.set(0, Math.PI / 2, 0.05 * Math.sin(t * 0.9 + i)); });
    if (this.hop) { const h = this.hop, p = this.placed.get(h.id); h.t += dt * 2.6; if (h.t >= 1 || !p) { p?.group.scale.set(1, 1, 1); this.hop = null; } else { const q = Math.sin(h.t * Math.PI * 3) * (1 - h.t) * 0.13 * h.k; p.group.scale.set(1 + q * 0.4, 1 - q, 1 + q * 0.4); } }
    for (const p of this.placed.values()) if (p.pop < 1) { p.pop = Math.min(1, p.pop + dt * 1.8); const q = p.pop - 1, e = 1 + 2.4 * q * q * q + 1.4 * q * q; p.group.scale.set(1, Math.max(0.05, e), 1); }
    // from far away people need no shadows of their own
    const close = this.dist < 85; for (const a of this.actors.values()) if (a.close !== close) { a.close = close; for (const r of [a.rig, a.mate]) r?.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = close; }); }
    const near = this.dist < 150; for (const a of this.actors.values()) this.act(a, dt, t, moving, near);
    const S = this.sel; this.ring.visible = false; if (S?.kind === 'athlete') { const a = this.actors.get(S.id); if (a) { this.ring.visible = true; this.ring.position.set(a.x, a.y + 0.22, a.z); const q = 1.15 + 0.08 * Math.sin(performance.now() / 220); this.ring.scale.setScalar(q); } } else if (S) { const p = this.g.buildings.find((q) => q.id === S.id); if (p) { const z = sizeOf(p); this.ring.visible = true; this.ring.position.set((p.x + z.w / 2) * TILE, 0.12, (p.z + z.d / 2) * TILE); this.ring.scale.set(z.w * TILE * 0.78, 1, z.d * TILE * 0.78); } }
    this.life(dt, t, moving);
    if (this.people.length) this.guestFrame(dt);
    this.renderer.render(this.scene, this.cam); this.lost ??= this.watch.look(this.renderer, dt);
  }
  /** Why the picture is gone, once it is. */
  lost: string | null = null; private watch = new Watch();
  /** The app is back on screen. */
  wake(): void { this.watch.soon(); }
  /** Somewhere else fills the screen: hold no more memory than needed until we are back. */
  nap(): void { this.renderer.setSize(1, 1, false); this.sun.shadow.dispose(); this.sun.shadow.map = null; }
  /** Where the camera stands, to stand there again after drawing everything anew. */
  get spot() { return { x: this.goal.tgt.x, z: this.goal.tgt.z, dist: this.goal.dist, yaw: this.goal.yaw, pitch: this.goal.pitch }; }
  private act(a: Actor & { kind?: Pose }, dt: number, t: number, moving: boolean, near: boolean): void {
    a.rig.root.visible = near || a.mode === 'train'; const L = t + a.phase, kind = a.kind ?? 'idle';
    if (moving) a.clock -= dt;
    if (a.mode === 'walk' && moving) { const n = a.path[0]; if (!n) { a.mode = a.after; a.clock = a.after === 'rest' ? 9 + (a.id % 5) * 2 : 34 + (a.id % 7) * 7; if (a.mode === 'train') { if (a.prop) a.prop.obj.visible = true; if (a.mate) a.mate.root.visible = true; if (a.boat) a.boat.g.visible = true; } } else { const dx = n[0] - a.x, dz = n[1] - a.z, d = Math.hypot(dx, dz), v = 3.1 * dt; if (d <= v) { a.x = n[0]; a.z = n[1]; a.path.shift(); } else { a.x += (dx / d) * v; a.z += (dz / d) * v; let q = Math.atan2(dx, dz) - a.ry; q = Math.atan2(Math.sin(q), Math.cos(q)); a.ry += q * Math.min(1, dt * 8); } a.y = 0.05; } }
    else if (a.clock < 0 && a.spot && moving) this.send(a, a.mode === 'train' ? 'rest' : 'train');
    if (a.mode === 'hang') { const H = this.hung; if (!H) return; const now = performance.now() / 1000, r = this.ray(H.x, H.y - 26).ray, far = Math.min(this.dist * 0.72, 60), p = r.at(far, new THREE.Vector3()), s = far * 0.034, R = a.rig.root; pose(a.rig, 'climb', now * 1.6); R.scale.setScalar(s); R.position.set(p.x, p.y - s * 0.2, p.z); R.rotation.set(0, this.yaw + Math.sin(now * 3) * 0.25, Math.sin(now * 5) * 0.1); R.visible = true; return; }
    if (a.fall > 0) a.fall = Math.max(0, a.fall - dt * 2.6);
    let tilt = 0;
    if (a.mode === 'train' && a.spot) { const [x, y, z, ry, ti] = this.spotWorld(a, t); a.x = x; a.y = y; a.z = z; a.ry = ry; tilt = ti ?? 0; }
    const R = a.rig.root;
    if (a.mode === 'walk') pose(a.rig, 'walk', L, 0, 1.5); else if (a.mode === 'rest') pose(a.rig, a.restPose, L);
    else {
      const one = kind === 'discus' ? clamp(((L * 0.24) % 1) * 1.5, 0, 1) : kind === 'leap' ? (L * 0.2) % 1 : kind === 'bow' ? clamp(((L * 0.22) % 1) * 1.6, 0, 1) : 0.3; let y = a.y;
      if (kind === 'leap') { const q = one; const p = this.placed.get(a.home)!, c = Math.cos(p.group.rotation.y), n = Math.sin(p.group.rotation.y), s = a.spot!; const lx = q < 0.62 ? s.x - 7 + (q / 0.62) * 8.8 : q < 0.8 ? s.x + 1.8 + ((q - 0.62) / 0.18) * 3 : s.x + 4.8; a.x = p.group.position.x + lx * c + s.z * n; a.z = p.group.position.z - lx * n + s.z * c; if (q < 0.62) pose(a.rig, 'sprint', L); else if (q < 0.8) { const u = (q - 0.62) / 0.18; y += Math.sin(u * Math.PI) * 1.1; pose(a.rig, 'leap', 0, u); } else pose(a.rig, 'idle', L); }
      else if (kind === 'swim') { pose(a.rig, 'swim', L); } else pose(a.rig, kind, L, one, 1);
      a.prop?.update?.(L, one, kind === 'cycle' ? 0.9 : 1); a.y = y;
      if (a.boat) { a.boat.g.position.set(a.x, -0.62, a.z); a.boat.g.rotation.y = a.ry; a.boat.row(L, 1); const C = Math.cos(a.ry), S = Math.sin(a.ry); [a.rig, a.mate].forEach((q, i) => { if (!q) return; const z = a.boat!.seats[i] * 1.2; q.root.scale.setScalar(1.05); q.root.position.set(a.x + S * z, -0.32 - q.hipY * 1.05, a.z + C * z); q.root.rotation.set(0, a.ry + Math.PI, 0); pose(q, 'row', L); a.boat!.hold(i, q); }); return; }
      if (a.mate && a.spot!.pair) { const g = kind === 'fence' ? 1.5 : kind === 'box' ? 0.62 : 0.5, fx = Math.sin(a.ry), fz = Math.cos(a.ry), m = a.mate; m.root.position.set(a.x + fx * g, a.y, a.z + fz * g); m.root.rotation.y = a.ry + Math.PI; pose(m, kind, L + 1.3); R.position.set(a.x - fx * g, a.y, a.z - fz * g); R.rotation.set(0, a.ry, 0); return; }
    }
    R.scale.setScalar(1.28); R.position.set(a.x, a.y + a.fall * a.fall * 7 + (a.mode === 'train' ? (a.prop?.lift ?? 0) * 1.28 : 0), a.z); R.rotation.set(0, a.ry, 0); if (tilt) R.rotateZ(-tilt);
  }
  // ---------- coaches and townspeople ----------
  private staff = new Map<number, { rig: Rig; key: string; x: number; z: number; ry: number }>(); private folk: Array<{ rig: Rig; x: number; z: number; ry: number; path: Array<[number, number]>; wait: number; seed: number }> = [];
  /** Coaches stand next to the people they work with. */
  private syncStaff(): void {
    if (!peopleReady()) return;
    const g = this.g, y = yearOf(g), want = new Set<number>();
    for (const c of g.coaches.slice(0, 12)) {
      const q = [...this.actors.values()].filter((a) => a.id > 0 && a.spot && g.athletes.find((x) => x.id === a.id)?.coach === c.id && a.mode !== 'hang').sort((a, b) => a.id - b.id)[0], p = q && this.placed.get(q.home); if (!q || !p || !q.spot) continue;
      const D = (sizeOf(p.b).d * TILE) / 2, s = q.spot, runs = !!s.path || s.pose === 'jog', lx = runs ? 3 + (c.id % 3) * 1.3 : s.x + 1.9, lz = runs ? D - 0.5 : Math.min(D - 0.3, s.z + 1.5), C = Math.cos(p.group.rotation.y), N = Math.sin(p.group.rotation.y), x = p.group.position.x + lx * C + lz * N, z = p.group.position.z - lx * N + lz * C, tx0 = p.group.position.x + s.x * C + s.z * N, tz0 = p.group.position.z - s.x * N + s.z * C, key = `${q.home}${Math.floor(y / 16)}`;
      want.add(c.id); let o = this.staff.get(c.id); if (o && o.key !== key) { disposePerson(o.rig); this.staff.delete(c.id); o = undefined; }
      if (!o) { const st = this.style(3), rig = buildPerson(coachLook(c, g.nat, y), { outfit: 'coach', main: st.accent, trim: st.trim, year: y }, 0); rig.root.scale.setScalar(1.28); this.world.add(rig.root); o = { rig, key, x, z, ry: 0 }; this.staff.set(c.id, o); }
      o.x = x; o.z = z; o.ry = Math.atan2(tx0 - x, tz0 - z);
    }
    for (const [id, o] of this.staff) if (!want.has(id)) { disposePerson(o.rig); this.staff.delete(id); }
    // the better we are thought of, the more people come to look
    const n = shadows() ? clamp(Math.round(g.trust / 16) + (g.buildings.some((b) => b.b === 'museum' && b.lv > 0) ? 3 : 0), 1, 9) : 2;
    while (this.folk.length > n) disposePerson(this.folk.pop()!.rig);
    while (this.folk.length < n) { const seed = 9000 + this.folk.length * 37, W = seed % 2 === 0, L = LAND[g.land], rig = buildPerson(lookOf(seed, W ? 'W' : 'M', g.nat, 24 + (seed % 40), y), { outfit: W ? 'jacket' : 'suit', main: ['#8a4a5e', '#3f6f8f', '#6a7a3f', '#b0763a', '#5a5470', '#2f7d6f'][this.folk.length % 6], trim: '#f4ead2', year: y }, 0); rig.root.scale.setScalar(1.22); this.world.add(rig.root); this.folk.push({ rig, x: (L.w / 2 + 0.5) * TILE, z: L.d * TILE + 3 + this.folk.length * 2, ry: Math.PI, path: [], wait: this.folk.length * 5, seed }); }
  }
  private life(dt: number, t: number, moving: boolean): void {
    const near = this.dist < 150, seen = !this.people.length; for (const [id, o] of this.staff) { const R = o.rig.root; R.visible = near && seen; if (!R.visible) continue; R.position.set(o.x, 0.12, o.z); R.rotation.set(0, o.ry, 0); const u = (t + id * 3.1) % 14; pose(o.rig, u < 3 ? 'clap' : u > 11.5 ? 'wave' : 'idle', t + id); }
    this.folk.forEach((f, i) => {
      const R = f.rig.root; R.visible = near && seen; if (moving && !f.path.length && (f.wait -= dt) < 0) { const l = this.g.buildings.filter((b) => b.lv > 0 && BUILDINGS[b.b].group !== 'looks' || ['pond', 'fountain', 'garden', 'statue'].includes(b.b)), L = LAND[this.g.land], k = Math.floor(t / 7 + i * 5 + f.seed) % (l.length + 1), b = l[k]; f.wait = 7 + ((i * 5 + k) % 9); const s = b && sizeOf(b); f.path = s ? this.route(f.x, f.z, (b.x + s.w / 2) * TILE + ((i % 5) - 2) * 1.3, (b.z + s.d) * TILE + 0.9) : this.route(f.x, f.z, (L.w / 2 + 0.5) * TILE, L.d * TILE + 1); }
      const n = f.path[0]; if (n && moving) { const dx = n[0] - f.x, dz = n[1] - f.z, d = Math.hypot(dx, dz), v = 2.1 * dt; if (d <= v) { f.x = n[0]; f.z = n[1]; f.path.shift(); } else { f.x += (dx / d) * v; f.z += (dz / d) * v; const q = Math.atan2(dx, dz) - f.ry; f.ry += Math.atan2(Math.sin(q), Math.cos(q)) * Math.min(1, dt * 7); } }
      if (R.visible) { R.position.set(f.x, 0.05, f.z); R.rotation.set(0, f.ry + (n ? 0 : Math.PI), 0); pose(f.rig, n ? 'walk' : (t + i * 4) % 12 < 2.5 ? 'clap' : 'idle', t + i * 1.7, 0, 1.2); }
    });
  }
  // ---------- carrying somebody ----------
  private hung: { id: number; x: number; y: number } | null = null; private dropped = 0;
  /** Somebody hangs from the finger. Returns the building underneath, or 0. */
  hang(id: number, x: number, y: number): number {
    this.hung = { id, x, y }; const q = this.actors.get(id); if (q && q.mode !== 'hang') { q.mode = 'hang'; q.path = []; if (q.prop) q.prop.obj.visible = false; if (q.mate) q.mate.root.visible = false; if (q.boat) q.boat.g.visible = false; }
    // the sign above a building counts as the building
    let near = 1e9, on = 0; for (const p of this.placed.values()) { const m = BUILDINGS[p.b.b].group !== 'looks' && this.roof(p.b.id); if (m && Math.abs(m.x - x) < 70 && y > m.y - 74 && y < m.y + 46) { const d = Math.hypot(m.x - x, m.y - 20 - y) + (p.b.b === 'hq' ? 60 : 0); if (d < near) { near = d; on = p.b.id; } } } if (on) return on;
    const p = this.pickAt(x, y - 12, true); if (p?.kind !== 'building') return 0; const b = this.g.buildings.find((q) => q.id === p.id); return b && BUILDINGS[b.b].group === 'looks' ? 0 : p.id;
  }
  /** Let go: they land where their work is now. */
  /** A building answers when somebody is put there. */
  bounce(id: number, k: number): void { if (this.placed.has(id)) this.hop = { id, t: 0, k }; }
  letGo(landed: boolean): void { const id = this.hung?.id; this.hung = null; if (id === undefined) return; const q = this.actors.get(id); if (q) { this.dropActor(q); this.actors.delete(id); } this.dropped = landed ? id : 0; if (this.g) this.syncPeople(); this.dropped = 0; const n = this.actors.get(id); if (landed && n && n.mode === 'rest') n.fall = 1; }
  private point(x: number, y: number, z: number): { x: number; y: number; far: number } | null { const v = new THREE.Vector3(x, y, z), far = v.distanceTo(this.cam.position); v.project(this.cam); if (v.z > 1 || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.2) return null; return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight, far }; }
  /** Screen position above a building, for its bubble. */
  roof(id: number): { x: number; y: number; far: number } | null { const p = this.placed.get(id); if (!p || !p.group.visible) return null; return this.point(p.group.position.x, p.top + 0.9, p.group.position.z); }
  /** Screen position above a person, and how far away they are. */
  over(id: number): { x: number; y: number; far: number } | null { const a = this.actors.get(id); return !a || a.mode === 'hang' ? null : this.point(a.x, a.y + 2.75, a.z); }
  get visiting(): boolean { return this.people.length > 0; }
  /** Screen position above an athlete, for name tags. */
  tag(id: number): { x: number; y: number } | null { const a = this.actors.get(id); if (!a) return null; const v = new THREE.Vector3(a.x, a.y + 2.9, a.z).project(this.cam), b = this.canvas.getBoundingClientRect(); return v.z > 1 ? null : { x: ((v.x + 1) / 2) * b.width, y: ((1 - v.y) / 2) * b.height }; }
  stats() { return { calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles, actors: this.actors.size }; }
  dispose(): void { clearTimeout(this.holdTimer); this.guests(null); for (const f of this.off) f(); for (const a of this.actors.values()) this.dropActor(a); this.atlas?.dispose(); this.scene.environment?.dispose(); giveBack(this.renderer); }
}
