import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const ME = 'phone-aaaa-1111';
const OTHER = 'phone-bbbb-2222';
const CODE = 'ABCDE';
let saved: Map<string, string>;
/** Who holds which seat, as in server/rooms.ts. */
let seats: Map<number, string>;
let tell: () => void;

function claim(phone: string, seat: number | null) {
  for (const [s, p] of seats) if (p === phone) seats.delete(s);
  if (seat !== null) seats.set(seat, phone);
  tell();
}

/* stands in for the server: every change of the seats is told to the phone right away */
beforeEach(() => {
  vi.resetModules();
  seats = new Map();
  tell = () => {};
  saved = new Map([['songstar-phone', ME], ['songstar-seat-' + CODE, '1']]);
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k),
  });
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url.endsWith('/claim')) {
      const { phone, seat } = JSON.parse(String(init!.body));
      claim(phone, seat);
    }
    return new Response('{"ok":true}');
  });
  vi.stubGlobal('EventSource', class {
    static CLOSED = 2;
    onopen = () => {};
    on = new Map<string, (e: { data: string }) => void>();
    addEventListener(name: string, f: (e: { data: string }) => void) {
      this.on.set(name, f);
    }
    close() {}
    constructor() {
      setTimeout(() => {
        this.onopen();
        tell = () => this.on.get('claims')!({ data: JSON.stringify({
          list: [...seats.keys()].map((seat) => ({ seat, online: true })),
          mine: [...seats].find(([, p]) => p === ME)?.[0] ?? null,
        }) });
        tell();
      });
    }
  });
});
afterEach(() => vi.unstubAllGlobals());

const settle = () => new Promise((r) => setTimeout(r, 20));
async function join() {
  const m = await import('./phone');
  await m.joinRoom(CODE);
  await settle();
  return m;
}

it('leaves the seat to the phone that took it over in the meantime', async () => {
  claim(ME, 1);
  claim(OTHER, 1);
  const { phone } = await join();
  expect(seats.get(1)).toBe(OTHER);
  expect(phone.seat).toBeNull();
  expect(saved.has('songstar-seat-' + CODE)).toBe(false);
});

it('takes its seat again after the server forgot it', async () => {
  const { phone } = await join();
  expect(seats.get(1)).toBe(ME);
  expect(phone.seat).toBe(1);
});

it('can take over a seat on purpose, and loses it the same way', async () => {
  saved.delete('songstar-seat-' + CODE);
  claim(OTHER, 1);
  const { phone, takeSeat } = await join();
  await takeSeat(1);
  expect(seats.get(1)).toBe(ME);
  expect(phone.seat).toBe(1);
  claim(OTHER, 1);
  expect(phone.seat).toBeNull();
});
