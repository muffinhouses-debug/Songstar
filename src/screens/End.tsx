/* End of the game: award ceremony (podium and ranking) and statistics, as two tabs. */
import { useEffect } from 'preact/hooks';
import { Avatar, Figure } from '../characters/Figure';
import { Timeline } from '../components/Timeline';
import { Button, Panel } from '../components/ui';
import { newGame, showEndTab, toSetup } from '../game/actions';
import { ranking } from '../game/rules';
import { playerStats, rate, type PlayerStats, type Tally } from '../lib/stats';
import { andList, cardTxt, chipTxt, PLAYER_COLORS } from '../lib/util';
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
  1: 'h-[clamp(120px,18vw,200px)] bg-lime',
  2: 'h-[clamp(84px,13vw,150px)] bg-white',
  3: 'h-[clamp(60px,9vw,110px)] bg-orange',
};

const indexOf = (p: { name: string; char: string }) => S.players.findIndex((x) => x.name === p.name && x.char === p.char);

function Tabs() {
  const tab = (k: 'podium' | 'stats', label: string) => (
    <button
      role="tab"
      aria-selected={S.endTab === k}
      class={`min-h-12 border-0 border-b-3 bg-transparent px-4 text-lg font-bold text-white ${S.endTab === k ? 'border-lime' : 'border-transparent opacity-70 hover:opacity-100'}`}
      onClick={() => showEndTab(k)}
    >
      {label}
    </button>
  );
  return <div class="mb-4 flex gap-1 border-b border-white/20" role="tablist">{tab('podium', 'Siegerehrung')}{tab('stats', 'Statistiken')}</div>;
}

function Ceremony() {
  const rk = ranking(S);
  const tie = rk.length > 1 && rk[1].rank === 1;
  const order = [[rk[1], 2], [rk[0], 1], [rk[2], 3]] as const;
  return (
    <section class="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-6 max-[860px]:grid-cols-1">
      <div class="ceremony-glow relative overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#141a8f,#0b1056)] px-4 pt-6 text-center">
        <div class="conf pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
          {CONFETTI.map((style, i) => <i key={i} style={style} />)}
        </div>
        <h1 class="relative z-1 text-[clamp(30px,4.6vw,52px)] text-balance">
          {tie ? andList(rk.filter((p) => p.rank === 1).map((p) => p.name)) + ' gewinnen gemeinsam!' : rk[0].name + ' gewinnt!'}
        </h1>
        <div class="relative z-1 mx-auto mt-6 grid max-w-[620px] grid-cols-3 items-end gap-2">
          {order.map(([p, pos]) =>
            p ? (
              <div key={pos} class="grid min-w-0 justify-items-center gap-1.5">
                <div class={`pf relative aspect-[200/220] ${pos === 1 ? 'w-[min(100%,200px)]' : 'w-[min(100%,160px)]'}`}><Figure id={p.char} mode={p.rank === 1 ? 'win' : 'clap'} bg /></div>
                <div class={`grid w-full content-start justify-items-center rounded-t-2xl pt-3 font-display text-[clamp(32px,5vw,56px)] leading-none text-dark ${STEPS[pos]}`}>{p.rank}</div>
                <div class="text-[clamp(15px,2vw,19px)] font-bold leading-[1.15] wrap-anywhere">{p.name}</div>
                <div class="mb-4 text-[13px] opacity-85">{cardTxt(p.cards.length)}</div>
              </div>
            ) : <div key={pos} />,
          )}
        </div>
      </div>
      <div class="grid gap-4">
        <Panel class="grid gap-1 p-3!">
          {rk.map((p) => (
            <button key={p.name + p.char} class="flex min-h-14 items-center gap-3 rounded-xl border-0 bg-transparent px-2 text-left text-white hover:bg-white/10" onClick={() => showEndTab('stats', indexOf(p))}>
              <span class="w-8 font-display text-2xl">{p.rank}</span>
              <Avatar id={p.char} />
              <span class="grid flex-1 leading-tight"><b class="truncate">{p.name}</b><small class="opacity-75">{cardTxt(p.cards.length)} · {chipTxt(p.chips)}</small></span>
              <span class="text-2xl opacity-60" aria-hidden="true">›</span>
            </button>
          ))}
        </Panel>
        <div class="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-3">
          <Button size="lg" onClick={() => newGame(true)}>Nochmal genau so spielen</Button>
          <Button size="lg" variant="ghost" onClick={toSetup}>Zurück zum Hauptmenü</Button>
        </div>
      </div>
    </section>
  );
}

const Bar = ({ label, t, color }: { label: string; t: Tally; color: string }) => (
  <div class="grid grid-cols-[minmax(0,7em)_minmax(0,1fr)_auto] items-center gap-2 text-sm">
    <span class="truncate">{label}</span>
    <span class="h-3 overflow-hidden rounded-full bg-white/12"><span class="block h-full rounded-full" style={{ width: rate(t) + '%', background: color }} /></span>
    <span class="whitespace-nowrap tabular-nums opacity-85">{t.right}/{t.total}</span>
  </div>
);

function Figures({ st }: { st: PlayerStats }) {
  const items: [string, string | number][] = [
    ['Trefferquote', st.turns ? rate(st) + ' %' : '–'],
    ['Richtig gelegt', `${st.right} von ${st.turns}`],
    ['Titel gewusst', st.named],
    ['Hitster! gerufen', st.calls ? `${st.calls}, ${st.steals} geschnappt` : 0],
    ['Karten geholt', st.bought],
    ['Übersprungen', st.skipped],
  ];
  return (
    <dl class="m-0 grid grid-cols-3 gap-2 max-[480px]:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} class="rounded-xl bg-white/8 px-3 py-2">
          <dt class="text-xs font-semibold opacity-75">{k}</dt>
          <dd class="m-0 font-display text-lg leading-tight">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Stats() {
  const stats = playerStats(S);
  const rk = ranking(S);
  useEffect(() => {
    if (S.statFor !== null) document.getElementById('stat-' + S.statFor)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [S.statFor]);
  const total = (S.log || []).filter((e) => e.how === 'guess').length;
  const genres = Object.keys(Object.assign({}, ...stats.map((s) => s.genres)));
  return (
    <section class="grid gap-4">
      <p class="m-0 opacity-85">
        {total} Songs gespielt. {genres.length ? `Genres aus den Musikdateien: ${genres.length}.` : 'Die Songs hatten keine Genre-Angaben, deshalb zählen hier die Jahrzehnte.'}
      </p>
      <div class="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4">
        {rk.map((p) => {
          const i = indexOf(p);
          const st = stats[i];
          const color = PLAYER_COLORS[i];
          const decades = Object.entries(st.decades).sort(([a], [b]) => (a.length - b.length) || a.localeCompare(b));
          const gs = Object.entries(st.genres).sort(([, a], [, b]) => b.total - a.total).slice(0, 6);
          return (
            <Panel key={i} class={`grid content-start gap-3 ${S.statFor === i ? 'outline-3 outline-lime' : ''}`}>
              <div id={'stat-' + i} class="flex scroll-mt-4 items-center gap-3">
                <Avatar id={p.char} cls="lg" />
                <div class="grid leading-tight">
                  <h3 class="text-2xl">{p.rank}. {p.name}</h3>
                  <span class="text-sm opacity-80">
                    {cardTxt(p.cards.length)}
                    {st.bestGenre ? ` · kennt sich mit ${st.bestGenre} aus` : st.bestDecade ? ` · stark in den ${st.bestDecade}` : ''}
                  </span>
                </div>
              </div>
              <Figures st={st} />
              {gs.length > 0 && (
                <div class="grid gap-1.5">
                  <span class="text-sm font-semibold opacity-80">Genres (richtig / gespielt)</span>
                  {gs.map(([g, t]) => <Bar key={g} label={g} t={t} color={color} />)}
                </div>
              )}
              {decades.length > 0 && (
                <div class="grid gap-1.5">
                  <span class="text-sm font-semibold opacity-80">Jahrzehnte (richtig / gespielt)</span>
                  {decades.map(([d, t]) => <Bar key={d} label={d} t={t} color={color} />)}
                </div>
              )}
              <div>
                <span class="text-sm font-semibold opacity-80">Zeitleiste</span>
                <Timeline player={p} cardSize="rank" />
              </div>
            </Panel>
          );
        })}
      </div>
    </section>
  );
}

export function End() {
  return (
    <>
      <Tabs />
      {S.endTab === 'stats' ? <Stats /> : <Ceremony />}
    </>
  );
}
