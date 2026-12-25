/* Whether the page can be rebuilt right now without anyone losing what they are doing. */
import { settingsOpen } from '../components/Settings';
import { lastMove } from '../game/actions';
import { orderOpen } from '../input/order';
import { pads } from '../input/pads';
import { apple } from '../services/apple';
import { spotify } from '../services/spotify';
import { S } from '../store';

const PAUSE_MS = 3000;
/* A field keeps the focus long after someone has finished with it, so it only holds an update back for a while. */
const TYPING_MS = 30_000;
let touched = 0;
/** The file dialog is open; its answer goes to the input it was opened from. */
let picking = false;

const isFileInput = (e: Event) => (e.target as HTMLInputElement).type === 'file';

export function watchInput(signal: AbortSignal) {
  picking = false;
  for (const ev of ['pointerdown', 'pointerup', 'keydown', 'input', 'dragover'])
    document.addEventListener(ev, () => (touched = Date.now()), { signal, capture: true, passive: true });
  document.addEventListener('click', (e) => isFileInput(e) && (picking = true), { signal, capture: true });
  for (const ev of ['change', 'cancel']) document.addEventListener(ev, (e) => isFileInput(e) && (picking = false), { signal, capture: true });
}

const typing = () => !!document.activeElement?.matches('input:not([type=range], [type=checkbox], [type=radio], [type=file]), textarea, select');

export const isCalm = () =>
  Date.now() - Math.max(touched, lastMove()) > (typing() ? TYPING_MS : PAUSE_MS)
  && !picking && !settingsOpen() && !orderOpen() && !S.yearEdit
  && !pads.some((p) => p.held.size)
  && !spotify.status.busy && !apple.status.busy
  /* a running countdown, a song being prepared, the draw for the turn order, and the award ceremony, which would start over */
  && !S.callUntil && S.placing === null && !S.prep && S.phase !== 'order' && S.phase !== 'end';
