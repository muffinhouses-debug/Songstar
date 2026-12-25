/* Song is playing: turntable, the player's timeline as record crates, chips and the HITSTER! corner. */
import { sourceOf } from '../audio/player';
import { CallTimer } from '../components/CallTimer';
import { ChipBox, HitsterZone } from '../components/Chips';
import { Crates } from '../components/Crates';
import { QrCard, SongControls } from '../components/Mystery';
import { PadHint } from '../components/PadIcon';
import { Head, HitsterOverlay } from '../components/Stage';
import { Turntable } from '../components/Turntable';
import { Button } from '../components/ui';
import { play } from '../game/actions';
import { PLAYER_COLORS } from '../lib/util';
import { S } from '../store';

/* on tall stages both columns dissolve and their parts stack in play order */
const COLUMN = 'flex min-h-0 flex-col gap-3 compact:gap-2 tall:contents';

export function Play() {
  const p = S.players[S.cur];
  const s = S.pool[S.mystery!];
  const placer = S.placing !== null ? S.chal[S.placing] : null;
  const qr = !sourceOf(s) && S.play !== 'pc';
  return (
    <>
      <Head />
      <section class="flex min-h-0 flex-1 gap-4 compact:gap-3 tall:flex-col tall:gap-2">
        <div class={`${COLUMN} w-[32%] max-w-[440px] flex-none compact:w-[34%]`}>
          <div class="flex min-h-0 flex-1 flex-col items-center gap-2 text-center tall:order-1">
            {qr ? <QrCard /> : <Turntable />}
            <SongControls />
          </div>
          <ChipBox />
        </div>
        <div class={`${COLUMN} flex-1`}>
          <div class="flex min-h-0 flex-1 flex-col gap-3 rounded-[22px] bg-(--soft) p-4 not-wide:gap-1.5 not-wide:rounded-2xl not-wide:p-2 tall:order-2 tall:flex-none">
            <div class="flex flex-none items-baseline justify-between gap-2.5 compact:hidden">
              <h2 class="flex-none text-2xl not-wide:text-base">Jahreskisten</h2>
              <span class="truncate text-sm opacity-85">
                {placer
                  ? <><b style={{ color: PLAYER_COLORS[placer.pi] }}>{S.players[placer.pi].name}</b>: wähle eine andere Lücke</>
                  : S.chal.length ? 'Hitster! läuft' : `${p.cards.length} von ${S.target} Karten`}
              </span>
            </div>
            <Crates player={p} />
            <div class="flex flex-none items-center gap-4">
              {S.locked ? (
                <CallTimer />
              ) : (
                <>
                  <Button variant="white" class="tall:w-full not-wide:min-h-11 compact:w-full" disabled={S.slot === null} onClick={() => play('lock')}>Einloggen<PadHint press="accept" label="einloggen" by="active" /></Button>
                  <p class="m-0 flex-1 text-sm leading-snug opacity-85 not-wide:hidden">Gleiches Jahr wie die Nachbarkiste zählt als richtig. Controller: Stick wählen, rechts bestätigen; Tastatur: Pfeile und Enter.</p>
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
