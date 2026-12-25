/* One AudioContext: beat detection for the dancer + effect sounds. Created and resumed only inside clicks. */
import { keep } from '../live/keep';

const M = keep('context', () => ({ acx: null as AudioContext | null }));

export function ensureCtx() {
  if (!M.acx) {
    try {
      M.acx = new AudioContext();
    } catch {
      M.acx = null;
    }
  }
  if (M.acx && M.acx.state !== 'running') M.acx.resume().catch(() => {});
  return M.acx;
}

export const currentCtx = () => M.acx;
