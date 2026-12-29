import { BUILTIN_DECKS } from '../data/decks';
import { loadOwn, loadSettings, withFix } from '../lib/storage';
import type { State } from '../types';

export function freshState(): State {
  const own = loadOwn();
  return {
    phase: 'setup', mode: 'timeline', play: 'qr', src: 'spotify', startAt: '0', aerr: false, sfx: true, revealMusic: 0.25,
    fx: 'normal', cardFx: null, cardFxFor: null, prep: false, tx: null, txNew: false, txSeq: 0,
    roster: [{ name: 'Lena', char: 'disco' }, { name: 'Jonas', char: 'dj' }, { name: 'Mia', char: 'queen' }],
    charNames: {}, open: {}, sel: null, chal: [], placing: null, hsAt: 0, hsNew: null, chips0: 0, target: 7,
    decks: [
      ...own.map((p) => ({ name: p.name, sub: p.from === 'apple' ? 'Apple-Music-Playlist' : 'Deine Playlist', on: p.on !== false, own: true, from: p.from, songs: withFix(p.songs) })),
      ...BUILTIN_DECKS.map((d) => ({ ...d, on: !own.some((p) => p.on !== false), songs: withFix(d.songs) })),
    ],
    pool: [], players: [], deck: [], cur: 0, drawOrder: false, order: [], mystery: null, slot: null, locked: false, callUntil: 0, last: null, yearEdit: null, earned: false,
    flipped: false, drawn: 0, msg: '', cursor: null, perr: '', peek: null, songPick: 'all', played: new Set(), game: null, log: [], endTab: 'podium', statFor: null,
    ...loadSettings(),
  };
}
