/* End of the game: award ceremony (podium and ranking) and statistics, as two tabs. */
import { Avatar, Figure } from '../characters/Figure';
import { HudButtons } from '../components/GameStage';
import { PadHint } from '../components/PadIcon';
import { SongChoice } from '../components/SongChoice';
import { Timeline } from '../components/Timeline';
import { Button } from '../components/ui';
import { newGame, showEndTab, toSetup } from '../game/actions';
import { ranking, songPool, songsNeeded } from '../game/rules';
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
  1: 'h-[32cqh] bg-lime',
  2: 'h-[23cqh] bg-white',
  3: 'h-[15cqh] bg-orange',
};

const END_BUTTON = 'leading-tight not-wide:min-h-11! not-wide:px-2! not-wide:text-[13px]!';

const indexOf = (p: { name: string; char: string }) => S.players.findIndex((x) => x.name === p.name && x.char === p.char);

function Tabs() {
  const tab = (k: 'podium' | 'stats', label: string) => (
    <button
      role="tab"
      aria-selected={S.endTab === k}
      class={`min-h-12 border-0 border-b-3 bg-transparent px-4 text-lg font-bold text-white not-wide:min-h-10 not-wide:px-2 not-wide:text-[15px] ${S.endTab === k ? 'border-lime' : 'border-transparent opacity-70 hover:opacity-100'}`}
      onClick={() => showEndTab(k)}
    >
      {label}
    </button>
  );
  return (
    <header class="flex flex-none items-center justify-between gap-2">
      <div class="flex gap-1" role="tablist">{tab('podium', 'Siegerehrung')}{tab('stats', 'Statistiken')}</div>
      <HudButtons />
    </header>
  );
}

function Ceremony() {
  const rk = ranking(S);
  const tie = rk.length > 1 && rk[1].rank === 1;
  const title = tie ? andList(rk.filter((p) => p.rank === 1).map((p) => p.name)) + ' gewinnen gemeinsam!' : rk[0].name + ' gewinnt!';
  const order = [[rk[1], 2], [rk[0], 1], [rk[2], 3]] as const;
  return (
    <section class="flex min-h-0 flex-1 gap-5 compact:gap-3 tall:flex-col tall:gap-2">
      <div class="ceremony-glow relative flex min-h-0 flex-[1.3] flex-col overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#141a8f,#0b1056)] px-4 pt-4 text-center not-wide:rounded-2xl not-wide:px-2 not-wide:pt-2">
        <div class="conf pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
          {CONFETTI.map((style, i) => <i key={i} style={style} />)}
        </div>
        <h1 class={`relative z-1 mb-1 line-clamp-3 flex-none text-balance ${title.length > 32 ? 'text-[28px] not-wide:text-base' : 'text-[44px] not-wide:text-[22px]'}`}>
          {title}
        </h1>
        <div class="relative z-1 mx-auto min-h-0 w-full max-w-[760px] flex-1 [container-type:size]">
          <div class="grid h-full grid-cols-3 items-end gap-2">
            {order.map(([p, pos]) =>
              p ? (
                <div key={pos} class="grid justify-items-center">
                  <div class={`pf relative aspect-[200/220] ${pos === 1 ? 'w-[min(30cqw,38cqh)]' : 'w-[min(26cqw,33cqh)]'}`}><Figure id={p.char} mode={p.rank === 1 ? 'win' : 'clap'} /></div>
                  <div class={`mt-1 grid w-full content-start justify-items-center rounded-t-2xl pt-[2cqh] font-display text-[min(13cqh,56px)] leading-none text-dark ${STEPS[pos]}`}>{p.rank}</div>
                  <div class="grid h-10 w-full content-center bg-dark/45 text-[15px] leading-tight not-wide:h-8 not-wide:text-xs not-wide:leading-tight"><b class="truncate px-1">{p.name}</b><small class="opacity-85">{cardTxt(p.cards.length)}</small></div>
                </div>
              ) : <div key={pos} />,
            )}
          </div>
        </div>
      </div>
      <div class="flex min-h-0 flex-1 flex-col justify-center gap-4 not-wide:gap-2 tall:flex-none">
        <div class="flex min-h-0 flex-col rounded-[22px] bg-(--soft) p-3 not-wide:rounded-xl not-wide:p-1">
          {rk.map((p) => (
            <button key={p.name + p.char} class="flex h-16 min-h-0 flex-initial items-center gap-3 rounded-xl border-0 bg-transparent px-2 text-left text-white hover:bg-white/10 compact:h-10 tall:h-[5.4cqh]" onClick={() => showEndTab('stats', indexOf(p))}>
              <span class="w-8 font-display text-2xl not-wide:w-5 not-wide:text-base">{p.rank}</span>
              <Avatar id={p.char} cls="sm" />
              <span class="grid flex-1 leading-tight not-wide:flex not-wide:items-baseline not-wide:justify-between not-wide:gap-2 not-wide:text-sm"><b class="truncate">{p.name}</b><small class="flex-none whitespace-nowrap opacity-75">{cardTxt(p.cards.length)} · {chipTxt(p.chips)}</small></span>
              <span class="text-2xl leading-none opacity-60" aria-hidden="true">›</span>
            </button>
          ))}
        </div>
        <SongChoice keepPlayers class="flex-none" />
        <div class="grid flex-none gap-3 not-wide:grid-cols-2 not-wide:gap-2">
          <Button data-first size="lg" class={END_BUTTON} disabled={songPool(S).length < songsNeeded(S, true)} onClick={() => newGame(true)}>Nochmal spielen<PadHint press="accept" label="nochmal spielen" by="master" hold /></Button>
          <Button size="lg" class={END_BUTTON} variant="ghost" onClick={toSetup}>Zurück zum Hauptmenü</Button>
        </div>
      </div>
    </section>
  );
}

const Bar = ({ label, t, color }: { label: string; t: Tally; color: string }) => (
  <div class="grid max-h-7 min-h-0 flex-1 grid-cols-[minmax(0,6em)_minmax(0,1fr)_auto] items-center gap-2 text-sm leading-none not-wide:gap-1.5 not-wide:text-[11px]">
    <span class="truncate leading-[1.2]">{label}</span>
    <span class="h-3 overflow-hidden rounded-full bg-white/12 not-wide:h-2"><span class="block h-full rounded-full" style={{ width: rate(t) + '%', background: color }} /></span>
    <span class="whitespace-nowrap tabular-nums opacity-85">{t.right}/{t.total}</span>
  </div>
);

const Bars = ({ title, rows, color }: { title: string; rows: [string, Tally][]; color: string }) => (
  <div class="flex min-h-0 flex-1 flex-col gap-1 not-wide:gap-0.5">
    <span class="truncate text-sm font-semibold opacity-80 not-wide:text-[11px]">{title}</span>
    {rows.map(([k, t]) => <Bar key={k} label={k} t={t} color={color} />)}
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
    <dl class="m-0 grid flex-none grid-cols-3 gap-2 not-wide:gap-1">
      {items.map(([k, v]) => (
        <div key={k} class="rounded-xl bg-white/8 px-3 py-1.5 not-wide:rounded-lg not-wide:px-2 not-wide:py-0.5">
          <dt class="truncate text-xs font-semibold opacity-75 not-wide:text-[10px] not-wide:leading-tight">{k}</dt>
          <dd class="m-0 truncate font-display text-lg leading-tight not-wide:text-[13px]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One player at a time; the list on the side switches between them. */
function Stats() {
  const stats = playerStats(S);
  const rk = ranking(S);
  const i = S.statFor ?? indexOf(rk[0]);
  const p = rk.find((r) => indexOf(r) === i)!;
  const st = stats[i];
  const color = PLAYER_COLORS[i];
  const total = (S.log || []).filter((e) => e.how === 'guess').length;
  const decades = Object.entries(st.decades).sort(([a], [b]) => (a.length - b.length) || a.localeCompare(b));
  const gs = Object.entries(st.genres).sort(([, a], [, b]) => b.total - a.total).slice(0, 6);
  return (
    <section class="flex min-h-0 flex-1 gap-4 compact:gap-2 tall:flex-col tall:gap-2">
      <div class="flex w-[220px] flex-none flex-col gap-2 compact:w-[130px] compact:gap-1 tall:w-full tall:flex-row tall:gap-1">
        {rk.map((r) => {
          const k = indexOf(r);
          return (
            <button key={k} class={`flex h-16 min-h-0 flex-initial items-center gap-2.5 rounded-xl border-0 border-b-4 border-(--pc) px-2.5 text-left font-bold compact:h-10 compact:gap-1.5 compact:px-1.5 compact:text-[13px] tall:h-11 tall:flex-1 tall:justify-center tall:px-0 ${k === i ? 'bg-white text-dark' : 'bg-white/14 text-white hover:bg-white/24'}`} style={{ '--pc': PLAYER_COLORS[k] }} aria-pressed={k === i} aria-label={r.name} onClick={() => showEndTab('stats', k)}>
              <Avatar id={r.char} cls="sm" /><span class="truncate tall:hidden">{r.name}</span>
            </button>
          );
        })}
        <p class="m-0 mt-auto text-sm leading-snug opacity-85 not-wide:hidden">{total} Songs gespielt.{!gs.length && ' Ohne Genre-Angaben in den Musikdateien zählen hier die Jahrzehnte.'}</p>
      </div>
      <div key={i} class="flex min-h-0 flex-1 flex-col gap-3 rounded-[22px] bg-(--soft) p-4 not-wide:gap-1.5 not-wide:rounded-xl not-wide:p-2">
        <div class="flex flex-none items-baseline gap-3 leading-tight">
          <h2 class="flex-none text-3xl not-wide:text-lg">{p.rank}. {p.name}</h2>
          <span class="truncate text-base opacity-80 not-wide:text-xs">
            {cardTxt(p.cards.length)}
            {st.bestGenre ? ` · kennt sich mit ${st.bestGenre} aus` : st.bestDecade ? ` · stark in den ${st.bestDecade}` : ''}
          </span>
        </div>
        <Figures st={st} />
        <div class="flex min-h-0 flex-1 gap-6 not-wide:gap-3">
          {gs.length > 0 && <Bars title="Genres (richtig / gespielt)" rows={gs} color={color} />}
          {decades.length > 0 && <Bars title="Jahrzehnte (richtig / gespielt)" rows={decades} color={color} />}
        </div>
        <div class="flex-none not-wide:hidden"><Timeline player={p} cardSize="rank" /></div>
        <div class="wide:hidden flex flex-none gap-0.5" aria-label="Zeitleiste">
          {p.cards.map((id) => <span key={id} class="max-w-14 flex-1 rounded bg-white/16 py-1 text-center text-[11px] leading-none font-bold tabular-nums">{S.pool[id].y}</span>)}
        </div>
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
