/* "Jahr stimmt nicht": the button on a revealed song and the dialog that corrects the year. */
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { fixable } from '../game/rules';
import { applyYearEdit, canApply, closeYear, FIRST_YEAR, guesses, isYear, lastYear, openYear, outcome, pickYearCard, setYear, stepYear } from '../game/year';
import { padSignal, pads } from '../input/pads';
import { S } from '../store';
import { YearCard } from './CardRow';
import { centerIn } from './GameStage';
import { FaceButton } from './PadIcon';
import { Button } from './ui';

const Hint = ({ press, label, mono }: { press: 'accept' | 'decline' | 'left'; label: string; mono?: boolean }) =>
  pads.length ? <FaceButton press={press} label={label} mono={mono} cls="size-6! flex-none" /> : null;

export function YearButton({ id }: { id: number }) {
  padSignal.useSubscribe();
  const unsure = S.pool[id].check;
  return (
    <Button variant="ghost" size="sm" class={`flex-none not-wide:min-h-8! not-wide:px-3! not-wide:text-[13px]! ${unsure ? 'text-orange!' : ''}`} onClick={() => openYear()}>
      {unsure ? 'Jahr unsicher' : 'Jahr stimmt nicht'}<Hint press="decline" label="Jahr korrigieren" />
    </Button>
  );
}

const STEPS = [[-10, '−10'], [-1, '−1'], [1, '+1'], [10, '+10']] as const;
const KEYS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 10, ArrowDown: -10 };

function YearForm() {
  const { id, y, by } = S.yearEdit!;
  const s = S.pool[id];
  const ids = fixable(S);
  const input = useRef<HTMLInputElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  /* a year that is still being typed stays as it is */
  useLayoutEffect(() => {
    if (y !== null && input.current) input.current.value = String(y);
  }, [id, y]);
  useEffect(() => centerIn(strip.current, strip.current?.querySelector('[aria-pressed=true]')), [id]);
  const step = ([n, label]: (typeof STEPS)[number]) => (
    <Button key={n} variant="ghost" size="sm" class="min-w-13 px-2!" aria-label={`${Math.abs(n)} ${n < 0 ? 'zurück' : 'vor'}`} onClick={() => stepYear(n)}>{label}</Button>
  );
  const options = [{ y: s.y, from: 'bisher' }, ...guesses(s)];
  return (
    <div class="grid gap-4 p-[clamp(16px,3vw,28px)] short:gap-1.5 short:p-2.5">
      <div>
        <h2 id="year-title" class="mb-1 text-[28px] short:sr-only">Jahr korrigieren</h2>
        <p class="m-0 line-clamp-2 text-lg leading-tight short:line-clamp-1 short:text-center short:text-base">„{s.t}“ von {s.a}</p>
      </div>
      <div class="flex flex-wrap items-center justify-center gap-2">
        {STEPS.slice(0, 2).map(step)}
        <input
          ref={input} type="number" inputmode="numeric" min={FIRST_YEAR} max={lastYear()} aria-label="Jahr"
          class="h-20 w-[190px] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none short:h-12 short:text-4xl rounded-2xl border-0 bg-white text-center font-display text-[56px] text-dark max-[560px]:order-first max-[560px]:mx-[calc(50%-95px)]"
          onInput={(e) => {
            const v = Number(e.currentTarget.value);
            setYear(isYear(v) ? v : null);
          }}
        />
        {STEPS.slice(2).map(step)}
      </div>
      {options.length > 1 && (
        <div class="flex flex-wrap items-center justify-center gap-2">
          {options.map((g) => (
            <button key={g.from} class="min-h-11 short:min-h-9 rounded-full border-0 bg-white/18 px-4 font-bold text-white aria-pressed:bg-white aria-pressed:text-dark" aria-pressed={g.y === y} onClick={() => setYear(g.y)}>
              {g.from}: {g.y}
            </button>
          ))}
          <Hint press="left" label="nächster Vorschlag" />
        </div>
      )}
      <p class="m-0 min-h-[2.6em] rounded-[14px] bg-dark/45 px-4 py-2.5 text-center text-lg short:min-h-0 short:py-1.5 short:text-base leading-[1.3] font-bold" aria-live="polite">{outcome()}</p>
      {ids.length > 1 && (
        <div>
          <p class="mt-0 mb-1.5 text-sm short:sr-only">Andere Karte falsch? Antippen{pads.length > 0 && ' oder mit L / R wechseln'}.</p>
          <div ref={strip} class="relative flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]">
            {ids.map((c) => (
              <button key={c} class="flex-none rounded-[14px] border-0 bg-transparent p-0 aria-pressed:shadow-[0_0_0_4px_var(--color-lime)]" aria-pressed={c === id} aria-label={`${S.pool[c].y}: ${S.pool[c].t}`} onClick={() => pickYearCard(c)}>
                <YearCard id={c} class="h-[76px] w-[88px] short:h-14 [&>span:last-child]:line-clamp-2 short:[&>span:last-child]:line-clamp-1" />
              </button>
            ))}
          </div>
        </div>
      )}
      <div class="flex flex-wrap gap-2.5 *:flex-1 short:*:min-h-11">
        <Button autofocus disabled={!canApply()} onClick={() => applyYearEdit()}>Übernehmen<Hint press="accept" label="übernehmen" mono /></Button>
        <Button variant="ghost" onClick={closeYear}>Abbrechen<Hint press="decline" label="abbrechen" /></Button>
      </div>
      {pads.length > 0 && <p class="m-0 text-center text-sm short:text-xs">Stick links / rechts: 1 Jahr, hoch / runter: 10 Jahre{by !== null && pads.length > 1 && `. P${by + 1} hat die Steuerung`}</p>}
    </div>
  );
}

/** Lives outside the screens, like the settings. */
export function YearFix() {
  padSignal.useSubscribe();
  const ref = useRef<HTMLDialogElement>(null);
  const open = !!S.yearEdit;
  useLayoutEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  return (
    <dialog
      ref={ref} aria-labelledby="year-title"
      class="m-auto max-h-[calc(100dvh-24px)] w-[min(620px,calc(100vw-24px))] overflow-y-auto rounded-[22px] border-0 bg-(--bg) p-0 text-white backdrop:bg-black/60"
      onClose={closeYear}
      onClick={(e) => e.target === e.currentTarget && closeYear()}
      onKeyDown={(e) => {
        if (KEYS[e.key]) stepYear(KEYS[e.key]);
        else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) applyYearEdit();
        else return;
        e.preventDefault();
      }}
    >
      {open && <YearForm />}
    </dialog>
  );
}
