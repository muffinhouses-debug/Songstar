/* State that outlives an update. The next version runs in the same page (see update.ts) and finds here what the
   previous one left: the game, the player, the controllers. */

/** Raise this when kept state changes so that older code or data no longer fits. Open pages then
    keep the version they have until the next reload. New fields need no raise, they are filled in. */
export const FORMAT = 1;

/* only builds are swapped while running; in development and tests every load starts fresh */
const shared: Record<string, unknown> = import.meta.env.PROD ? ((window as any).__songstar ??= {}) : {};

const isPlain = (v: unknown): v is Record<string, unknown> => !!v && Object.getPrototypeOf(v) === Object.prototype;

/** Returns what the previous version kept under this name, or a new value. Fields added since then get their initial value. */
export function keep<T extends object>(name: string, init: () => T, store = shared): T {
  if (!(name in store)) return (store[name] = init()) as T;
  const old = store[name];
  if (isPlain(old)) store[name] = Object.assign(old, { ...init(), ...old });
  return old as T;
}
