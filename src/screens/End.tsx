/* Award ceremony: podium 2-1-3, confetti, full ranking below. */
import { Avatar, Figure } from '../characters/Figure';
import { Timeline } from '../components/Timeline';
import { Button, Panel } from '../components/ui';
import { newGame, toSetup } from '../game/actions';
import { ranking } from '../game/rules';
import { andList, cardTxt, chipTxt } from '../lib/util';
import { S } from '../store';

/* seeded, so the confetti stays put between renders */
function confettiPieces() {
  const colors = ['#d7ff3c', '#ff6fae', '#ff9a3d', '#9fd8ff', '#ffffff'];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 70 }, (_, i) => ({
    left: (rnd() * 100).toFixed(1) + '%',
    background: colors[i % 5],
    animationDuration: (3 + rnd() * 3).toFixed(2) + 's',
    animationDelay: (rnd() * 4).toFixed(2) + 's',
    '--dx': Math.round(rnd() * 160 - 80) + 'px',
    '--r': Math.round(rnd() * 900 - 450) + 'deg',
  }));
}
const CONFETTI = confettiPieces();

const STEPS: Record<number, string> = {
  1: 'h-[clamp(120px,22vw,190px)] bg-lime',
  2: 'h-[clamp(84px,15vw,130px)] bg-white',
  3: 'h-[clamp(60px,11vw,95px)] bg-orange',
};

export function End() {
  const rk = ranking(S);
  const tie = rk.length > 1 && rk[1].rank === 1;
  const order = [[rk[1], 2], [rk[0], 1], [rk[2], 3]] as const;
  return (
    <>
      <section class="ceremony-glow relative overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#141a8f,#0b1056)] px-4 pt-6 text-center">
        <div class="conf pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
          {CONFETTI.map((style, i) => <i key={i} style={style} />)}
        </div>
        <div class="relative z-1">
          <div class="text-sm font-semibold opacity-80">{S.deck.length ? 'Siegerehrung' : 'Stapel leer · Siegerehrung'}</div>
          <h1 class="mt-1 text-[clamp(36px,7vw,64px)] text-balance">
            {tie ? andList(rk.filter((p) => p.rank === 1).map((p) => p.name)) + ' gewinnen gemeinsam!' : rk[0].name + ' gewinnt!'}
          </h1>
        </div>
        <div class="relative z-1 mx-auto mt-[18px] grid max-w-[760px] grid-cols-3 items-end gap-2.5">
          {order.map(([p, pos]) =>
            p ? (
              <div key={pos} class="grid min-w-0 justify-items-center gap-1.5">
                <div class={`pf relative aspect-[200/220] ${pos === 1 ? 'w-[min(100%,210px)]' : 'w-[min(100%,160px)]'}`}><Figure id={p.char} mode={p.rank === 1 ? 'win' : 'clap'} /></div>
                <div class="text-[clamp(15px,2.4vw,20px)] font-bold leading-[1.15] wrap-anywhere">{p.name}</div>
                <div class="text-[13px] opacity-85">{cardTxt(p.cards.length)} · {chipTxt(p.chips)}</div>
                <div class={`grid w-full content-start justify-items-center rounded-t-2xl pt-3 font-display text-[clamp(32px,6vw,52px)] leading-none text-dark ${STEPS[pos]}`}>{p.rank}</div>
              </div>
            ) : <div key={pos} />,
          )}
        </div>
      </section>
      <Panel class="mt-4">
        <div class="flex flex-wrap gap-2.5">
          <Button onClick={() => newGame(true)}>Nochmal mit denselben Leuten</Button>
          <Button variant="ghost" onClick={toSetup}>Zum Setup</Button>
        </div>
        <div class="mt-5 grid gap-3.5">
          {rk.map((p, i) => (
            <div key={i} class="grid grid-cols-[44px_minmax(0,1fr)] items-start gap-3">
              <div class="font-display text-[28px] leading-none">{p.rank}</div>
              <div>
                <h3 class="mb-1.5 flex items-center gap-2.5 text-xl">
                  <Avatar id={p.char} />
                  <span>{p.name} · {cardTxt(p.cards.length)}{p.chips ? ' · ' + chipTxt(p.chips) : ''}</span>
                </h3>
                <Timeline player={p} cardSize="rank" />
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}
