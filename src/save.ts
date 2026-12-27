/** Saves that survive a tablet: three slots, each kept in two separate places on the device.
 *  1. The browser's database (IndexedDB) after every change, and a copy from the start of each year.
 *  2. A second copy in the browser's file store (Cache Storage), at once when the database fails and every few seconds otherwise.
 *  localStorage only holds the copy made in the instant the page closes, and is emptied once the database has the game.
 *  Nothing here waits for ever: a store that does not answer is dropped, opened again, and reported if it stays silent. */
const DB = 'world-of-sport', STORE = 'saves', SPARE = 'world-of-sport-saves';
/** Where versions 1 and 2 kept their only game. It is read, and never overwritten: it stays as the untouched original. */
const FIRST = 'auto', OLD = 'world-of-sport-save', LAST = 'world-of-sport-last';
export type Slot = 1 | 2 | 3;
export const SLOTS: Slot[] = [1, 2, 3];
/** `by` is the window that wrote it; `base` is the time of the copy that window had started from. */
interface Rec { at: number; json: string; slot?: Slot; by?: string; base?: number }
type Got<T> = { ok: true; v: T } | { ok: false; /** there is no such store here, as opposed to one that does not answer */ none?: boolean };
/** 'taken': another window has saved this slot since; ours must not go over it. */
export type Kept = 'ok' | 'taken' | 'no';
const ME = Math.random().toString(36).slice(2) + Date.now().toString(36), NO = { ok: false } as const, WAIT = 3000;
const soon = <T,>(p: Promise<T>, ms: number, late: T): Promise<T> => new Promise((ok) => { const t = setTimeout(() => ok(late), ms); p.then((v) => { clearTimeout(t); ok(v); }, () => { clearTimeout(t); ok(late); }); });

// ---------- the database ----------
type Conn = Promise<IDBDatabase | null | 'none'>;
let conn: Conn | null = null;
/** Forget the connection: after sleep it may look alive and never answer again. */
export function wake(): void { const c = conn; conn = null; void c?.then((d) => { if (d && d !== 'none') d.close(); }); }
function open(): Conn {
  if (conn) return conn;
  const mine: Conn = new Promise((ok) => {
    const drop = () => { if (conn === mine) conn = null; }, t = setTimeout(() => { drop(); ok(null); }, WAIT);
    try {
      const q = indexedDB.open(DB, 1);
      q.onupgradeneeded = () => { if (!q.result.objectStoreNames.contains(STORE)) q.result.createObjectStore(STORE); };
      q.onsuccess = () => { const d = q.result; d.onversionchange = () => { d.close(); drop(); }; d.onclose = drop; clearTimeout(t); ok(d); };
      q.onerror = () => { clearTimeout(t); drop(); ok(null); };
    } catch { clearTimeout(t); ok('none'); }
  });
  return (conn = mine);
}
/** One piece of work in the database, tried again on a new connection if the first goes silent. */
async function work<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore, give: (v: T) => void) => void): Promise<Got<T>> {
  for (let go = 0; go < 2; go++) {
    const d = await open(); if (d === 'none') return { ok: false, none: true }; if (!d) continue;
    const r = await soon(new Promise<Got<T>>((ok) => {
      try { let v: T; const t = d.transaction(STORE, mode, { durability: 'strict' }); t.oncomplete = () => ok({ ok: true, v }); t.onerror = t.onabort = () => ok(NO); f(t.objectStore(STORE), (x) => { v = x; }); } catch { ok(NO); }
    }), WAIT, NO);
    if (r.ok) return r; wake();
  }
  return NO;
}
const real = (r: unknown): Rec | null => (r && typeof (r as Rec).json === 'string' ? (r as Rec) : null);
const read = (k: string) => work<Rec | null>('readonly', (s, give) => { const q = s.get(k); q.onsuccess = () => give(real(q.result)); });
const drop = (k: string) => work<void>('readwrite', (s, give) => { s.delete(k); give(); });
const write = (k: string, r: Rec) => work<void>('readwrite', (s, give) => { s.put(r, k); give(); });
/** Save, unless another window got there first. Looking and writing are one step, so nothing can slip in between. */
const claim = (slot: Slot, r: Rec) => work<Kept>('readwrite', (s, give) => { const q = s.get(key(slot)); q.onsuccess = () => { if (theirs(real(q.result), r.base ?? 0)) give('taken'); else { s.put(r, key(slot)); give('ok'); } }; });
const theirs = (r: Rec | null, base: number) => !!r && !!r.by && r.by !== ME && r.at > base;

// ---------- the second copy ----------
const spareUrl = (slot: Slot) => new URL(`saved/${slot}`, document.baseURI).href;
const hasSpare = () => typeof caches === 'object' && !!caches;
async function spareWrite(slot: Slot, r: Rec): Promise<boolean> { if (!hasSpare()) return false; return soon((async () => { const c = await caches.open(SPARE); await c.put(spareUrl(slot), new Response(JSON.stringify(r), { headers: { 'content-type': 'application/json' } })); return true; })(), WAIT, false); }
async function spareRead(slot: Slot): Promise<Rec | null> { if (!hasSpare()) return null; return soon((async () => { const q = await (await caches.open(SPARE)).match(spareUrl(slot)); return q ? real(await q.json()) : null; })(), WAIT, null); }
async function spareDrop(slot: Slot): Promise<void> { if (hasSpare()) await soon((async () => { await (await caches.open(SPARE)).delete(spareUrl(slot)); })(), WAIT, undefined); }
let copied = 0, copyTimer: ReturnType<typeof setTimeout> | undefined, pending: (() => void) | null = null;
function copyLater(slot: Slot, r: Rec): void { clearTimeout(copyTimer); pending = () => { pending = null; clearTimeout(copyTimer); copied = Date.now(); void spareWrite(slot, r); }; copyTimer = setTimeout(pending, Math.max(0, copied + 8000 - Date.now())); }
/** Going to sleep with nothing new to save: only finish the second copy. */
export const copyNow = () => pending?.();

// ---------- the closing copy ----------
const local = {
  get(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string): boolean { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k: string): void { try { localStorage.removeItem(k); } catch { /* nothing to remove */ } },
};
const readLast = (): Rec | null => { try { const r = JSON.parse(local.get(LAST) ?? 'null') as Rec | null; return r && typeof r.at === 'number' && typeof r.json === 'string' ? r : null; } catch { return null; } };
const key = (s: Slot) => `slot${s}`, yearKey = (s: Slot) => `slot${s}-year`;
/** Drop our own localStorage copy, but only if the database already holds something as new. */
function tidy(slot: Slot, at: number): void { const l = readLast(); if (l && (l.slot ?? 1) === slot && l.at <= at) local.del(LAST); }

// ---------- saving ----------
/** The newest copy of each slot this window has loaded or written itself. */
const known: Partial<Record<Slot, number>> = {};
/** This window now plays this slot, starting from the copy of that moment (0 for a new game). */
export function own(slot: Slot, at: number): void { known[slot] = at; }
const record = (slot: Slot, json: string): Rec => ({ at: Math.max(Date.now(), (known[slot] ?? 0) + 1), json, slot, by: ME, base: known[slot] ?? 0 });
let busy = false, queued: { slot: Slot; json: string; done: Array<(k: Kept) => void> } | null = null;
/** Save the game; resolves once this state (or a newer one) is really stored somewhere that lasts. */
export function store(slot: Slot, json: string): Promise<Kept> {
  return new Promise((done) => { queued = { slot, json, done: [...(queued?.slot === slot ? queued.done : []), done] }; void drain(); });
}
async function drain(): Promise<void> {
  if (busy) return; busy = true;
  while (queued) {
    const q: NonNullable<typeof queued> = queued; queued = null; const r = record(q.slot, q.json), w = await claim(q.slot, r); let k: Kept = w.ok ? w.v : 'no';
    if (k === 'ok') { tidy(q.slot, r.at); if (q.slot === 1) local.del(OLD); copyLater(q.slot, r); }
    else if (k === 'no') k = (await spareWrite(q.slot, r)) || local.set(LAST, JSON.stringify(r)) ? 'ok' : 'no';
    if (k === 'ok') known[q.slot] = Math.max(known[q.slot] ?? 0, r.at); q.done.forEach((f) => f(k));
  }
  busy = false;
}
/** The page is closing or going to sleep: a copy that is ready at once, and the two lasting ones, which may or may not finish. */
export function storeNow(slot: Slot, json: string): void { const r = record(slot, json); local.set(LAST, JSON.stringify(r)); clearTimeout(copyTimer); pending = null; void spareWrite(slot, r); void claim(slot, r).then((w) => { if (w.ok && w.v === 'ok') { known[slot] = Math.max(known[slot] ?? 0, r.at); tidy(slot, r.at); } }); }
/** Has another window saved this slot since we did? Asked whenever the game wakes up. */
export async function taken(slot: Slot): Promise<boolean> { const r = await read(key(slot)); return r.ok && theirs(r.v, known[slot] ?? 0); }
/** Read back what is stored and compare it. */
export async function holds(slot: Slot, json: string): Promise<boolean> { const r = await read(key(slot)); if (r.ok && r.v) return r.v.json === json; return ((await spareRead(slot)) ?? readLast())?.json === json; }
/** One more copy, renewed every January, in case the newest one ever turns out unreadable. */
export const keepYear = (slot: Slot, json: string) => write(yearKey(slot), { at: Date.now(), json, slot });
export async function erase(slot: Slot): Promise<void> {
  clearTimeout(copyTimer); pending = null; const l = readLast(); if (l && (l.slot ?? 1) === slot) local.del(LAST);
  await spareDrop(slot); if (slot === 1) { local.del(OLD); await drop(FIRST); }
  await drop(key(slot)); await drop(yearKey(slot));
}

// ---------- loading ----------
export interface Found<T> { slot: Slot; at: number; /** the time of the newest copy, readable or not: playing on from here replaces it */ top: number; game: T | null; /** the newest copy could not be read */ trouble?: 'newer' | 'broken'; /** so this is an older copy */ older?: boolean; json: string }
/** `silent`: the database did not answer, so an empty slot may not be empty at all. */
export type Shelf<T> = Array<Found<T> | null> & { silent?: boolean };
/** A copy made by a window that did not know about the newer game in the database. */
const stale = (r: Rec, main: Rec | null) => !!main?.by && r.by !== main.by && main.at > (r.base ?? 0);
/** What each slot holds: the newest readable copy, wherever it is, and an honest word if a newer one could not be read. */
export async function slots<T>(parse: (json: string) => { ok: true; g: T } | { ok: false; why: 'newer' | 'broken' }): Promise<Shelf<T>> {
  const last = readLast(), out: Shelf<T> = [], spares = SLOTS.map((s) => spareRead(s));
  for (const slot of SLOTS) {
    const m: Got<Rec | null> = out.silent ? NO : await read(key(slot)), main = m.ok ? m.v : null, all: Rec[] = []; if (!m.ok && !m.none) out.silent = true;
    if (main) all.push(main); const spare = await spares[slot - 1]; for (const r of [last && (last.slot ?? 1) === slot ? last : null, spare]) if (r && !stale(r, main)) all.push(r);
    if (slot === 1 && !main && m.ok) { const f = await read(FIRST); if (f.ok && f.v) all.push(f.v); }
    if (slot === 1 && !main) { const o = local.get(OLD); if (o) all.push({ at: 0, json: o }); }
    all.sort((a, b) => b.at - a.at); const year = m.ok ? await read(yearKey(slot)) : NO; if (year.ok && year.v) all.push(year.v);
    let trouble: 'newer' | 'broken' | undefined, hit: Found<T> | null = null;
    for (const r of all) {
      const q = parse(r.json); if (!q.ok) { trouble ??= q.why; if (q.why === 'newer') break; continue; }
      // a newer copy found elsewhere goes back into the database straight away
      if (!trouble && m.ok && r !== main && r.at > (main?.at ?? 0)) { const w = await write(key(slot), r); if (w.ok) tidy(slot, r.at); }
      hit = { slot, at: r.at, top: all[0].at, game: q.g, trouble, older: !!trouble, json: r.json }; break;
    }
    if (!hit && all.length) hit = { slot, at: all[0].at, top: all[0].at, game: null, trouble, json: all[0].json };
    out.push(hit);
  }
  return out;
}

// ---------- the campaign's stars ----------
/** Kept outside the three slots, in the same places as a game: deleting a saved game never costs a star. */
const STARS = 'stars', starsUrl = () => new URL(`saved/${STARS}`, document.baseURI).href;
export async function starsRead(): Promise<string[]> {
  const [d, s] = await Promise.all([read(STARS), hasSpare() ? soon((async () => { const q = await (await caches.open(SPARE)).match(starsUrl()); return q ? real(await q.json()) : null; })(), WAIT, null) : null]);
  return [d.ok ? d.v?.json : null, s?.json].filter((x): x is string => !!x);
}
export async function starsWrite(json: string): Promise<void> {
  const r: Rec = { at: Date.now(), json }; await Promise.all([write(STARS, r), hasSpare() ? soon((async () => { await (await caches.open(SPARE)).put(starsUrl(), new Response(JSON.stringify(r), { headers: { 'content-type': 'application/json' } })); })(), WAIT, undefined) : null]);
}
