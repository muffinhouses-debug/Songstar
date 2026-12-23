/* One mutable game state; emit() re-renders the app after it changed. */
import { useLayoutEffect, useState } from 'preact/hooks';
import { freshState } from './game/state';

export const S = freshState();

export function createSignal() {
  const subs = new Set<() => void>();
  return {
    emit: () => subs.forEach((f) => f()),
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

const store = createSignal();
export const emit = store.emit;
export const useStore = store.useSubscribe;
