import type { Song } from '../types';

const query = (s: Song) =>
  encodeURIComponent(s.t + ' ' + s.a.replace(/ feat\..*/, '').split(/[,;]/)[0]);

export const songUrl = (s: Song, src: 'spotify' | 'youtube') =>
  src === 'youtube'
    ? 'https://www.youtube.com/results?search_query=' + query(s)
    : s.u || 'https://open.spotify.com/search/' + query(s);
