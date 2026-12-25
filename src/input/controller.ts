/* Runs controller commands through the same actions as the mouse, and answers with vibration. */
import { togglePlay } from '../audio/player';
import { sfx } from '../audio/sfx';
import { CHARS } from '../characters/chars';
import { spotlight } from '../characters/spotlight';
import { isTaken, newGame, openSelect, pickChar, play, resultListeners, setReady, takeBackReady, update } from '../game/actions';
import { buildPool } from '../game/rules';
import { S } from '../store';
import { command, isCall, type Command } from './commands';
import { initGamepads } from './gamepad';
import { cues } from './haptics';
import { initJoycons, turnGrip } from './joycon';
import { orderOpen, orderPress } from './order';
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
    case 'play': return void play(c.act, c.i);
    case 'cursor': return update(() => (S.cursor = c.i));
    case 'start': return start();
    case 'again': return newGame(true);
    case 'music': return togglePlay();
    case 'cycle': return cycle(c.player, c.dir);
    case 'spotlight':
      spotlight(c.player);
      sfx('here', c.player);
      return rumble(c.player, 'here');
    case 'grip': {
      const pad = pads.find((p) => p.seat === c.player);
      return pad && turnGrip(pad);
    }
    case 'ready':
      setReady(c.player, true);
      rumble(c.player, 'tick');
      /* only this one can start the game now */
      if (S.sel!.ready.every(Boolean)) setTimeout(() => S.sel?.ready.every(Boolean) && S.phase === 'select' && rumble(masterSeat(), 'turn'), 350);
      return;
    case 'unready':
      takeBackReady(c.player);
      return rumble(c.player, 'tick');
  }
}

export function initControllers(signal: AbortSignal) {
  initGamepads(signal);
  void initJoycons(signal);
}

export function startControllers(signal: AbortSignal) {
  const onButton: Parameters<typeof listeners.add>[0] = (seat, button, held) => {
    if (orderOpen()) {
      const to = orderPress(seat, button, held);
      if (to !== null) sfx('here', to);
      return;
    }
    const c = command(S, seat, button, held, seat === masterSeat());
    if (c?.kind === 'play') {
      /* a long press to spend chips without having enough */
      if (!play(c.act, c.i)) rumble(seat, 'nope');
    } else if (c) run(c);
    else if (S.phase === 'play' && !held && isCall(button) && S.players[seat]) rumble(seat, 'nope');
  };
  const onResult: Parameters<typeof resultListeners.add>[0] = (act, r) => {
    if (!pads.length) return;
    const { phase, callUntil, last } = S;
    for (const { player, feel, at, pitch } of cues(S, act, r)) {
      if (!at) rumble(player, feel, pitch);
      /* dropped if the game has moved on by then */
      else setTimeout(() => S.phase === phase && S.callUntil === callUntil && S.last === last && rumble(player, feel, pitch), at);
    }
  };
  listeners.add(onButton);
  resultListeners.add(onResult);
  signal.addEventListener('abort', () => {
    listeners.delete(onButton);
    resultListeners.delete(onResult);
  });
  initControllers(signal);
}
