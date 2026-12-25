/* Which player a controller steers. A seat belongs to the physical controller, so it survives
   dropouts and reloads. */
import { keep } from '../live/keep';

/* the name dates from when there were only Joy-Cons; kept so seats are not forgotten */
const KEY = 'songstar-joycon-seats';

/** The remembered seat if it is free, otherwise the lowest free one. */
export function pickSeat(id: string, remembered: Record<string, number>, taken: Set<number>) {
  const before = remembered[id];
  if (before !== undefined && !taken.has(before)) return before;
  let seat = 0;
  while (taken.has(seat)) seat++;
  return seat;
}

/** Controllers seen since the page was loaded; their seats stay reserved. */
const session = keep('seats', () => new Map<string, number>());

function load(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...load(), ...Object.fromEntries(session) }));
  } catch {
    /* storage unavailable: seats last until reload */
  }
}

export function claimSeat(id: string) {
  const seat = session.get(id) ?? pickSeat(id, load(), new Set(session.values()));
  session.set(id, seat);
  save();
  return seat;
}

/** Number of seats in play, including those of controllers that dropped out. */
export const seatCount = () => (session.size ? Math.max(...session.values()) + 1 : 0);

/** Whether a controller seen since the page was loaded has this seat. */
export const seatTaken = (seat: number) => [...session.values()].includes(seat);

/** Trades two seats; either may be empty or belong to a controller that dropped out. */
export function swapSeats(a: number, b: number) {
  for (const [id, seat] of session) if (seat === a || seat === b) session.set(id, seat === a ? b : a);
  save();
}

/** Forgets all seats and numbers the given controllers anew. */
export function resetSeats(ids: string[]) {
  session.clear();
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
  return ids.map(claimSeat);
}
