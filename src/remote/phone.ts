/* The phone's side: follows the room, takes a seat and sends taps. The big screen decides what they do. */
import { createSignal } from '../store';
import type { Intent, PhoneView } from './protocol';

export type PhoneStatus = 'connecting' | 'on' | 'gone' | 'closed';

export const phone = {
  status: 'connecting' as PhoneStatus,
  view: null as PhoneView | null,
  /** When the view arrived, to count down the HITSTER! time on this phone's clock. */
  at: 0,
  claims: [] as { seat: number; online: boolean }[],
  /** The seat the server has for this phone. */
  mine: null as number | null,
  /** The seat this phone wants, also after a reload or a lost connection. */
  seat: null as number | null,
  /** A tap the big screen did not take. */
  refused: 0,
};
export const phoneSignal = createSignal('phone');
const set = (patch: Partial<typeof phone>) => {
  Object.assign(phone, patch);
  phoneSignal.emit();
};

const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null) => {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* private mode */
    }
  },
};

const random = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^\w-]/g, '');
export const phoneId = store.get('songstar-phone') || random();
store.set('songstar-phone', phoneId);

let code = '';
let source: EventSource | null = null;
let retry = 0;
let missing = 0;

const post = (path: string, body: unknown) =>
  fetch(`/api/room/${code}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** Claims on their way; until they arrive the server still names the old holder. */
let claiming = 0;
async function claim(seat: number | null) {
  claiming++;
  await post('claim', { phone: phoneId, seat }).catch(() => {});
  claiming--;
}

function connect() {
  source?.close();
  const es = (source = new EventSource(`/api/room/${code}/events?phone=${phoneId}`));
  es.onopen = () => {
    missing = 0;
    set({ status: 'on' });
  };
  es.addEventListener('view', (e) => set({ view: JSON.parse((e as MessageEvent).data), at: Date.now() }));
  es.addEventListener('claims', (e) => {
    const { list, mine } = JSON.parse((e as MessageEvent).data);
    const unseated = phone.seat !== null && mine !== phone.seat && !claiming;
    /* taken over by another phone, maybe while this one was asleep: back to choosing */
    const lost = unseated && list.some((c: { seat: number }) => c.seat === phone.seat);
    if (lost) store.set('songstar-seat-' + code, null);
    set({ claims: list, mine, ...(lost ? { seat: null } : {}) });
    /* the server may have restarted and forgotten who sat where */
    if (unseated && !lost) void claim(phone.seat);
  });
  es.addEventListener('closed', () => {
    es.close();
    set({ status: 'closed' });
  });
  es.onerror = () => {
    if (es.readyState !== EventSource.CLOSED) return set({ status: 'connecting' });
    /* refused: the room is unknown, maybe only until the big screen brings it back after a restart */
    es.close();
    missing++;
    set({ status: missing > 20 ? 'gone' : 'connecting' });
    clearTimeout(retry);
    retry = window.setTimeout(connect, 3000);
  };
}

export async function joinRoom(c: string) {
  code = c;
  const saved = store.get('songstar-seat-' + code);
  set({ seat: saved === null ? null : Number(saved) });
  try {
    const res = await fetch(`/api/room/${code}`);
    if (res.status === 404 || res.status === 401) return set({ status: 'gone' });
  } catch {
    /* offline for now: the stream keeps trying */
  }
  connect();
}

export async function takeSeat(seat: number | null) {
  store.set('songstar-seat-' + code, seat === null ? null : String(seat));
  set({ seat });
  await claim(seat);
}

export async function send(intent: Intent) {
  if (phone.seat === null) return;
  navigator.vibrate?.(15);
  try {
    const res = await post('act', { phone: phoneId, seat: phone.seat, intent });
    const { ok } = await res.json();
    if (!ok) set({ refused: Date.now() });
  } catch {
    set({ refused: Date.now() });
  }
}
