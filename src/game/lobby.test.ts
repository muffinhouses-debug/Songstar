import { beforeEach, describe, expect, it, vi } from 'vitest';
import { S } from '../store';
import type { Song } from '../types';
import { openLobby, setPlayerCount, startFromLobby } from './actions';

/* the real player needs a browser */
vi.mock('../audio/player', () => ({ isCurrent: () => false, position: () => 0, syncLevel: () => {}, stopAudio: () => {} }));

const song = (i: number): Song => ({ t: 'Song ' + i, a: 'X', y: 1980 + i, u: null, w: [] });

describe('game settings', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { scrollTo: () => {} });
    S.phase = 'setup';
    S.mode = 'timeline';
    S.sfx = false;
    S.songPick = 'all';
    S.roster = [{ name: 'A', char: 'disco' }, { name: 'B', char: 'dj' }];
    S.decks = [{ name: 'D', sub: '', on: true, songs: Array.from({ length: 8 }, (_, i) => song(i)) }];
  });

  it('comes between the main menu and the character select', () => {
    openLobby();
    expect(S.phase).toBe('lobby');
    expect(startFromLobby()).toBe(true);
    expect(S.phase).toBe('select');
    expect(S.sel).toMatchObject({ i: 0, ready: [false, false] });
  });

  it('adds and removes players at the end, never below two', () => {
    setPlayerCount(4);
    expect(S.roster).toHaveLength(4);
    expect(new Set(S.roster.map((r) => r.char)).size).toBe(4);
    setPlayerCount(1);
    expect(S.roster.map((r) => r.name)).toEqual(['A', 'B']);
  });

  it('does not start with too few songs', () => {
    openLobby();
    setPlayerCount(6);
    expect(startFromLobby()).toBe(false);
    expect(S.phase).toBe('lobby');
  });
});
