import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stopAudio } from '../audio/player';
import { S } from '../store';
import { play, setPlay, setSetting } from './actions';

/* the real player needs a browser */
vi.mock('../audio/player', () => ({
  syncLevel: () => {},
  isCurrent: () => false,
  stopAudio: vi.fn(),
  sourceOf: (s: { f?: string }) => (s.f ? 'file' : S.play === 'game' ? 'spotify' : null),
}));

const song = (y: number, f?: string) => ({ t: 'T' + y, a: 'A', y, u: null, w: [], pl: 'x', f });

describe('settings during a game', () => {
  beforeEach(() => {
    vi.mocked(stopAudio).mockClear();
    vi.stubGlobal('window', { scrollTo: () => {} });
    Object.assign(S, {
      phase: 'reveal', mode: 'timeline', sfx: false, play: 'game', target: 7, cost: 1, mystery: 0, cur: 0,
      pool: [song(1980), song(1990), song(2000)], deck: [2],
      players: [{ name: 'A', char: 'disco', cards: [0, 1], chips: 2 }, { name: 'B', char: 'dj', cards: [1], chips: 0 }],
    });
  });

  it('ends the game after the current song if the new goal is already reached', () => {
    setSetting('target', 2);
    expect(S.phase).toBe('reveal');
    play('next');
    expect(S.phase).toBe('end');
  });

  it('uses the new price for a card and remembers what was paid', () => {
    S.phase = 'play';
    S.locked = false;
    setSetting('cost', 2);
    vi.useFakeTimers();
    S.revealMusic = 1;
    expect(play('buy')).toBe(true);
    vi.useRealTimers();
    setSetting('cost', 3);
    expect(S.players[0].chips).toBe(0);
    expect(S.last!.cost).toBe(2);
  });

  it('stops a streamed song when playing moves out of the game, but not a file', () => {
    setPlay('qr');
    expect(stopAudio).toHaveBeenCalledOnce();
    S.pool[0].f = 'file';
    setPlay('pc');
    expect(stopAudio).toHaveBeenCalledOnce();
  });
});
