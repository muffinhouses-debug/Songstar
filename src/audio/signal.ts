import { createSignal } from '../store';

/** Fires on playback progress, so only the player controls re-render. */
export const audioSignal = createSignal('audio');
