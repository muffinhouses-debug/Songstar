/* The big screen's side of playing by phone: opens a room on the server, sends it the game as the phones may see it,
   and runs what the phones tap, if the rules allow it. The room survives a reload and an update of the page; after a
   restart of the server it is brought back under the same code, so the phones reconnect by themselves. */
import { run } from '../input/controller';
import { keep } from '../live/keep';
import { S, createSignal, listen } from '../store';
import { phoneCommand, sendable, viewOf, type Intent } from './protocol';

const SAVED = 'songstar-room';

export type RoomStatus = 'off' | 'opening' | 'on' | 'error';
export const room = keep('room', () => ({
  code: '',
  key: '',
  status: 'off' as RoomStatus,
  claims: [] as { seat: number; online: boolean }[],
  /** The view last sent, to send only changes. */
  sent: '',
}));
export const roomSignal = createSignal('room');

const set = (patch: Partial<typeof room>) => {
  Object.assign(room, patch);
  roomSignal.emit();
};

export const joinUrl = () => `${location.origin}/r/${room.code}`;
/** Seats that have a phone connected right now. */
export const phoneSeats = () => room.claims.filter((c) => c.online).map((c) => c.seat);

const api = (path: string, init?: RequestInit) => fetch(`/api/room/${room.code}${path}?key=${encodeURIComponent(room.key)}`, init);

let source: EventSource | null = null;
let alive: AbortSignal | null = null;
let retry = 0;

function connect() {
  if (!alive || alive.aborted || !room.code) return;
  source?.close();
  const es = (source = new EventSource(`/api/room/${room.code}/host?key=${encodeURIComponent(room.key)}`));
  es.onopen = () => {
    room.sent = '';
    set({ status: 'on' });
    void push();
  };
  es.addEventListener('claims', (e) => set({ claims: JSON.parse((e as MessageEvent).data) }));
  es.addEventListener('act', (e) => {
    const { seat, intent } = JSON.parse((e as MessageEvent).data) as { seat: number; intent: Intent };
    const c = phoneCommand(S, seat, intent);
    if (c) run(c);
  });
  es.onerror = () => {
    if (es.readyState !== EventSource.CLOSED) return set({ status: 'opening' });
    /* refused: the server restarted and forgot the room, or is down; bring it back as soon as it answers */
    set({ status: 'opening' });
    clearTimeout(retry);
    retry = window.setTimeout(() => void resume(), 3000);
  };
}

async function resume() {
  if (!room.code || !alive || alive.aborted) return;
  try {
    const res = await api('/resume', { method: 'POST' });
    if (res.ok) return connect();
    if (res.status === 401) return set({ status: 'error' });
  } catch {
    /* offline */
  }
  clearTimeout(retry);
  retry = window.setTimeout(() => void resume(), 5000);
}

/** Opens a room for the phones, or keeps the one that is open. */
export async function openRoom() {
  if (room.code) return;
  set({ status: 'opening' });
  try {
    const res = await fetch('/api/room', { method: 'POST' });
    if (!res.ok) throw new Error(String(res.status));
    const { code, key } = await res.json();
    try {
      localStorage.setItem(SAVED, JSON.stringify({ code, key }));
    } catch {
      /* private mode: the room lasts until the reload */
    }
    set({ code, key });
    connect();
  } catch {
    set({ status: 'error' });
  }
}

let busy = false;
let again = false;
async function push() {
  if (room.status !== 'on') return;
  const now = JSON.stringify(viewOf(S));
  if (now === room.sent) return;
  if (busy) return void (again = true);
  busy = true;
  room.sent = now;
  try {
    const res = await api('/view', { method: 'PUT', body: JSON.stringify(sendable(S)) });
    if (!res.ok) room.sent = '';
  } catch {
    room.sent = '';
  }
  busy = false;
  if (again) {
    again = false;
    void push();
  }
}

/** Ends the room: the phones are told the game is over here. */
export function closeRoom() {
  source?.close();
  source = null;
  clearTimeout(retry);
  try {
    localStorage.removeItem(SAVED);
  } catch {
    /* nothing saved */
  }
  if (room.code) void api('', { method: 'DELETE' }).catch(() => {});
  set({ code: '', key: '', status: 'off', claims: [], sent: '' });
}

export function startRoom(signal: AbortSignal) {
  alive = signal;
  const stop = listen(() => void push());
  signal.addEventListener('abort', () => {
    stop();
    source?.close();
    source = null;
    clearTimeout(retry);
  });
  if (room.code) return connect();
  /* a room from before the reload */
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED) || 'null');
    if (saved?.code && saved?.key) {
      set({ code: saved.code, key: saved.key, status: 'opening' });
      void resume();
    }
  } catch {
    /* nothing saved */
  }
}
