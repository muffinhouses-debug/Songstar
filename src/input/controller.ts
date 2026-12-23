/* Runs controller commands through the same actions as the mouse, and answers with vibration. */
import { togglePlay } from '../audio/player';
import { CHARS } from '../characters/chars';
import { newGame, openSelect, pickChar, play, ready, resultListeners, update } from '../game/actions';
import { buildPool } from '../game/rules';
import { S } from '../store';
import { command, type Command } from './commands';
import { initGamepads } from './gamepad';
import { initJoycons } from './joycon';
import { listeners, pads, rumble } from './pads';
import { seatCount } from './seats';

function cycle(player: number, dir: 1 | -1) {
  const sel = S.sel!;
  const free = CHARS.filter((c) => {
    const o = S.roster.findIndex((r) => r.char === c.id);
    return o < 0 || o === player || !sel.ready[o];
  });
  const at = free.findIndex((c) => c.id === S.roster[player].char);
  update(() => (sel.i = player));
  pickChar(free[(at + dir + free.length) % free.length].id);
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
    case 'ready':
      update(() => (S.sel!.i = c.player));
      return ready();
  }
}

const seatOf = (player: number) => player % seatCount();

export function initControllers() {
  initGamepads();
  void initJoycons();
}

export function startControllers() {
  listeners.add((seat, button, held) => {
    const c = command(S, seat, seatCount(), button, held);
    if (c) run(c);
  });
  resultListeners.add((_act, r) => {
    if (!pads.length) return;
    if (r.hs) rumble(seatOf(S.cur), 2);
    if (r.reveal && r.ok !== undefined) rumble(seatOf(S.cur), r.ok ? 1 : 3);
    if (r.card && S.phase === 'play') rumble(seatOf(S.cur));
  });
  initControllers();
}
