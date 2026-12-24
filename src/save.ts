/** Saves live in the browser's database (IndexedDB). localStorage is used only for the instant the page
 *  closes, or when the database is missing, and is emptied once the database is known to hold the game. */
const DB = 'world-of-sport', STORE = 'saves', SLOT = 'auto';
const OLD = 'world-of-sport-save', LAST = 'world-of-sport-last';
interface Rec { at: number; json: string }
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
const stored = async (): Promise<Rec | null> => { const r = (await run<Rec>('readonly', (s) => s.get(SLOT))) as Rec | null; return r && typeof r.json === 'string' ? r : null; };

/** Write to the database; true only once it is really there. */
async function put(r: Rec): Promise<boolean> { const k = await run<IDBValidKey>('readwrite', (s) => s.put(r, SLOT)); return k !== null; }
/** Drop our own localStorage copies, but only those the database already covers. */
function tidy(at: number): void { local.del(OLD); const l = readLast(); if (l && l.at <= at) local.del(LAST); }

let busy = false, queued: Rec | null = null;
/** Save the game. Falls back to localStorage when there is no database. */
export async function store(json: string): Promise<boolean> {
  const r = { at: Date.now(), json };
  if (busy) { queued = r; return true; }
  busy = true; let ok = await put(r); busy = false;
  if (ok) tidy(r.at); else ok = local.set(LAST, JSON.stringify(r));
  if (queued) { const q = queued; queued = null; return store(q.json); }
  return ok;
}
/** The page is closing: a synchronous copy, and a database write that may or may not finish. */
export function storeNow(json: string): void { const r = { at: Date.now(), json }; local.set(LAST, JSON.stringify(r)); void put(r); }

/** Newest readable save, whichever place holds it. `usable` turns text into a game or null. */
export async function load<T>(usable: (json: string) => T | null): Promise<T | null> {
  const all: Rec[] = [], d = await stored(), l = readLast(), o = local.get(OLD);
  if (d) all.push(d); if (l) all.push(l); if (o) all.push({ at: 0, json: o });
  all.sort((a, b) => b.at - a.at);
  for (const r of all) {
    const g = usable(r.json); if (!g) continue;
    // move a localStorage copy into the database, check it arrived, and only then remove it
    if (r !== d) { if (await put(r)) { const back = await stored(); if (back && back.json === r.json) tidy(r.at); } } else tidy(r.at);
    return g;
  }
  return null;
}
