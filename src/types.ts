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
  /** Where the playlist comes from; decks saved before this was kept count as Spotify. */
  from?: DeckSource;
  songs: Song[];
}

export type DeckSource = 'spotify' | 'apple' | 'files';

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
  chal?: Challenge[];
  thief?: number | null;
  /** The timeline as everyone saw it while placing, so that a corrected year is judged fairly. */
  row?: { id: number; y: number }[];
}

/** Someone is correcting a year after the reveal. */
export interface YearEdit {
  /** Seat of the controller it was opened with, null for the mouse. */
  by: number | null;
  /** The card, as an index into the pool. */
  id: number;
  /** The new year, null while the typed one is not valid. */
  y: number | null;
}

/** One turn, kept for the statistics and the saved game. Drawing cards has no players, `p` is -1 there. */
export interface TurnLog {
  p: number;
  song: number;
  how: 'guess' | 'skip' | 'draw';
  ok: boolean;
  chal?: { pi: number; ok: boolean }[];
  thief?: number | null;
  earned?: boolean;
}

export interface Tally {
  right: number;
  total: number;
}

export interface PlayerStats {
  turns: number;
  right: number;
  skipped: number;
  named: number;
  calls: number;
  steals: number;
  decades: Record<string, Tally>;
  genres: Record<string, Tally>;
  /** Best decade and genre: most right guesses, then the better rate. */
  bestDecade: string | null;
  bestGenre: string | null;
}

/** A saved game as listed in the history. */
export interface GameSummary {
  id: string;
  start: number;
  /** When it was won, null while it runs or if it was left early. */
  end: number | null;
  /** When this state was saved; an older one never replaces a newer one. */
  saved: number;
  mode: State['mode'];
  target: number;
  /** Number of different songs that were played. */
  count: number;
  /** Their cards are indices into the songs of the record. */
  players: Player[];
  /** What each of them did, in the same order. */
  stats: PlayerStats[];
}

/** Everything about one game, independent of the decks it was played with. */
export interface GameRecord extends GameSummary {
  songs: { t: string; a: string; y: number; g?: string }[];
  log: TurnLog[];
}

export type Phase = 'setup' | 'lobby' | 'select' | 'order' | 'play' | 'reveal' | 'draw' | 'end';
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
  target: number;
  decks: Deck[];
  pool: PoolSong[];
  players: Player[];
  deck: number[];
  cur: number;
  /** Draw lots for the turn order before the game starts. */
  drawOrder: boolean;
  /** Players in the order they take turns; empty means as they are listed. Read it through `turnOrder`. */
  order: number[];
  mystery: number | null;
  slot: number | null;
  /** The active player has logged in their gap: the others may call HITSTER! now. */
  locked: boolean;
  /** When the time to call HITSTER! runs out, 0 while it is not running. */
  callUntil: number;
  last: LastReveal | null;
  yearEdit: YearEdit | null;
  earned: boolean;
  flipped: boolean;
  drawn: number;
  msg: string;
  /** Gap highlighted by a controller while calling HITSTER!. */
  cursor: number | null;
  /** Card of the active timeline being looked at while browsing. */
  peek: number | null;
  /** Play with every song, or only with those no saved game has used. */
  songPick: 'all' | 'new';
  /** Keys (songKey) of all songs that were played in any saved game. */
  played: Set<string>;
  /** Identifies the current game in the history. */
  game: { id: string; start: number } | null;
  /** Every turn of the current game, for the statistics. */
  log: TurnLog[];
  /** Tab of the end screen and the player opened in the statistics. */
  endTab: 'podium' | 'stats';
  statFor: number | null;
  /** Why a streamed song could not be played. */
  perr: string;
}
