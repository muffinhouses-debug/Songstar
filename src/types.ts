export interface Song {
  t: string;
  a: string;
  y: number | null;
  /** Direct Spotify link, if the import had one. */
  u: string | null;
  /** Chart placements shown as tags on the back of the card. */
  w: string[];
  /** Key into the in-memory file map for local audio. */
  f?: string;
  /** Spotify track URI and Apple Music catalog id, for playback inside the game. */
  sp?: string;
  am?: string;
  /** Length in seconds, for streamed songs. */
  dur?: number;
  isrc?: string;
  /** Year the service reported, before MusicBrainz or a correction. */
  y0?: number | null;
  /** Year MusicBrainz gave, null if it does not know the song, missing until it was asked. */
  mb?: number | null;
  /** True when the year could not be confirmed. */
  check?: boolean;
  /** Cover art of a streamed song (local files carry theirs in the tags). */
  img?: string;
  /** Genre from the file tags. */
  g?: string;
}

export type PoolSong = Song & { y: number; pl: string };

export interface Deck {
  name: string;
  sub: string;
  on: boolean;
  own?: boolean;
  local?: boolean;
  songs: Song[];
}

export interface RosterEntry {
  name: string;
  char: string;
}

export interface Player extends RosterEntry {
  /** Pool indices, kept sorted by year. */
  cards: number[];
  chips: number;
}

export interface Challenge {
  pi: number;
  slot: number | null;
  ok?: boolean;
}

export interface LastReveal {
  id: number;
  ok: boolean;
  how: 'guess' | 'buy';
  chal?: Challenge[];
  thief?: number | null;
  /** Chips paid; the price can change afterwards. */
  cost?: number;
}

/** One turn, kept for the statistics after the game. */
export interface TurnLog {
  p: number;
  song: number;
  how: 'guess' | 'buy' | 'skip';
  ok: boolean;
  chal?: { pi: number; ok: boolean }[];
  thief?: number | null;
  earned?: boolean;
}

export type Phase = 'setup' | 'select' | 'play' | 'reveal' | 'draw' | 'end';
export type Fx = 'normal' | 'rev' | 'up' | 'down';

export interface State {
  phase: Phase;
  mode: 'timeline' | 'draw';
  play: 'qr' | 'pc' | 'game';
  src: 'spotify' | 'youtube';
  startAt: '0' | '30' | 'rand';
  aerr: boolean;
  sfx: boolean;
  /** Music volume once the song is revealed, as a share of the normal volume; 0 pauses it. */
  revealMusic: number;
  fx: Fx | 'mix';
  cardFx: Fx | null;
  cardFxFor: number | null;
  prep: boolean;
  tx: string | null;
  txNew: boolean;
  txSeq: number;
  roster: RosterEntry[];
  charNames: Record<string, string>;
  open: Record<string, boolean>;
  /** Character select: who the mouse is choosing for, who is ready, and the tile under the mouse (a preview). */
  sel: { i: number; ready: boolean[]; hover?: string | null } | null;
  chal: Challenge[];
  placing: number | null;
  hsAt: number;
  hsNew: number | null;
  chips0: number;
  cost: number;
  target: number;
  decks: Deck[];
  pool: PoolSong[];
  players: Player[];
  deck: number[];
  cur: number;
  mystery: number | null;
  slot: number | null;
  /** The active player has logged in their gap: the others may call HITSTER! now. */
  locked: boolean;
  /** When the time to call HITSTER! runs out, 0 while it is not running. */
  callUntil: number;
  last: LastReveal | null;
  earned: boolean;
  flipped: boolean;
  drawn: number;
  msg: string;
  /** Gap highlighted by a controller while calling HITSTER!. */
  cursor: number | null;
  /** Card of the active timeline being looked at while browsing. */
  peek: number | null;
  /** Every turn of the current game, for the statistics. */
  log: TurnLog[];
  /** Tab of the end screen and the player opened in the statistics. */
  endTab: 'podium' | 'stats';
  statFor: number | null;
  /** Why a streamed song could not be played. */
  perr: string;
}
