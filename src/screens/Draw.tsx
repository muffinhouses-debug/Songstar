import { curFx, sourceOf } from '../audio/player';
import { Figure } from '../characters/Figure';
import { AfterControls } from '../components/Audio';
import { decadeBg, Tags, transitionClass, TransitionName, TransitionOverlay } from '../components/Card';
import { FitSquare, HudButtons } from '../components/GameStage';
import { PadHint } from '../components/PadIcon';
import { YearButton } from '../components/YearFix';
import { SongChoice } from '../components/SongChoice';
import { BIG_CARD, Front } from '../components/Mystery';
import { btn, Button } from '../components/ui';
import { newGame, play, toSetup } from '../game/actions';
import { songPool } from '../game/rules';
import { songUrl } from '../lib/links';
import { S } from '../store';

function Back({ id }: { id: number }) {
  const s = S.pool[id];
  return (
    <FitSquare>
      <div key={S.txSeq} class={`${BIG_CARD} justify-between ${decadeBg(s.y)} ${transitionClass()}`}>
        <TransitionOverlay />
        <div class="font-display text-[30cqmin] leading-[.9] tracking-[-.04em]">{s.y}</div>
        <div>
          <div class="line-clamp-3 font-display text-[7cqmin] leading-[1.1] wrap-anywhere">{s.t}</div>
          <div class="line-clamp-2 text-[5cqmin] leading-tight font-semibold">{s.a}</div>
        </div>
        <Tags id={id} class="max-h-[32px] justify-center overflow-hidden" tagClass="bg-black/10" />
      </div>
    </FitSquare>
  );
}

const TopBar = ({ children }: { children?: preact.ComponentChildren }) => (
  <header class="flex flex-none items-center justify-between gap-3">
    <h1 class="text-[32px] not-wide:text-xl">{children}</h1>
    <HudButtons />
  </header>
);

export function Draw() {
  const total = S.pool.length;
  if (S.mystery === null)
    return (
      <>
        <TopBar />
        <section class="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 text-center">
          <h2 class="text-[64px] not-wide:text-4xl">Stapel leer</h2>
          <p class="m-0">Alle {total} Songs sind durch.</p>
          <SongChoice class="justify-center" />
          <div class="flex flex-wrap justify-center gap-2.5">
            <Button data-first disabled={!songPool(S).length} onClick={() => newGame(true)}>Neu mischen</Button>
            <Button variant="ghost" onClick={toSetup}>Zum Setup</Button>
          </div>
        </section>
      </>
    );
  const s = S.pool[S.mystery];
  const step = S.src === 'youtube' ? 'klickt auf YouTube das passende Video an' : 'drückt in Spotify Play';
  const hint = 'm-0 max-w-[44ch] text-sm leading-snug opacity-85 compact:text-xs';
  return (
    <>
      <TopBar>Karte {S.drawn} von {total}</TopBar>
      <section class="flex min-h-0 flex-1 flex-col items-center gap-4 text-center compact:gap-2">
        {S.flipped ? <><Back id={S.mystery} /><TransitionName /></> : <div class="flex min-h-0 w-full max-w-[560px] flex-1 flex-col items-center gap-3 compact:gap-1.5"><Front /></div>}
        {!S.flipped && !sourceOf(s) && (
          <p class={hint}>{S.play !== 'pc' ? 'Scannen und das Handy sofort umgedreht hinlegen.' : `Wer gerade nicht rät, klickt auf Abspielen, ${step} und holt dieses Fenster wieder nach vorne.`}</p>
        )}
        <div class="flex flex-none flex-wrap items-center justify-center gap-2.5">
          {!S.flipped ? (
            <Button variant="white" onClick={() => play('flip')}>Aufdecken: Jahr, Titel, Interpret<PadHint press="accept" label="aufdecken" by="master" /></Button>
          ) : (
            <>
              <Button onClick={() => play('draw')}>Nächste Karte<PadHint press="accept" label="nächste Karte" by="master" /></Button>
              {sourceOf(s)
                ? <><span class="flex compact:hidden"><Figure id="host" mode="dance" cls="mini" /></span><AfterControls fx={s.f ? curFx() : 'normal'} /></>
                : <a class={btn({ variant: 'ghost', size: 'sm' })} href={songUrl(s, S.src)} target="_blank" rel="noopener">Nochmal anhören</a>}
              <YearButton id={S.mystery} />
            </>
          )}
        </div>
      </section>
    </>
  );
}
