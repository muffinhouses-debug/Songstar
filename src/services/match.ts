/* Picks the search result that really is the wanted song, not a cover or karaoke version. */
const norm = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');

export const searchTitle = (t: string) => t.replace(/\s*[([].*?[)\]]/g, '').replace(/\s[-–—]\s.*$/, '').trim() || t;
export const searchArtist = (a: string) => a.split(/\s+(?:feat\.|ft\.|featuring)\s+|[,;]/i)[0].trim();

export function pickMatch<T>(wanted: { t: string; a: string }, results: T[], read: (r: T) => { t: string; artists: string }): T | null {
  const title = norm(searchTitle(wanted.t));
  const artist = norm(searchArtist(wanted.a));
  const byArtist = results.filter((r) => norm(read(r).artists).includes(artist));
  return byArtist.find((r) => norm(searchTitle(read(r).t)) === title) ?? byArtist.find((r) => norm(read(r).t).startsWith(title)) ?? null;
}
