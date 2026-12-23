import { expect, it } from 'vitest';
import { pickMatch } from './match';

const read = (r: { t: string; artists: string }) => r;

it('skips covers and takes the song by the right artist', () => {
  const cover = { t: 'Billie Jean', artists: 'Karaoke Stars' };
  const remaster = { t: 'Billie Jean - Remastered', artists: 'Michael Jackson' };
  expect(pickMatch({ t: 'Billie Jean', a: 'Michael Jackson' }, [cover, remaster], read)).toBe(remaster);
});

it('finds nothing rather than playing the wrong song', () => {
  expect(pickMatch({ t: 'Iris', a: 'Goo Goo Dolls' }, [{ t: 'Slide', artists: 'Goo Goo Dolls' }], read)).toBeNull();
});
