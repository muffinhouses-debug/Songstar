/* One mutable game state; emit() re-renders the app after it changed. */
import { useLayoutEffect, useState } from 'preact/hooks';
import { freshState } from './game/state';
import { keep } from './live/keep';

export const S = keep('state', freshState);

/** Kept by name, so that work begun before an update still reaches the screen after it. */
export function createSignal(name: string) {
  const subs = keep('signal-' + name, () => new Set<() => void>());
  return {
    emit: () => subs.forEach((f) => f()),
    /** Outside components: calls f after every change until the returned function is called. */
    listen(f: () => void) {
      subs.add(f);
      return () => void subs.delete(f);
    },
    useSubscribe() {
      const [, set] = useState(0);
      useLayoutEffect(() => {
        const f = () => set((n) => n + 1);
        subs.add(f);
        return () => void subs.delete(f);
      }, []);
    },
  };
}

const store = createSignal('game');
export const emit = store.emit;
export const useStore = store.useSubscribe;
export const listen = store.listen;
