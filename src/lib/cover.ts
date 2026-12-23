/* Cover art for the reveal: the image of a streamed song, or the one embedded in a local file. */
import { FILES } from '../audio/local';
import type { Song } from '../types';
import { readCover } from './tags';

const cache = new Map<string, Promise<string | null>>();

export function coverOf(s: Song): Promise<string | null> {
  if (s.img) return Promise.resolve(s.img);
  const f = s.f ? FILES.get(s.f) : undefined;
  if (!f) return Promise.resolve(null);
  let p = cache.get(s.f!);
  if (!p) {
    p = readCover(f).then((b) => (b ? URL.createObjectURL(b) : null));
    cache.set(s.f!, p);
  }
  return p;
}
