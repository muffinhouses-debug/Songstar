import type { Song } from '../types';

/* CSV import: Exportify, TuneMyMusic and similar */
export function parseCSV(txt: string): string[][] {
  txt = txt.replace(/^\uFEFF/, '');
  const f = txt.split(/\r?\n/)[0] || '';
  const d = f.includes('\t') ? '\t' : f.split(';').length > f.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let c = '';
  let quoted = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (quoted) {
      if (ch === '"') {
        if (txt[i + 1] === '"') {
          c += '"';
          i++;
        } else quoted = false;
      } else c += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === d) {
      row.push(c);
      c = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && txt[i + 1] === '\n') i++;
      row.push(c);
      rows.push(row);
      row = [];
      c = '';
    } else c += ch;
  }
  if (c || row.length) {
    row.push(c);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const linkOf = (v: unknown) => {
  const m = String(v || '').match(/track[:/]([A-Za-z0-9]{22})/);
  return m ? 'https://open.spotify.com/track/' + m[1] : null;
};

const idOf = (v: unknown) => {
  const s = String(v || '').trim();
  return linkOf(s) || (/^[A-Za-z0-9]{22}$/.test(s) ? 'https://open.spotify.com/track/' + s : null);
};

export function songsFromCSV(txt: string, name: string): { error: string } | { songs: Song[] } {
  const rows = parseCSV(txt);
  if (rows.length < 2) return { error: `„${name}“: Die Datei ist leer.` };
  const h = rows[0].map((x) => x.trim().toLowerCase());
  const find = (re: RegExp) => h.findIndex((x) => re.test(x));
  const ti = find(/^(track name|name|titel|title|song|songtitel|song name|track)$/);
  const ai = find(/artist name|^artists?$|interpret|künstler/);
  const yi = find(/release date|^year$|^jahr$|erscheinungs|veröffentlich/);
  const ui = find(/^(track uri|spotify uri|uri|spotify id|track id|spotify - id|spotify link|track url|link|url)$/);
  if (ti < 0 || ai < 0)
    return { error: `„${name}“: Keine Spalten für Titel und Interpret gefunden. Am besten die CSV mit exportify.app erstellen.` };
  const songs = rows
    .slice(1)
    .map((r) => {
      const ym = String(r[yi] ?? '').match(/(19|20)\d\d/);
      return {
        t: (r[ti] || '').trim(),
        a: (r[ai] || '').trim(),
        y: ym ? +ym[0] : null,
        u: idOf(r[ui]) || r.map(linkOf).find(Boolean) || null,
        w: [],
      };
    })
    .filter((s) => s.t);
  return songs.length ? { songs } : { error: `„${name}“: Keine Songs gefunden.` };
}
