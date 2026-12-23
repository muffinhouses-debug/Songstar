import { S } from '../store';

/** Where a song of this length should start, in seconds. */
export function startPosition(duration: number) {
  if (S.startAt === '30' && duration > 50) return 30;
  if (S.startAt === 'rand' && duration > 60) return Math.floor(duration * 0.1 + Math.random() * duration * 0.6);
  return 0;
}
