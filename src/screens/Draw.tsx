import { curFx, sourceOf } from '../audio/player';
import { Figure } from '../characters/Figure';
import { AfterControls } from '../components/Audio';
import { decadeBg, Tags, transitionClass, TransitionName, TransitionOverlay } from '../components/Card';
import { BIG_CARD, Front } from '../components/Mystery';
import { btn, Button, Panel } from '../components/ui';
import { newGame, play, toSetup } from '../game/actions';
import { songUrl } from '../lib/links';
import { S } from '../store';

function Back({ id }: { id: number }) {
  const s = S.pool[id];
  return (
    <div key={S.txSeq} class={`${BIG_CARD} justify-between ${decadeBg(s.y)} ${transitionClass()}`}>
      <TransitionOverlay />
      <div class="font-display text-[clamp(72px,18vw,104px)] leading-[.9] tracking-[-.04em]">{s.y}</div>
      <div>
        <div class="font-display text-[clamp(20px,4vw,26px)] leading-[1.1] wrap-anywhere">{s.t}</div>
        <div class="text-[17px] font-semibold">{s.a}</div>
      </div>
      <Tags id={id} class="justify-center" tagClass="bg-black/10" />
    </div>
  );
}

const WRAP = 'flex flex-col items-center gap-4 text-center';

export function Draw() {
  const total = S.pool.length;
  if (S.mystery === null)
    return (
      <Panel class={WRAP}>
        <h2 class="mt-1 text-[clamp(36px,7vw,64px)]">Stapel leer</h2>
        <p>Alle {total} Songs sind durch.</p>
        <div class="flex flex-wrap justify-center gap-2.5">
          <Button onClick={() => newGame(true)}>Neu mischen</Button>
          <Button variant="ghost" onClick={toSetup}>Zum Setup</Button>
        </div>
      </Panel>
    );
  const s = S.pool[S.mystery];
  const step = S.src === 'youtube' ? 'klickt auf YouTube das passende Video an' : 'drückt in Spotify Play';
  const hint = 'm-0 max-w-[38ch] text-sm opacity-85';
  return (
    <Panel class={WRAP}>
      <div class="text-[15px] opacity-85">Karte {S.drawn} von {total}</div>
      {S.flipped ? <><Back id={S.mystery} /><TransitionName /></> : <Front />}
      {!S.flipped && !sourceOf(s) && (
        <p class={hint}>{S.play !== 'pc' ? 'Scannen und das Handy sofort umgedreht hinlegen.' : `Wer gerade nicht rät, klickt auf Abspielen, ${step} und holt dieses Fenster wieder nach vorne.`}</p>
      )}
      {!S.flipped && sourceOf(s) && <p class={hint}>Der Song läuft hier, Titel und Interpret bleiben verdeckt.</p>}
      <div class="flex flex-wrap items-center justify-center gap-2.5">
        {!S.flipped ? (
          <Button variant="white" onClick={() => play('flip')}>Aufdecken: Jahr, Titel, Interpret</Button>
        ) : (
          <>
            <Button onClick={() => play('draw')}>Nächste Karte</Button>
            {sourceOf(s)
              ? <><Figure id="host" mode="dance" cls="mini" /><AfterControls fx={s.f ? curFx() : 'normal'} /></>
              : <a class={btn({ variant: 'ghost', size: 'sm' })} href={songUrl(s, S.src)} target="_blank" rel="noopener">Nochmal anhören</a>}
          </>
        )}
      </div>
    </Panel>
  );
}
