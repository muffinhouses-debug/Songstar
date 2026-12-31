import { describe, expect, it } from 'vitest';
import { GAME } from '../game/rules';
import type { PoolSong, State } from '../types';
import { phoneCommand, sendable, viewOf } from './protocol';

const song = (y: number): PoolSong => ({ t: 'T' + y, a: 'A' + y, y, u: null, w: [], pl: 'P' });

function game(over: Partial<State> = {}): State {
  return {
    pool: [1980, 1990, 2000, 2010].map(song),
    players: [
      { name: 'Anna', char: 'disco', cards: [1], chips: 2 },
      { name: 'Ben', char: 'dj', cards: [2], chips: 2 },
      { name: 'Cem', char: 'robo', cards: [3], chips: 0 },
    ],
    roster: [],
    deck: [3], cur: 0, mystery: 0, slot: null, locked: false, callUntil: 0, chal: [], placing: null, target: 7,
    phase: 'play', mode: 'timeline', earned: false, last: null, aerr: false, chips0: 2,
    ...over,
  } as State;
}

describe('what the phones see', () => {
  it('never shows the song that is playing', () => {
    const S = game();
    const text = JSON.stringify(sendable(S));
    expect(text).not.toContain('T1980');
    GAME.slot(S, 0);
    GAME.lock(S);
    expect(JSON.stringify(sendable(S))).not.toContain('T1980');
  });

  it('shows the timelines, the gap and who may call HITSTER!', () => {
    const S = game();
    GAME.slot(S, 1);
    GAME.lock(S);
    const v = sendable(S, S.callUntil - 4000);
    expect(v.players[0].cards).toEqual([{ y: 1990, t: 'T1990', a: 'A1990' }]);
    expect(v).toMatchObject({ cur: 0, slot: 1, locked: true, can: [1], callLeft: 4000 });
  });

  it('shows the song once it is revealed', () => {
    const S = game();
    GAME.slot(S, 0);
    GAME.lock(S);
    GAME.hitster(S, 1);
    GAME.slot(S, 1);
    GAME.reveal(S);
    expect(sendable(S).last).toEqual({ y: 1980, t: 'T1980', a: 'A1980', ok: true, thief: null, earned: false });
  });

  it('lists the players before the game from the roster', () => {
    const S = game({ phase: 'select', players: [], roster: [{ name: ' Anna ', char: 'disco' }, { name: '', char: 'dj' }] });
    expect(viewOf(S).players.map((p) => [p.name, p.chips])).toEqual([['Anna', 2], ['P2', 2]]);
    expect(viewOf(S).cur).toBe(-1);
  });
});

describe('what a phone may do', () => {
  it('lets the active player choose a gap and log in, and nobody else', () => {
    const S = game();
    expect(phoneCommand(S, 1, { t: 'gap', i: 0 })).toBeNull();
    expect(phoneCommand(S, 0, { t: 'lock' })).toBeNull();
    expect(phoneCommand(S, 0, { t: 'gap', i: 5 })).toBeNull();
    expect(phoneCommand(S, 0, { t: 'gap', i: 1 })).toEqual({ kind: 'play', act: 'slot', i: 1 });
    GAME.slot(S, 1);
    expect(phoneCommand(S, 1, { t: 'lock' })).toBeNull();
    expect(phoneCommand(S, 0, { t: 'lock' })).toEqual({ kind: 'play', act: 'lock' });
  });

  it('lets others call HITSTER! only after the login, with a chip, and then place their card', () => {
    const S = game();
    GAME.slot(S, 1);
    expect(phoneCommand(S, 1, { t: 'hitster' })).toBeNull();
    GAME.lock(S);
    expect(phoneCommand(S, 0, { t: 'hitster' })).toBeNull();
    expect(phoneCommand(S, 2, { t: 'hitster' })).toBeNull();
    expect(phoneCommand(S, 1, { t: 'hitster' })).toEqual({ kind: 'play', act: 'hitster', i: 1 });
    GAME.hitster(S, 1);
    expect(phoneCommand(S, 1, { t: 'gap', i: 1 })).toBeNull();
    expect(phoneCommand(S, 0, { t: 'gap', i: 0 })).toBeNull();
    expect(phoneCommand(S, 1, { t: 'gap', i: 0 })).toEqual({ kind: 'play', act: 'slot', i: 0 });
  });

  it('lets only the active player go on after the reveal', () => {
    const S = game();
    GAME.slot(S, 0);
    GAME.lock(S);
    GAME.reveal(S);
    expect(phoneCommand(S, 1, { t: 'next' })).toBeNull();
    expect(phoneCommand(S, 0, { t: 'earn' })).toEqual({ kind: 'play', act: 'earn' });
    GAME.earn(S);
    expect(phoneCommand(S, 0, { t: 'earn' })).toBeNull();
    expect(phoneCommand(S, 0, { t: 'next' })).toEqual({ kind: 'play', act: 'next' });
  });

  it('waits while a year is being corrected on the big screen', () => {
    const S = game();
    GAME.slot(S, 0);
    GAME.lock(S);
    GAME.reveal(S);
    S.yearEdit = { by: null, id: 0, y: 1981 };
    expect(phoneCommand(S, 0, { t: 'next' })).toBeNull();
    S.yearEdit = null;
    expect(phoneCommand(S, 0, { t: 'next' })).toEqual({ kind: 'play', act: 'next' });
  });

  it('ignores players that do not exist and songs that cannot play', () => {
    expect(phoneCommand(game(), 7, { t: 'hitster' })).toBeNull();
    expect(phoneCommand(game({ aerr: true }), 0, { t: 'gap', i: 0 })).toBeNull();
  });
});
