/* Runs controller commands through the same actions as the mouse, and answers with vibration. */
import { togglePlay } from '../audio/player';
import { sfx } from '../audio/sfx';
import { CHARS } from '../characters/chars';
import { spotlight } from '../characters/spotlight';
import { isTaken, newGame, openSelect, pickChar, play, resultListeners, setReady, takeBackReady, update } from '../game/actions';
import { buildPool } from '../game/rules';
import { S } from '../store';
import { command, type Command } from './commands';
import { initGamepads } from './gamepad';
import { initJoycons, turnGrip } from './joycon';
import { listeners, masterSeat, pads, rumble } from './pads';

function cycle(player: number, dir: 1 | -1) {
  const free = CHARS.filter((c) => !isTaken(c.id, player));
  const at = free.findIndex((c) => c.id === S.roster[player].char);
  pickChar(free[(at + dir + free.length) % free.length].id, player);
}

function start() {
  if (S.phase === 'select') return newGame(false);
  if (buildPool(S.decks).length < (S.mode === 'timeline' ? S.roster.length + 3 : 1)) return;
  if (S.mode === 'timeline') openSelect(0);
  else newGame(false);
}

export function run(c: Command) {
  switch (c.kind) {
    case 'play': return play(c.act, c.i);
    case 'cursor': return update(() => (S.cursor = c.i));
    case 'start': return start();
    case 'again': return newGame(true);
    case 'music': return togglePlay();
    case 'cycle': return cycle(c.player, c.dir);
    case 'spotlight':
      spotlight(c.player);
      sfx('here', c.player);
      return rumble(c.player);
    case 'grip': {
      const pad = pads.find((p) => p.seat === c.player);
      return pad && turnGrip(pad);
    }
    case 'ready': return setReady(c.player, true);
    case 'unready': return takeBackReady(c.player);
  }
}

export function initControllers() {
  initGamepads();
  void initJoycons();
}

export function startControllers() {
  listeners.add((seat, button, held) => {
    const c = command(S, seat, button, held, seat === masterSeat());
    if (c) run(c);
  });
  resultListeners.add((_act, r) => {
    if (!pads.length) return;
    if (r.hs) rumble(S.cur, 2);
    if (r.reveal && r.ok !== undefined) rumble(S.cur, r.ok ? 1 : 3);
    if (r.card && S.phase === 'play') rumble(S.cur);
  });
  initControllers();
}
