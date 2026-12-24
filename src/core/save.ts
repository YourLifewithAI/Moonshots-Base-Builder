/** Save/load: one JSON blob in IndexedDB (idb-keyval). Terrain is never saved —
 *  it regenerates deterministically from (siteId, seed), then the flatten
 *  history is replayed in order. state.version stays 1: the tech tree carries
 *  its own techSchema, migrated by research.migrateTechSchema in game.loadFrom.
 *
 *  Two shapes share the key (docs/20 §4.4). v1, `{ state, camera?, savedAt }`, is a solo game and loads as SOLO
 *  forever: `asV2` wraps it in a solo Moon. v2, `{ version: 2, moon, player, rivals, camera?, savedAt }`, is a
 *  game with a faction: the shared Moon, the player's base and each rival's (stripped: `stripForRivalSave`). */
import { get, set, del } from 'idb-keyval';
import type { GameState } from './state';
import { moonFromState, type FactionId, type MoonState } from './moon';

const KEY = 'mbb-save-v1';
/** the synchronous copy, written as the page hides or goes away (a page that
 *  closes or reloads, or a background tab iOS kills, can be gone before the
 *  database write lands); the newer of it and the database wins at load */
const SYNC_KEY = 'mbb-save-v1-sync';
/** the page of the game that started last, kept where a page that is going away
 *  can read it without waiting; the lock every page holds has the same name */
const PAGE_KEY = 'mbb-save-v1-page';
const PAGE = Math.random().toString(36).slice(2);
/** no other page of the game was open when this one started */
let startedAlone = false;

/** Make this page known to the others (once, at boot). It holds a lock for as
 *  long as it lives, which the browser lets go of however the page ends. Where
 *  there is no Web Locks API it never counts as the only one. */
export function announcePage(): void {
  // a page brought back from the back/forward cache has been away: it can no longer say it is the only one, and the
  // others must hear of it
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    startedAlone = false;
    try { localStorage.setItem(PAGE_KEY, PAGE); } catch { /* no storage */ }
  });
  navigator.locks?.request(PAGE_KEY, { mode: 'shared' }, async () => {
    // (lock, then name, then look: of two pages starting together, the one whose name stays sees the other's lock)
    localStorage.setItem(PAGE_KEY, PAGE);
    const { held = [] } = await navigator.locks.query();
    startedAlone = held.filter((l) => l.name === PAGE_KEY).length === 1;
    await new Promise<never>(() => {});
  }).catch(() => { /* no storage, no lock: never the only one */ });
}

/** this page has been the only one of the game since it started */
export function onlyPage(): boolean {
  try { return startedAlone && localStorage.getItem(PAGE_KEY) === PAGE; } catch { return false; }
}

export interface SaveBlob {
  state: GameState;
  // (saves from before walk mode was removed also carry a `player` block: nothing reads it)
  /** the isometric view's preset (player/isoCam.ts CameraPreset): the yaw step,
   *  the tilt (0 low, 1 high) and the zoom distance (m); absent in older saves,
   *  which load with the default view */
  camera?: { step: number; tilt: number; dist: number };
  savedAt: number;
}

/** A saved game with a Moon (docs/20 §4.4). */
export interface SaveBlobV2 {
  version: 2;
  moon: MoonState;
  /** the player's base */
  player: GameState;
  /** every rival that has landed (a faction that lands later is created when the Moon's clock reaches its day) */
  rivals: { faction: FactionId; state: GameState }[];
  camera?: SaveBlob['camera'];
  savedAt: number;
}

/** Either shape, as it is stored. */
export type SaveFile = SaveBlob | SaveBlobV2;

export const isV2 = (b: SaveFile): b is SaveBlobV2 => (b as SaveBlobV2).version === 2;

/** The whole file as a v2: a v1 is a SOLO game (its state, a Moon synthesised from it with no player, no
 *  rivals and race phase 'solo'). A v2 is returned as it is. */
export function asV2(file: SaveFile): SaveBlobV2 {
  if (isV2(file)) return file;
  return { version: 2, moon: moonFromState(file.state), player: file.state, rivals: [], camera: file.camera, savedAt: file.savedAt };
}

/** A rival's state as it is saved: a shallow copy without what nobody reads again (the logs, the alerts, the flatten
 *  history, the pits' height delta, the extraction zones, the haul routes). The flat terrain regenerates from the
 *  site and the seed. The live state is not touched. */
export function stripForRivalSave(state: GameState): GameState {
  const s: GameState = { ...state };
  s.log = [];
  s.alerts = [];
  s.alertSnooze = {};
  s.flattens = [];
  s.terrain = { ...state.terrain, delta: '' };
  s.hazards = { ...state.hazards, log: [] };
  s.flare = { ...state.flare, log: [] };
  s.auto = { ...state.auto, log: [] };
  delete s.zones;
  const bare = <T extends { route?: unknown }>(h: T): T => { if (!h.route) return h; const { route: _r, ...rest } = h; return rest as T; };
  s.buildings = state.buildings.map((b) => (b.haul?.route ? { ...b, haul: bare(b.haul) } : b));
  s.haulers = state.haulers.map((u) => (u.haul?.route ? { ...u, haul: bare(u.haul) } : u));
  return s;
}

/** `dropCopy`: once the database holds this save, remove the copy that was there when it began. That copy is the older
 *  game whatever its time stamp says (a computer clock set back would rank it the newer). */
export async function saveGame(blob: SaveFile, sync = false, dropCopy = false): Promise<void> {
  if (sync) {
    try { localStorage.setItem(SYNC_KEY, JSON.stringify(blob)); } catch { /* quota: the database copy only */ }
  }
  let older: string | null = null;
  if (dropCopy) {
    // a browser may refuse localStorage and still have the database: reading it must not stop the save
    try { older = localStorage.getItem(SYNC_KEY); } catch { /* no copy to retire */ }
  }
  try {
    await set(KEY, JSON.parse(JSON.stringify(blob)));
    if (older !== null && localStorage.getItem(SYNC_KEY) === older) localStorage.removeItem(SYNC_KEY);
  } catch {
    try { localStorage.setItem(KEY, JSON.stringify(blob)); } catch { /* storage unavailable */ }
  }
}

/** The save as it is stored, v1 or v2 (the newer of the synchronous copy and the database). */
export async function loadSave(): Promise<SaveFile | null> {
  const main = await loadMain();
  const copy = readLocal(SYNC_KEY);
  return copy && (!main || (copy.savedAt ?? 0) > (main.savedAt ?? 0)) ? copy : main;
}

/** The save in v1's shape, for a Game that does not know the Moon yet: a v2 collapses to its player's base. The
 *  integrated Game calls `loadSave`. */
export async function loadGame(): Promise<SaveBlob | null> {
  const f = await loadSave();
  return f && (isV2(f) ? { state: f.player, camera: f.camera, savedAt: f.savedAt } : f);
}

const valid = (v: SaveFile | null | undefined): v is SaveFile =>
  !!v && ((v as SaveBlobV2).version === 2 ? (v as SaveBlobV2).player?.version === 1 && (v as SaveBlobV2).moon?.version === 2
    : (v as SaveBlob).state?.version === 1);

async function loadMain(): Promise<SaveFile | null> {
  try {
    const v = await get<SaveFile>(KEY);
    if (valid(v)) return v;
  } catch { /* fall through */ }
  return readLocal(KEY);
}

function readLocal(key: string): SaveFile | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const v = JSON.parse(raw) as SaveFile;
      if (valid(v)) return v;
    }
  } catch { /* no save */ }
  return null;
}

export async function clearSave(): Promise<void> {
  try { await del(KEY); } catch { /* ignore */ }
  try { localStorage.removeItem(KEY); localStorage.removeItem(SYNC_KEY); } catch { /* ignore */ }
}
