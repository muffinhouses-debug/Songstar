/* Character select, fighting-game style: player slots on top, character tiles below. */
import { Figure } from '../characters/Figure';
import { CHARS, charName } from '../characters/chars';
import { Button, PlayIcon } from '../components/ui';
import { editPlayer, newGame, pickChar, ready, toSetup } from '../game/actions';
import { PLAYER_COLORS } from '../lib/util';
import { S } from '../store';

const playerName = (i: number) => S.roster[i].name.trim() || 'Person ' + (i + 1);

const TILE =
  'relative block aspect-square overflow-hidden rounded-[14px] border-0 p-0 transition-transform duration-100 focus-visible:-translate-y-[3px] focus-visible:scale-104 enabled:hover:-translate-y-[3px] enabled:hover:scale-104 disabled:cursor-not-allowed disabled:brightness-70 disabled:grayscale-60';
const TILE_NAME = 'absolute inset-x-0 bottom-0 truncate bg-dark/85 px-0.5 py-1 text-center text-xs font-bold text-white';

function pickRandom() {
  const sel = S.sel!;
  const free = CHARS.filter((c) => {
    const o = S.roster.findIndex((r) => r.char === c.id);
    return !(o >= 0 && o !== sel.i && sel.ready[o]) && c.id !== S.roster[sel.i].char;
  });
  pickChar(free.length ? free[Math.floor(Math.random() * free.length)].id : S.roster[sel.i].char);
}

export function Select() {
  const sel = S.sel!;
  const act = sel.i;
  const all = sel.ready.every(Boolean);
  const owner = (id: string) => S.roster.findIndex((r) => r.char === id);
  return (
    <section class="relative overflow-hidden rounded-[26px] bg-[repeating-linear-gradient(115deg,rgba(255,255,255,.045)_0_18px,transparent_18px_46px),linear-gradient(160deg,#151b8f,#090c40)] p-[clamp(16px,3vw,28px)]">
      <div class="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h1 class="text-[clamp(30px,5vw,48px)]">Charakterauswahl</h1>
        <p class="text-lg">{all ? 'Alle bereit!' : <><b style={{ color: PLAYER_COLORS[act] }}>P{act + 1} {playerName(act)}</b> wählt</>}</p>
      </div>
      <div class="mb-[18px] grid grid-cols-[repeat(auto-fit,minmax(128px,1fr))] gap-2.5 max-[600px]:grid-cols-[repeat(auto-fit,minmax(100px,1fr))]">
        {S.roster.map((r, i) => {
          const rdy = sel.ready[i];
          const active = i === act && !all;
          return (
            <button
              key={i}
              class={`relative grid justify-items-center gap-0.5 border-0 px-2 pt-3 pb-3.5 text-white shadow-[inset_0_-6px_0_var(--pc)] rounded-2xl [clip-path:polygon(7%_0,100%_0,93%_100%,0_100%)] transition-[background] focus-visible:outline-none focus-visible:bg-[linear-gradient(180deg,color-mix(in_srgb,var(--pc)_70%,transparent),rgba(255,255,255,.1))] ${active ? 'bg-[linear-gradient(180deg,color-mix(in_srgb,var(--pc)_55%,transparent),rgba(255,255,255,.05))]' : 'bg-[linear-gradient(180deg,rgba(255,255,255,.13),rgba(255,255,255,.04))]'}`}
              style={{ '--pc': PLAYER_COLORS[i] }}
              aria-label={`P${i + 1} ${playerName(i)}: ${charName(r.char)}, ${rdy ? 'bereit, antippen zum Ändern' : 'auswählen'}`}
              onClick={() => editPlayer(i)}
            >
              <span class="absolute top-2 left-[13%] font-display text-[15px] text-(--pc)">P{i + 1}</span>
              <span class="vfig relative block aspect-[200/220] w-[min(100%,150px)] max-[600px]:w-[min(100%,110px)]">
                <Figure id={r.char} mode={rdy ? 'cheer' : active ? 'dance' : 'idle'} />
              </span>
              <span class="max-w-full truncate text-base font-bold">{playerName(i)}</span>
              <span class="text-[13px] opacity-80">{charName(r.char)}</span>
              <span class={`mt-1.5 rounded-full px-2.5 py-[3px] text-xs font-bold ${rdy ? 'bg-(--pc) text-dark' : 'bg-white/15'}`}>{rdy ? 'Bereit' : i === act ? 'wählt …' : 'wartet'}</span>
            </button>
          );
        })}
      </div>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2 max-[600px]:grid-cols-4">
        {CHARS.map((c) => {
          const o = owner(c.id);
          const locked = o >= 0 && o !== act && sel.ready[o];
          const ring = o < 0
            ? 'shadow-[inset_0_0_0_3px_rgba(16,18,26,.35)]'
            : o === act ? 'shadow-[inset_0_0_0_5px_var(--oc),0_0_0_3px_#fff]' : 'shadow-[inset_0_0_0_4px_var(--oc)]';
          return (
            <button key={c.id} class={`${TILE} ${ring}`} style={{ background: c.color, '--oc': o >= 0 ? PLAYER_COLORS[o] : '' }} disabled={locked || all} aria-pressed={o === act} aria-label={charName(c.id) + (o >= 0 ? `, gewählt von P${o + 1}` : '')} onClick={() => pickChar(c.id)}>
              <span class="tfig absolute inset-0"><Figure id={c.id} mode="idle" /></span>
              <span class={TILE_NAME}>{charName(c.id)}</span>
              {o >= 0 && <span class="absolute top-[5px] right-[5px] rounded-lg bg-(--oc) px-1.5 py-0.5 font-display text-xs text-dark">P{o + 1}</span>}
            </button>
          );
        })}
        <button class={`${TILE} bg-dark`} disabled={all} onClick={pickRandom}>
          <span class="absolute inset-x-0 top-0 bottom-[22px] grid place-items-center font-display text-[44px] text-lime">?</span>
          <span class={TILE_NAME}>Zufall</span>
        </button>
      </div>
      <div class="mt-[18px] flex flex-wrap justify-between gap-2.5">
        <Button variant="ghost" onClick={toSetup}>Zurück</Button>
        {all
          ? <Button size="lg" onClick={() => newGame(false)}><PlayIcon />Los geht's!</Button>
          : <Button variant="player" style={{ '--pc': PLAYER_COLORS[act] }} onClick={ready}>P{act + 1} bereit</Button>}
      </div>
    </section>
  );
}
