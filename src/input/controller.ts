/* Runs controller commands through the same actions as the mouse, and answers with vibration. */
import { curFx, playId, togglePlay } from '../audio/player';
import { sfx } from '../audio/sfx';
import { CHARS } from '../characters/chars';
import { spotlight } from '../characters/spotlight';
import { openSettings, settingsDialog } from '../components/Settings';
import { addPlayer, canAddPlayer, isTaken, newGame, openLobby, openSelect, startFromLobby, pickChar, pickName, pickRandom, play, resultListeners, setAllReady, setReady, takeBackReady, update } from '../game/actions';
import { applyYearEdit, closeYear, nextGuess, nextYearCard, openYear, stepYear } from '../game/year';
import { nameKey } from '../lib/people';
import { freeNames } from '../services/history';
import { S } from '../store';
import { command, isCall, yearCommand, type Command } from './commands';
import { initGamepads } from './gamepad';
import { cues } from './haptics';
import { initJoycons, turnGrip } from './joycon';
import { orderOpen, orderPress } from './order';
import { focusFirst, navPress, navRoot } from './nav';
import { type Button, cancelHold, listeners, masterSeat, pads, rumble, swapPads } from './pads';

function cycle(player: number, dir: 1 | -1) {
  const free = CHARS.filter((c) => !isTaken(c.id, player));
  const at = free.findIndex((c) => c.id === S.roster[player].char);
  pickChar(free[(at + dir + free.length) % free.length].id, player);
}

/** Steps through the names of earlier games; a new name needs the keyboard. */
function cycleName(player: number, dir: 1 | -1) {
  const names = freeNames(player);
  const at = names.findIndex((n) => nameKey(n) === nameKey(S.roster[player].name));
  if (!names.length || (at === 0 && names.length === 1)) return rumble(player, 'nope');
  pickName(names[at < 0 ? (dir > 0 ? 0 : names.length - 1) : (at + dir + names.length) % names.length], player);
}

/** A controller without a player gets one of its own. */
function join(seat: number) {
  if (!canAddPlayer()) return rumble(seat, 'nope');
  const player = S.roster.length;
  swapPads(seat, player);
  addPlayer(false);
  sfx('here', player);
  rumble(player, 'here');
}

/** Starting can be refused: too few songs, or two players with the same name. */
function tryGame(keepPlayers: boolean) {
  const before = S.game;
  newGame(keepPlayers);
  if (S.game === before) rumble(masterSeat(), 'nope');
}

function start() {
  if (S.phase === 'select') return tryGame(false);
  if (S.phase === 'setup') return openLobby();
  if (!startFromLobby()) rumble(masterSeat(), 'nope');
}

export function run(c: Command) {
  switch (c.kind) {
    case 'play': return void play(c.act, c.i);
    case 'cursor': return update(() => (S.cursor = c.i));
    case 'start': return start();
    case 'again': return tryGame(true);
    case 'music': return togglePlay();
    case 'original':
      if (S.mystery === null || !S.pool[S.mystery].f || curFx() === 'normal') return rumble(masterSeat(), 'nope');
      return void playId(S.mystery, 'normal');
    case 'menu':
      openSettings();
      return focusFirst(settingsDialog()!);
    case 'join': return join(c.player);
    case 'random': return pickRandom(c.player);
    case 'allready':
      /* everyone with a controller answers for themselves */
      if (pads.some((p) => S.sel!.ready[p.seat] === false)) return rumble(masterSeat(), 'nope');
      return setAllReady();
    case 'cycle': return cycle(c.player, c.dir);
    case 'name': return cycleName(c.player, c.dir);
    case 'spotlight':
      spotlight(c.player);
      sfx('here', c.player);
      return rumble(c.player, 'here');
    case 'year': return openYear(c.player);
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

/** The controller that opened the correction has it to itself; opened by mouse, any of them can go on. */
function yearPress(seat: number, button: Button, held: boolean) {
  const { by } = S.yearEdit!;
  if (by !== null && by !== seat && pads.some((p) => p.seat === by)) return;
  const c = yearCommand(button, held);
  if (!c) return;
  cancelHold(seat, button);
  switch (c.kind) {
    case 'step': return stepYear(c.by);
    case 'card': return nextYearCard();
    case 'close': return closeYear();
    case 'guess': return void (nextGuess() || rumble(seat, 'nope'));
    case 'apply': return rumble(seat, applyYearEdit() ? 'tick' : 'nope');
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
    const master = seat === masterSeat();
    const root = master ? navRoot() : null;
    const used = root && navPress(root, button, held);
    if (used === 'done') cancelHold(seat, button);
    if (used) return;
    if (S.yearEdit) return yearPress(seat, button, held);
    const phase = S.phase;
    const c = command(S, seat, button, held, master, !pads.some((p) => p.seat === S.cur));
    if (c?.kind === 'play') {
      /* a long press to spend chips without having enough */
      if (!play(c.act, c.i)) rumble(seat, 'nope');
    } else if (c) run(c);
    else if (S.phase === 'play' && !held && isCall(button) && S.players[seat]) rumble(seat, 'nope');
    /* holding on must not do something on the next screen */
    if (S.phase !== phase) cancelHold(seat, button);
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
