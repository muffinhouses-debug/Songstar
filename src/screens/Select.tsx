/* Player select: every character on top, below one column per player with picture, name and "Bereit". */
import { Figure } from '../characters/Figure';
import { CHARS, charName } from '../characters/chars';
import { HudButtons } from '../components/GameStage';
import { Button, PlayIcon } from '../components/ui';
import { addPlayer, canAddPlayer, editPlayer, focusPlayer, isTaken, newGame, pickChar, pickName, pickRandom, removePlayer, setAllReady, setReady, update } from '../game/actions';
import { FaceButton, gripName, MouseIcon, PadIcon, TurnHint } from '../components/PadIcon';
import { choosers } from '../input/commands';
import { turnGrip } from '../input/joycon';
import { masterSeat, padSignal, pads } from '../input/pads';
import { songPool, songsNeeded } from '../game/rules';
import { PLAYER_COLORS } from '../lib/util';
import { hasTwins, nameKey } from '../lib/people';
import { freeNames } from '../services/history';
import { S, emit } from '../store';

const playerName = (i: number) => S.roster[i].name.trim() || 'Person ' + (i + 1);

const choosing = () => choosers(S.sel!, pads.map((p) => p.seat));

const setHover = (id: string | null) => {
  if (S.sel && S.sel.hover !== id) update(() => (S.sel!.hover = id));
};

/** The grid of head portraits; every player's choice is marked by a cursor frame in their colour. */
function Characters() {
  const sel = S.sel!;
  const act = sel.i;
  const all = sel.ready.every(Boolean);
  const now = choosing();
  const owner = (id: string) => S.roster.findIndex((r) => r.char === id);
  return (
    <div class="flex flex-none flex-col justify-center gap-3 rounded-[22px] bg-dark/35 p-3 pb-4 not-wide:gap-2.5 not-wide:rounded-2xl not-wide:p-2.5 compact:w-[232px]">
      <p class="m-0 truncate text-center text-lg leading-tight not-wide:text-sm">{all ? 'Alle bereit!' : now.length > 1 ? 'Alle wählen gleichzeitig' : <><b style={{ color: PLAYER_COLORS[act] }}>P{act + 1} {playerName(act)}</b> wählt</>}</p>
      <div class="mx-auto grid w-full max-w-[860px] gap-2.5 wide:grid-cols-9 compact:grid-cols-3 tall:max-w-[520px] tall:grid-cols-5" onMouseLeave={() => setHover(null)}>
        {CHARS.map((c) => {
          const o = owner(c.id);
          const locked = isTaken(c.id, act);
          const hover = !all && sel.hover === c.id && o < 0;
          const pc = o >= 0 ? PLAYER_COLORS[o] : hover ? PLAYER_COLORS[act] : '';
          return (
            <button
              key={c.id}
              data-p={o >= 0 ? o : undefined}
              class={`tile ${o >= 0 ? 'is-owned' : ''} ${now.includes(o) ? 'is-choosing' : ''} ${hover ? 'is-hover' : ''}`}
              style={{ '--cc': c.color, '--oc': pc }}
              disabled={locked || all}
              aria-pressed={o === act}
              aria-label={charName(c.id) + (o >= 0 ? `, gewählt von P${o + 1}` : '')}
              onMouseEnter={() => setHover(locked ? null : c.id)}
              onFocus={() => !locked && setHover(c.id)}
              onClick={() => pickChar(c.id)}
            >
              <span class="tile-face"><span class="tfig absolute inset-0"><Figure id={c.id} mode="idle" /></span></span>
              <span class="tile-name">{charName(c.id)}</span>
              {(o >= 0 || hover) && <span class="tile-tag">P{(o >= 0 ? o : act) + 1}</span>}
            </button>
          );
        })}
        <button class="tile is-random" disabled={all} onMouseEnter={() => setHover(null)} onClick={() => pickRandom()} aria-label="Zufälliger Charakter">
          <span class="tile-face grid place-items-center font-display text-[40px] text-lime">?</span>
          <span class="tile-name">Zufall</span>
        </button>
      </div>
    </div>
  );
}

/** What the player plays with. Tapping a Joy-Con turns it between sideways and upright. */
function Device({ i }: { i: number }) {
  const pad = pads.find((p) => p.seat === i);
  const at = 'absolute top-9 left-1.5 z-3 not-wide:top-5 not-wide:left-0.5';
  const size = 'block size-14 not-wide:size-9';
  if (!pad) return <span class={`${at} opacity-60`} role="img" aria-label="Ohne Controller: Maus oder Touch" title="Ohne Controller: Maus oder Touch"><MouseIcon cls={size} /></span>;
  if (!pad.driver.side) return <span class={at} role="img" aria-label={pad.name} title={pad.name}><PadIcon pad={pad} cls={size} /></span>;
  const label = `${pad.name}, ${gripName(pad)} gehalten – antippen zum Drehen`;
  return (
    <button class={`${at} rounded-xl border-0 bg-transparent p-0 hover:bg-white/15`} aria-label={label} title={label} onClick={() => turnGrip(pad)}>
      <PadIcon pad={pad} cls={size} />
      <TurnHint side={pad.driver.side} cls="mx-auto -mt-0.5 block h-5 not-wide:h-4" />
    </button>
  );
}

/** Names of earlier games. The arrows stand for the stick of a controller, which steps through them; the mouse opens a list. */
function NamePicker({ i }: { i: number }) {
  const names = freeNames(i);
  if (!names.length) return null;
  const label = `Name aus früheren Spielen für P${i + 1}`;
  return (
    <span class="relative grid w-9 flex-none place-items-center rounded-xl bg-white/18 hover:bg-white/28 focus-within:outline-3 focus-within:outline-lime not-wide:w-6 not-wide:rounded-lg" title={label}>
      <svg class="size-5 not-wide:size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9l5-5 5 5M7 15l5 5 5-5" /></svg>
      <select
        class="absolute inset-0 size-full cursor-pointer text-base text-dark opacity-0"
        aria-label={label}
        value={names.find((n) => nameKey(n) === nameKey(S.roster[i].name)) ?? ''}
        onChange={(e) => pickName(e.currentTarget.value, i)}
      >
        <option value="" disabled>Name wählen</option>
        {names.map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
    </span>
  );
}

/** One player: big figure, character name as a banner, name field and "Bereit". */
function PlayerColumn({ i }: { i: number }) {
  const sel = S.sel!;
  const r = S.roster[i];
  const rdy = sel.ready[i];
  const all = sel.ready.every(Boolean);
  const active = choosing().includes(i);
  const pad = pads.some((p) => p.seat === i);
  /* whoever the mouse chooses for sees the tile under the mouse as a preview */
  const shown = active && i === sel.i && sel.hover && !isTaken(sel.hover, i) ? sel.hover : r.char;
  return (
    <div data-p={i} class={`pcol relative flex min-h-0 w-full max-w-[220px] flex-col compact:max-w-[130px] ${active ? 'is-active' : ''} ${rdy ? 'is-ready' : ''}`} style={{ '--pc': PLAYER_COLORS[i] }}>
      {S.roster.length > 2 && (
        <button class="absolute top-1.5 right-1.5 z-3 size-9 rounded-full border-0 bg-dark/60 text-xl text-white not-wide:top-0 not-wide:right-0 not-wide:size-8" aria-label={`${playerName(i)} entfernen`} onClick={() => removePlayer(i)}>×</button>
      )}
      <Device i={i} />
      <button class="pfig relative grid min-h-0 w-full flex-1 [container-type:size] place-items-end justify-items-center overflow-hidden rounded-t-[18px] border-0 p-0" aria-label={`P${i + 1} ${playerName(i)}: ${charName(r.char)}${rdy ? ', bereit – antippen zum Ändern' : ', Charakter wählen'}`} onClick={() => editPlayer(i)}>
        <span class="absolute top-2 left-3 z-2 font-display text-xl not-wide:top-1 not-wide:left-1.5 not-wide:text-sm text-(--pc) [text-shadow:0_2px_0_rgba(0,0,0,.4)]">P{i + 1}</span>
        <span data-twirl class={`relative h-[min(134cqw,104cqh)] w-[min(122cqw,95cqh)] max-w-none translate-y-[4%] ${shown !== r.char ? 'opacity-80' : ''}`}><Figure id={shown} mode={rdy ? 'cheer' : active ? 'dance' : 'idle'} solo={i} bg /></span>
        {rdy && <span class="ready-stamp">Bereit</span>}
      </button>
      <div class="banner relative z-2 -mt-3 flex-none -skew-x-8 truncate bg-(--pc) px-3 py-1.5 text-center font-display text-lg uppercase not-wide:px-1 not-wide:py-1 not-wide:text-[10px] leading-none text-dark">{charName(shown)}</div>
      <div class="grid w-full flex-none gap-2 rounded-b-2xl bg-dark/55 p-3 not-wide:gap-0.5 not-wide:p-1.5">
        <div class="flex gap-1.5 not-wide:gap-1">
          <input
            id={'p' + i}
            class="h-11 w-full min-w-0 flex-1 rounded-xl border-2 border-transparent bg-white px-3 text-base text-dark select-text not-wide:h-8 not-wide:rounded-lg not-wide:px-1.5 focus:border-(--pc) focus:outline-none"
            value={r.name}
            placeholder="NAME"
            maxLength={16}
            aria-label={`Name von P${i + 1}`}
            onFocus={() => focusPlayer(i)}
            onInput={(e) => {
              r.name = e.currentTarget.value;
              emit();
            }}
          />
          <NamePicker i={i} />
        </div>
        <label class="flex min-h-9 cursor-pointer items-center gap-2.5 font-bold not-wide:min-h-8 not-wide:gap-1 not-wide:text-xs">
          <input type="checkbox" class={`size-6 flex-none accent-(--pc) not-wide:size-5 ${pad ? 'not-wide:sr-only' : ''}`} checked={rdy} onChange={(e) => setReady(i, e.currentTarget.checked)} />
          {/* small columns have no room for both, so the button takes the place of the box */}
          {pad && <FaceButton press={rdy ? 'decline' : 'accept'} label={rdy ? 'zurück' : 'bereit'} cls="order-last ml-auto size-8 flex-none not-wide:order-none not-wide:ml-0 not-wide:size-5" />}
          Bereit
        </label>
      </div>
    </div>
  );
}

export function Select() {
  padSignal.useSubscribe();
  const sel = S.sel!;
  const all = sel.ready.every(Boolean);
  const need = songsNeeded(S);
  const pool = songPool(S).length;
  const twins = hasTwins(S.roster.map((r) => r.name));
  const canAdd = canAddPlayer();
  const master = pads.length > 0 && masterSeat();
  /* controller 1 may answer for those without a controller */
  const mayFinish = master !== false && !all && pads.every((p) => p.seat >= S.roster.length || sel.ready[p.seat]);
  const cells = S.roster.length + (canAdd ? 1 : 0);
  return (
    <>
      <div class="select-bg absolute inset-0 animate-none!" aria-hidden="true" />
      <header class="relative flex flex-none items-center justify-between gap-3">
        <h1 class="text-[32px] not-wide:text-xl">Wählt eure Charaktere</h1>
        <HudButtons />
      </header>
      <section class="relative flex min-h-0 flex-1 flex-col gap-4 compact:flex-row compact:gap-3 tall:gap-2">
        <Characters />
        <div class="flex min-h-0 flex-1 flex-col gap-3 not-wide:gap-2">
          <div class="grid min-h-0 flex-1 auto-rows-[minmax(0,1fr)] grid-cols-[repeat(var(--cols),minmax(0,220px))] tall:grid-cols-[repeat(var(--tall-cols),minmax(0,220px))] justify-center justify-items-center gap-4 not-wide:gap-1.5" style={{ '--cols': cells, '--tall-cols': cells > 4 ? 3 : cells > 3 ? 2 : cells }}>
            {S.roster.map((_, i) => <PlayerColumn key={i} i={i} />)}
            {canAdd && (
              <button class="grid w-full max-w-[220px] place-items-center rounded-[18px] border-3 border-dashed border-white/45 bg-transparent font-bold text-white/80 hover:bg-white/8 compact:max-w-[130px] not-wide:text-sm" onClick={() => addPlayer()}>
                <span><span class="block font-display text-5xl leading-none not-wide:text-3xl">+</span>Spieler{pads.some((p) => p.seat >= S.roster.length) && <FaceButton press="accept" label="mitspielen" cls="mx-auto mt-2 size-8" />}</span>
              </button>
            )}
          </div>
          <div class="flex flex-none items-center justify-end gap-3 tall:flex-col tall:items-stretch tall:gap-1">
            {pool < need && <p class="m-0 text-sm leading-tight opacity-85 not-wide:text-xs">Für {S.roster.length} Personen braucht ihr mindestens {need} {S.songPick === 'new' ? 'neue ' : ''}Songs mit Jahr, gewählt sind {pool}.</p>}
            {twins && <p class="m-0 text-sm leading-tight not-wide:text-xs" role="status">Zwei Personen haben denselben Namen. Ändert einen, damit die Ergebnisse nicht vermischt werden.</p>}
            {/* one button for both steps, so the second click of a double click must not start the game */}
            <Button size="lg" variant={all ? 'lime' : 'white'} class="flex-none not-wide:min-h-11! not-wide:text-[15px]!" disabled={all && (pool < need || twins)} onClick={(e) => (!all ? setAllReady() : e.detail < 2 && newGame(false))}>
              {all ? <><PlayIcon />Los geht's!</> : 'Alle auf „Bereit“ setzen'}
              {(all || mayFinish) && master !== false && <span class="ml-1 flex items-center gap-1.5">P{master + 1}<FaceButton press="accept" label={all ? 'starten' : 'alle bereit'} mono cls="size-7 flex-none not-wide:size-6" /></span>}
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
