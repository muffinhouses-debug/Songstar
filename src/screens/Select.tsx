/* Player select: every character on top, below one column per player with picture, name and "Bereit". */
import { Figure } from '../characters/Figure';
import { CHARS, charName } from '../characters/chars';
import { Button, PlayIcon } from '../components/ui';
import { addPlayer, editPlayer, focusPlayer, newGame, pickChar, removePlayer, setReady, toSetup, update } from '../game/actions';
import { buildPool } from '../game/rules';
import { PLAYER_COLORS } from '../lib/util';
import { S, emit } from '../store';

const playerName = (i: number) => S.roster[i].name.trim() || 'Person ' + (i + 1);


function pickRandom() {
  const sel = S.sel!;
  const free = CHARS.filter((c) => {
    const o = S.roster.findIndex((r) => r.char === c.id);
    return !(o >= 0 && o !== sel.i && sel.ready[o]) && c.id !== S.roster[sel.i].char;
  });
  pickChar(free.length ? free[Math.floor(Math.random() * free.length)].id : S.roster[sel.i].char);
}

const setHover = (id: string | null) => {
  if (S.sel && S.sel.hover !== id) update(() => (S.sel!.hover = id));
};

/** The grid of head portraits; every player's choice is marked by a cursor frame in their colour. */
function Characters() {
  const sel = S.sel!;
  const act = sel.i;
  const all = sel.ready.every(Boolean);
  const owner = (id: string) => S.roster.findIndex((r) => r.char === id);
  return (
    <div class="grid gap-3">
      <p class="m-0 text-center text-lg">{all ? 'Alle bereit!' : <><b style={{ color: PLAYER_COLORS[act] }}>P{act + 1} {playerName(act)}</b> wählt</>}</p>
      <div class="mx-auto flex max-w-[820px] flex-wrap justify-center gap-2" onMouseLeave={() => setHover(null)}>
        {CHARS.map((c) => {
          const o = owner(c.id);
          const locked = o >= 0 && o !== act && sel.ready[o];
          const hover = !all && sel.hover === c.id && o !== act;
          const pc = o >= 0 ? PLAYER_COLORS[o] : hover ? PLAYER_COLORS[act] : '';
          return (
            <button
              key={c.id}
              class={`tile ${o >= 0 ? 'is-owned' : ''} ${hover ? 'is-hover' : ''}`}
              style={{ '--cc': c.color, '--oc': pc }}
              disabled={locked || all}
              aria-pressed={o === act}
              aria-label={charName(c.id) + (o >= 0 ? `, gewählt von P${o + 1}` : '')}
              onMouseEnter={() => !locked && setHover(c.id)}
              onFocus={() => !locked && setHover(c.id)}
              onClick={() => pickChar(c.id)}
            >
              <span class="tile-face"><span class="tfig absolute inset-0"><Figure id={c.id} mode="idle" /></span></span>
              <span class="tile-name">{charName(c.id)}</span>
              {(o >= 0 || hover) && <span class="tile-tag">P{(o >= 0 ? o : act) + 1}</span>}
            </button>
          );
        })}
        <button class="tile is-random" disabled={all} onMouseEnter={() => setHover(null)} onClick={pickRandom} aria-label="Zufälliger Charakter">
          <span class="tile-face grid place-items-center font-display text-[40px] text-lime">?</span>
          <span class="tile-name">Zufall</span>
        </button>
      </div>
    </div>
  );
}

/** One player: big figure, character name as a banner, name field and "Bereit". */
function PlayerColumn({ i }: { i: number }) {
  const sel = S.sel!;
  const r = S.roster[i];
  const rdy = sel.ready[i];
  const all = sel.ready.every(Boolean);
  const active = i === sel.i && !all;
  /* the chooser sees the tile under the mouse as a preview */
  const shown = active && sel.hover ? sel.hover : r.char;
  return (
    <div class={`pcol relative grid w-[min(100%,220px)] justify-items-stretch gap-0 max-[600px]:w-[calc(33.3%-4px)] ${active ? 'is-active' : ''} ${rdy ? 'is-ready' : ''}`} style={{ '--pc': PLAYER_COLORS[i] }}>
      {S.roster.length > 2 && (
        <button class="absolute top-1.5 right-1.5 z-3 size-9 rounded-full border-0 bg-dark/60 text-xl text-white max-[600px]:size-8" aria-label={`${playerName(i)} entfernen`} onClick={() => removePlayer(i)}>×</button>
      )}
      <button class="pfig relative grid aspect-[160/260] w-full place-items-end justify-items-center overflow-hidden rounded-t-[18px] border-0 p-0" aria-label={`P${i + 1} ${playerName(i)}: ${charName(r.char)}${rdy ? ', bereit – antippen zum Ändern' : ', Charakter wählen'}`} onClick={() => editPlayer(i)}>
        <span class="absolute top-2 left-3 z-2 font-display text-xl text-(--pc) [text-shadow:0_2px_0_rgba(0,0,0,.4)]">P{i + 1}</span>
        <span class={`relative aspect-[200/220] w-[122%] max-w-none translate-y-[7%] ${shown !== r.char ? 'opacity-80' : ''}`}><Figure id={shown} mode={rdy ? 'cheer' : active ? 'dance' : 'idle'} bg /></span>
        {rdy && <span class="ready-stamp">Bereit</span>}
      </button>
      <div class="banner relative z-2 -mt-3 -skew-x-8 truncate bg-(--pc) px-3 py-1.5 text-center font-display text-[clamp(13px,1.8vw,20px)] uppercase leading-none text-dark">{charName(shown)}</div>
      <div class="grid w-full gap-2 rounded-b-2xl bg-dark/55 p-3 max-[600px]:p-2">
        <input
          id={'p' + i}
          class="h-11 w-full rounded-xl border-2 border-transparent bg-white px-3 text-base text-dark focus:border-(--pc) focus:outline-none"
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
        <label class="flex min-h-9 cursor-pointer items-center gap-2.5 font-bold">
          <input type="checkbox" class="size-6 accent-(--pc)" checked={rdy} onChange={(e) => setReady(i, e.currentTarget.checked)} />
          Bereit
        </label>
      </div>
    </div>
  );
}

export function Select() {
  const sel = S.sel!;
  const all = sel.ready.every(Boolean);
  const free = CHARS.find((c) => !S.roster.some((r) => r.char === c.id));
  const need = S.roster.length + 3;
  const pool = buildPool(S.decks).length;
  return (
    <section class="select-bg relative grid gap-5 overflow-hidden rounded-[26px] p-[clamp(14px,2.5vw,26px)]">
      <div class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-4 max-[700px]:grid-cols-1">
        <Button variant="ghost" onClick={toSetup}>Zurück</Button>
        <div class="rounded-[22px] bg-dark/35 p-[clamp(12px,2vw,20px)]"><Characters /></div>
        <span class="w-[92px] max-[900px]:hidden" aria-hidden="true" />
      </div>
      <div class="flex flex-wrap items-start justify-center gap-[clamp(6px,2.5vw,40px)] max-[600px]:gap-1.5">
        {S.roster.map((_, i) => <PlayerColumn key={i} i={i} />)}
        {S.roster.length < Math.min(6, CHARS.length) && free && (
          <button class="grid aspect-[160/304] w-[min(100%,150px)] max-[600px]:w-[calc(33.3%-4px)] place-items-center rounded-[18px] border-3 border-dashed border-white/45 bg-transparent font-bold text-white/80 hover:bg-white/8" onClick={() => addPlayer(free.id)}>
            <span><span class="block font-display text-5xl leading-none">+</span>Spieler</span>
          </button>
        )}
      </div>
      <div class="flex flex-wrap items-center justify-end gap-3">
        {pool < need && <p class="m-0 text-sm opacity-85">Für {S.roster.length} Personen braucht ihr mindestens {need} Songs mit Jahr, gewählt sind {pool}.</p>}
        <Button size="lg" disabled={!all || pool < need} onClick={() => newGame(false)}><PlayIcon />{all ? "Los geht's!" : 'Alle auf „Bereit“ setzen'}</Button>
      </div>
    </section>
  );
}
