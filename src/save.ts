/** Saves live in the browser's database (IndexedDB): three slots, each with a copy from the start of the year.
 *  localStorage is used only for the instant the page closes, or when the database is missing, and is emptied
 *  once the database is known to hold the game. */
const DB = 'world-of-sport', STORE = 'saves';
/** Where versions 1 and 2 kept their only game. It is read, and never overwritten: it stays as the untouched original. */
const FIRST = 'auto', OLD = 'world-of-sport-save', LAST = 'world-of-sport-last';
export type Slot = 1 | 2 | 3;
export const SLOTS: Slot[] = [1, 2, 3];
interface Rec { at: number; json: string; slot?: Slot }
let conn: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  return (conn ??= new Promise((ok) => {
    const give = setTimeout(() => ok(null), 4000), end = (d: IDBDatabase | null) => { clearTimeout(give); ok(d); };
    try {
      const q = indexedDB.open(DB, 1);
      q.onupgradeneeded = () => { if (!q.result.objectStoreNames.contains(STORE)) q.result.createObjectStore(STORE); };
      q.onsuccess = () => { const d = q.result; d.onversionchange = () => { d.close(); conn = null; }; d.onclose = () => { conn = null; }; end(d); };
      q.onerror = () => end(null); q.onblocked = () => end(null);
    } catch { end(null); }
  }));
}
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const d = await open(); if (!d) return null;
  return new Promise((ok) => { try { const t = d.transaction(STORE, mode), q = f(t.objectStore(STORE)); t.oncomplete = () => ok(q.result ?? null); t.onerror = t.onabort = () => ok(null); } catch { conn = null; ok(null); } });
}
const local = {
  get(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string): boolean { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k: string): void { try { localStorage.removeItem(k); } catch { /* nothing to remove */ } },
};
const readLast = (): Rec | null => { try { const r = JSON.parse(local.get(LAST) ?? 'null') as Rec | null; return r && typeof r.at === 'number' && typeof r.json === 'string' ? r : null; } catch { return null; } };
const stored = async (key: string): Promise<Rec | null> => { const r = (await run<Rec>('readonly', (s) => s.get(key))) as Rec | null; return r && typeof r.json === 'string' ? r : null; };
const key = (s: Slot) => `slot${s}`, yearKey = (s: Slot) => `slot${s}-year`;

/** Write to the database; true only once it is really there. */
async function put(k: string, r: Rec): Promise<boolean> { return (await run<IDBValidKey>('readwrite', (s) => s.put(r, k))) !== null; }
/** Drop our own localStorage copy, but only if the database already holds something as new. */
function tidy(slot: Slot, at: number): void { const l = readLast(); if (l && (l.slot ?? 1) === slot && l.at <= at) local.del(LAST); }

let busy = false, queued: { slot: Slot; r: Rec; done: Array<(ok: boolean) => void> } | null = null;
/** Save the game; resolves once this state (or a newer one) is really stored. Falls back to localStorage without a database. */
export function store(slot: Slot, json: string): Promise<boolean> {
  return new Promise((done) => {
    const r: Rec = { at: Date.now(), json, slot };
    if (queued && queued.slot !== slot) { const q = queued; void put(key(q.slot), q.r).then((ok) => q.done.forEach((f) => f(ok))); queued = null; }
    queued = { slot, r, done: [...(queued?.done ?? []), done] }; void drain();
  });
}
async function drain(): Promise<void> {
  if (busy) return; busy = true;
  while (queued) { const q: NonNullable<typeof queued> = queued; queued = null; let ok = await put(key(q.slot), q.r); if (ok) { tidy(q.slot, q.r.at); if (q.slot === 1) local.del(OLD); } else ok = local.set(LAST, JSON.stringify(q.r)); q.done.forEach((f) => f(ok)); }
  busy = false;
}
/** The page is closing: a synchronous copy, and a database write that may or may not finish. */
export function storeNow(slot: Slot, json: string): void { const r: Rec = { at: Date.now(), json, slot }; local.set(LAST, JSON.stringify(r)); void put(key(slot), r); }
/** A second copy, renewed every January, in case the newest one ever turns out unreadable. */
export const keepYear = (slot: Slot, json: string) => put(yearKey(slot), { at: Date.now(), json, slot });
export async function erase(slot: Slot): Promise<void> {
  const l = readLast(); if (l && (l.slot ?? 1) === slot) local.del(LAST);
  if (slot === 1) { local.del(OLD); await run('readwrite', (s) => s.delete(FIRST)); }
  await run('readwrite', (s) => s.delete(key(slot))); await run('readwrite', (s) => s.delete(yearKey(slot)));
}
export interface Found<T> { slot: Slot; at: number; game: T | null; /** the newest copy could not be read */ trouble?: 'newer' | 'broken'; /** so this is an older copy */ older?: boolean; json: string }
/** What each slot holds: the newest readable copy, wherever it is, and an honest word if a newer one could not be read. */
export async function slots<T>(read: (json: string) => { ok: true; g: T } | { ok: false; why: 'newer' | 'broken' }): Promise<Array<Found<T> | null>> {
  const last = readLast(), out: Array<Found<T> | null> = [];
  for (const slot of SLOTS) {
    const main = await stored(key(slot)), all: Rec[] = [];
    if (main) all.push(main); if (last && (last.slot ?? 1) === slot) all.push(last);
    if (slot === 1 && !main) { const f = await stored(FIRST), o = local.get(OLD); if (f) all.push(f); if (o) all.push({ at: 0, json: o }); }
    all.sort((a, b) => b.at - a.at); const year = await stored(yearKey(slot)); if (year) all.push(year);
    let trouble: 'newer' | 'broken' | undefined, hit: Found<T> | null = null;
    for (const r of all) { const q = read(r.json); if (q.ok) { hit = { slot, at: r.at, game: q.g, trouble, older: !!trouble, json: r.json }; break; } trouble ??= q.why; }
    if (!hit && all.length) hit = { slot, at: all[0].at, game: null, trouble, json: all[0].json };
    out.push(hit);
  }
  return out;
}
