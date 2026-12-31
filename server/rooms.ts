/* Rooms for playing along by phone. The big screen (the host) runs the game; the server only passes messages:
   the host's view of the game to every phone, and what a phone taps back to the host, which checks it like a
   controller button. Rooms live in memory and end some hours after their host was last seen. */
import { randomBytes } from 'node:crypto';

/* no letters that are easily mixed up: 0/O, 1/I/L */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 5;
const MAX_ROOMS = 200;
const MAX_SEATS = 8;
export const ROOM_HOURS = 12;

export type Send = (event: string, data: string) => void;

export interface Room {
  code: string;
  key: string;
  /** The last view the host sent, as JSON. */
  view: string | null;
  /** Which phone holds which seat (player number). */
  claims: Map<number, string>;
  hosts: Set<Send>;
  /** Open phone streams, with the phone they belong to. */
  phones: Map<Send, string>;
  seen: number;
}

const INTENTS = new Set(['hitster', 'gap', 'lock', 'skip', 'next', 'earn']);

/** What a phone may ask for; anything else is dropped before it reaches the host. */
export function parseIntent(x: unknown): { t: string; i?: number } | null {
  const o = x as { t?: unknown; i?: unknown } | null;
  if (!o || typeof o !== 'object' || typeof o.t !== 'string' || !INTENTS.has(o.t)) return null;
  if (o.t === 'gap') return Number.isInteger(o.i) && (o.i as number) >= 0 && (o.i as number) < 100 ? { t: 'gap', i: o.i as number } : null;
  return { t: o.t };
}

export const isPhoneId = (x: unknown): x is string => typeof x === 'string' && /^[\w-]{8,64}$/.test(x);
const isSeat = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < MAX_SEATS;

export function createRooms(now = () => Date.now()) {
  const rooms = new Map<string, Room>();

  const code = () => {
    const bytes = randomBytes(CODE_LENGTH);
    return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
  };

  /** Seats with a phone, and whether that phone is connected right now. */
  const claimsOf = (r: Room) => {
    const online = new Set(r.phones.values());
    return [...r.claims].map(([seat, phone]) => ({ seat, online: online.has(phone) })).sort((a, b) => a.seat - b.seat);
  };
  /* phones also hear which seat is theirs, so a phone whose seat was taken over knows it */
  const phoneClaims = (r: Room, phone: string) =>
    JSON.stringify({ list: claimsOf(r), mine: [...r.claims].find(([, p]) => p === phone)?.[0] ?? null });
  const tellClaims = (r: Room) => {
    const data = JSON.stringify(claimsOf(r));
    r.hosts.forEach((s) => s('claims', data));
    r.phones.forEach((phone, s) => s('claims', phoneClaims(r, phone)));
  };

  function sweep() {
    const limit = now() - ROOM_HOURS * 3600_000;
    for (const [c, r] of rooms) if (!r.hosts.size && r.seen < limit) rooms.delete(c);
  }

  return {
    get: (c: string) => rooms.get(c.toUpperCase()),
    size: () => rooms.size,

    create(): Room | null {
      sweep();
      if (rooms.size >= MAX_ROOMS) return null;
      let c = code();
      while (rooms.has(c)) c = code();
      const r: Room = { code: c, key: randomBytes(18).toString('base64url'), view: null, claims: new Map(), hosts: new Set(), phones: new Map(), seen: now() };
      rooms.set(c, r);
      return r;
    },

    /** The host after a reload: the same room if its key still fits. */
    resume(c: string, key: unknown) {
      const r = rooms.get(c);
      if (!r || r.key !== key) return null;
      r.seen = now();
      return r;
    },

    /** After a restart of the server the host brings its room back, so the phones find it again. */
    restore(c: string, key: unknown) {
      if (rooms.has(c) || !new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`).test(c) || typeof key !== 'string' || !/^[\w-]{20,40}$/.test(key)) return null;
      sweep();
      if (rooms.size >= MAX_ROOMS) return null;
      const r: Room = { code: c, key, view: null, claims: new Map(), hosts: new Set(), phones: new Map(), seen: now() };
      rooms.set(c, r);
      return r;
    },

    /** The host ends the room; phones hear it and stop. */
    close(r: Room) {
      rooms.delete(r.code);
      r.phones.forEach((_, s) => s('closed', ''));
    },

    setView(r: Room, view: string) {
      r.view = view;
      r.seen = now();
      r.phones.forEach((_, s) => s('view', view));
    },

    addHost(r: Room, send: Send) {
      r.hosts.add(send);
      r.seen = now();
      send('claims', JSON.stringify(claimsOf(r)));
      return () => {
        r.hosts.delete(send);
        r.seen = now();
      };
    },

    addPhone(r: Room, phone: string, send: Send) {
      r.phones.set(send, phone);
      if (r.view) send('view', r.view);
      tellClaims(r);
      return () => {
        r.phones.delete(send);
        tellClaims(r);
      };
    },

    /** A phone takes a seat, also from another phone (a new phone, or the same person after clearing the browser). */
    claim(r: Room, phone: string, seat: unknown) {
      for (const [s, p] of r.claims) if (p === phone) r.claims.delete(s);
      if (seat !== null) {
        if (!isSeat(seat)) return false;
        r.claims.set(seat, phone);
      }
      tellClaims(r);
      return true;
    },

    /** Passes a tap on to the host, if this phone holds the seat. */
    act(r: Room, phone: string, seat: unknown, intent: unknown) {
      const it = parseIntent(intent);
      if (!it || !isSeat(seat) || r.claims.get(seat) !== phone) return false;
      const data = JSON.stringify({ seat, intent: it });
      r.hosts.forEach((s) => s('act', data));
      return r.hosts.size > 0;
    },
  };
}

export type Rooms = ReturnType<typeof createRooms>;
