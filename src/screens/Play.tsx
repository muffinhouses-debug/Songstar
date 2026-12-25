/* Song is playing: turntable, the player's timeline as a row of cards, chips and the HITSTER! corner. */
import { sourceOf } from '../audio/player';
import { CallTimer } from '../components/CallTimer';
import { CardRow } from '../components/CardRow';
import { ChipBox, HitsterZone } from '../components/Chips';
import { QrCard, SongControls } from '../components/Mystery';
import { PadHint } from '../components/PadIcon';
import { Head, HitsterOverlay } from '../components/Stage';
import { Turntable } from '../components/Turntable';
import { Button } from '../components/ui';
import { play } from '../game/actions';
import { PLAYER_COLORS } from '../lib/util';
import { S } from '../store';

/* Only compact stages have these two columns. On tall stages their parts stack in play order; on wide ones they
   sit in a grid with the timeline across the full width below. */
const COLUMN = 'contents compact:flex compact:min-h-0 compact:flex-col compact:gap-2';

export function Play() {
  const p = S.players[S.cur];
  const s = S.pool[S.mystery!];
  const placer = S.placing !== null ? S.chal[S.placing] : null;
  const qr = !sourceOf(s) && S.play !== 'pc';
  return (
    <>
      <Head />
      <section class={`flex min-h-0 flex-1 gap-3 wide:grid ${S.players.length > 1 ? 'wide:grid-cols-[33cqh_minmax(0,2fr)_minmax(0,3fr)]' : 'wide:grid-cols-[33cqh_minmax(0,1fr)]'} wide:grid-rows-[minmax(0,1fr)_auto_auto] tall:flex-col tall:gap-2`}>
        <div class={`${COLUMN} compact:w-[34%] compact:flex-none`}>
          <div class="flex min-h-0 flex-1 flex-col items-center gap-2 text-center wide:contents tall:order-1">
            <div class="contents wide:row-span-2 wide:flex">{qr ? <QrCard /> : <Turntable />}</div>
            <div class="contents wide:flex wide:flex-col wide:items-center wide:justify-center wide:gap-2"><SongControls /></div>
          </div>
          <ChipBox />
        </div>
        <div class={`${COLUMN} compact:flex-1`}>
          <div class="flex min-h-0 flex-1 flex-col gap-3 rounded-[22px] bg-(--soft) p-4 wide:col-span-full wide:row-start-3 wide:gap-2 wide:py-3 not-wide:gap-1.5 not-wide:rounded-2xl not-wide:p-2 tall:order-2 tall:flex-none">
            <div class="flex flex-none items-baseline justify-between gap-2.5 compact:hidden">
              <h2 class="flex-none text-2xl not-wide:text-base">Zeitleiste</h2>
              <span class="truncate text-sm opacity-85">
                {placer
                  ? <><b style={{ color: PLAYER_COLORS[placer.pi] }}>{S.players[placer.pi].name}</b>: wähle eine andere Lücke</>
                  : S.chal.length ? 'Hitster! läuft' : `${p.cards.length} von ${S.target} Karten`}
              </span>
            </div>
            <CardRow player={p} />
            <div class="flex flex-none items-center gap-4">
              {S.locked ? (
                <CallTimer />
              ) : (
                <>
                  <Button variant="white" class="tall:w-full not-wide:min-h-11 compact:w-full" disabled={S.slot === null} onClick={() => play('lock')}>Einloggen<PadHint press="accept" label="einloggen" by="active" /></Button>
                  <p class="m-0 flex-1 text-sm leading-snug opacity-85 not-wide:hidden">Gleiches Jahr wie die Nachbarkarte zählt als richtig. Controller: Stick wählen, rechts bestätigen; Tastatur: Pfeile und Enter.</p>
                </>
              )}
            </div>
          </div>
          {S.players.length > 1 && <HitsterZone />}
        </div>
      </section>
      <HitsterOverlay />
    </>
  );
}
