/** Identifies a song across devices and services, for year corrections. */
export const songKey = (s: { t: string; a: string }) => (s.t + '|' + s.a).toLowerCase();
