export function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const chipTxt = (n: number) => n + ' Chip' + (n === 1 ? '' : 's');
export const cardTxt = (n: number) => n + ' Karte' + (n === 1 ? '' : 'n');
export const andList = (a: string[]) =>
  a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1];

export const mmss = (t: number) =>
  isFinite(t) ? Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') : '–:––';

export const FX_LABEL = { normal: 'Normal', rev: 'Rückwärts', up: 'Hochgepitcht', down: 'Tiefgepitcht' };

export const PLAYER_COLORS = ['#ff4d6d', '#3fa9ff', '#3ddc84', '#ffd23f', '#c77dff', '#ff9a3d'];
