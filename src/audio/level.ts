import type { State } from '../types';

/** The song is face up, so people talk about it. */
export const isRevealed = (S: Pick<State, 'phase' | 'flipped'>) => S.phase === 'reveal' || (S.phase === 'draw' && S.flipped);

/** Share of the normal music volume. With "Pause" (0) the music stops instead, and is at full volume if resumed. */
export const musicLevel = (S: Pick<State, 'phase' | 'flipped' | 'revealMusic'>) => (isRevealed(S) && S.revealMusic) || 1;
