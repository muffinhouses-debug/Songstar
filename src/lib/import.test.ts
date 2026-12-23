import { expect, it } from 'vitest';
import { songsFromCSV } from './csv';
import { fromName } from './tags';

it('reads an Exportify CSV', () => {
  const csv = 'Track URI,Track Name,Artist Name(s),Release Date\nspotify:track:0123456789012345678901,"Hi, there",Someone,1999-05-01';
  expect(songsFromCSV(csv, 'x')).toEqual({
    songs: [{ t: 'Hi, there', a: 'Someone', y: 1999, u: 'https://open.spotify.com/track/0123456789012345678901', w: [] }],
  });
});

it('reports a CSV without title and artist columns', () => {
  expect(songsFromCSV('a,b\n1,2', 'x')).toHaveProperty('error');
});

it('takes artist, title and year from a file name', () => {
  expect(fromName('03 - Artist - Title - Remix (1987).mp3')).toEqual({ a: 'Artist', t: 'Title - Remix', y: 1987 });
});
