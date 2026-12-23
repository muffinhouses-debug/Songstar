/* One AudioContext: beat detection for the dancer + effect sounds. Created and resumed only inside clicks. */
let acx: AudioContext | null = null;

export function ensureCtx() {
  if (!acx) {
    try {
      acx = new AudioContext();
    } catch {
      acx = null;
    }
  }
  if (acx && acx.state !== 'running') acx.resume().catch(() => {});
  return acx;
}

export const currentCtx = () => acx;
