/* Reveal: song cover, title and year, the avatars reacting, and how everyone had placed the card. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { curFx, sourceOf } from '../audio/player';
import { Figure } from '../characters/Figure';
import { AfterControls } from '../components/Audio';
import { decadeBg, TransitionName, TransitionOverlay, transitionClass } from '../components/Card';
import { YearCard } from '../components/CardRow';
import { centerIn, FitSquare } from '../components/GameStage';
import { PadHint } from '../components/PadIcon';
import { YearButton } from '../components/YearFix';
import { Head } from '../components/Stage';
import { Button } from '../components/ui';
import { play } from '../game/actions';
import { isOver, nextPlayer, placedOn } from '../game/rules';
import { coverOf } from '../lib/cover';
import { andList, PLAYER_COLORS } from '../lib/util';
import { S } from '../store';
import type { PoolSong } from '../types';

function Cover({ s }: { s: PoolSong }) {
  const [url, setUrl] = useState<string | null>(s.img || null);
  useEffect(() => {
    let alive = true;
    setUrl(s.img || null);
    void coverOf(s).then((u) => alive && setUrl(u));
    return () => void (alive = false);
  }, [S.last?.id]);
  return (
    <FitSquare>
    <div key={S.txSeq} class={`relative size-full overflow-hidden rounded-[22px] shadow-[inset_0_-8px_0_rgba(0,0,0,.15)] not-wide:rounded-xl ${decadeBg(s.y)} ${transitionClass()}`}>
      <TransitionOverlay />
      {url ? (
        <img class="block size-full object-cover" src={url} alt={`Cover von „${s.t}“`} />
      ) : (
        <svg class="block size-full" viewBox="0 0 100 100" role="img" aria-label="Kein Cover vorhanden">
          <circle cx="50" cy="50" r="38" fill="#10121a" />
          {[34, 30, 26, 22].map((r) => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#2c3042" stroke-width=".7" />)}
          <circle cx="50" cy="50" r="13" fill="rgba(255,255,255,.9)" />
          <text x="50" y="54" text-anchor="middle" font-family="Archivo Black,Arial Black,sans-serif" font-size="10" fill="#10121a">{s.y}</text>
        </svg>
      )}
    </div>
    </FitSquare>
  );
}

/** An avatar box that reacts to the result; its text and figure follow the size of the box. */
function Reactor({ pi, mood, label, ok }: { pi: number; mood: 'cheer' | 'sad'; label: string; ok: boolean }) {
  const o = S.players[pi];
  return (
    <div class={`reactor relative h-full w-full overflow-hidden rounded-[22px] [container-type:size] not-wide:rounded-xl ${ok ? 'bg-[linear-gradient(180deg,#1a7a3c,#0d3f22)]' : 'bg-[linear-gradient(180deg,#5a1a44,#2a0d22)]'}`} style={{ '--pc': PLAYER_COLORS[pi] }}>
      <div class="flex h-full flex-col items-center px-[4cqw] py-[3cqh]">
        <div class={`pop flex-none font-display text-[clamp(6px,min(12cqw,17cqh),44px)] leading-tight whitespace-nowrap ${ok ? 'text-lime' : 'text-pink'}`}>{label}</div>
        <div class="grid min-h-0 w-full flex-1 place-items-center [container-type:size]">
          <div class="figbox relative h-[min(100cqh,99cqw)] w-[min(90cqw,90cqh)]"><Figure id={o.char} mode={mood} bg /></div>
        </div>
        <b class="flex max-w-full flex-none items-center gap-1.5 text-[clamp(10px,min(8cqw,12cqh),20px)] leading-tight">
          <span class="flex-none rounded bg-(--pc) px-1 font-display text-[.8em] text-dark">P{pi + 1}</span>
          <span class="truncate">{o.name}</span>
        </b>
      </div>
    </div>
  );
}

/** The timeline as it was before the reveal, with every placement marked green (right) or red (wrong).
    What was just placed is the largest, the cards around it are small. */
function Placements() {
  const L = S.last!;
  const p = S.players[S.cur];
  const y = S.pool[L.id].y;
  const cards = placedOn(S);
  const valid = (i: number) => (i === 0 || cards[i - 1].y <= y) && (i === cards.length || y <= cards[i].y);
  const right = Array.from({ length: cards.length + 1 }, (_, i) => i).find(valid)!;
  const anyRight = L.ok || (L.chal || []).some((c) => c.ok);
  return (
    <Strip
      cards={cards}
      marks={(i) => {
        const m: Mark[] = [];
        if (S.slot === i) m.push({ text: String(y), ok: L.ok, who: p.name, own: true });
        for (const c of L.chal || []) if (c.slot === i) m.push({ text: 'P' + (c.pi + 1), ok: !!c.ok, who: S.players[c.pi].name, color: PLAYER_COLORS[c.pi] });
        if (!anyRight && i === right) m.push({ text: String(y), ok: true, who: 'Hier wäre es richtig', ghost: true });
        return m;
      }}
    />
  );
}

interface Mark { text: string; ok: boolean; who: string; own?: boolean; color?: string; ghost?: boolean }

function Strip({ cards, marks }: { cards: { id: number; y: number }[]; marks: (gap: number) => Mark[] }) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => centerIn(strip.current, strip.current?.querySelector('[data-own]')), [S.last?.id]);
  const mark = (m: Mark, k: number) => (
    <div key={k} data-own={m.own} class={`grid flex-none content-center justify-items-center rounded-xl px-1.5 text-center ${m.own ? 'h-[136px] w-[132px] gap-1.5 not-wide:h-[72px] not-wide:w-[88px] not-wide:gap-0.5' : 'h-[104px] w-[100px] gap-1 not-wide:h-[58px] not-wide:w-[72px] not-wide:gap-0'} ${m.ghost ? 'border-2 border-dashed border-[#3ddc84] text-[#3ddc84]' : m.ok ? 'bg-[#3ddc84] text-dark' : 'bg-[#ff4d6d] text-dark'}`}>
      <span class={`font-display leading-none ${m.own ? 'text-[42px] not-wide:text-[26px]' : 'text-[26px] not-wide:text-lg'}`}>{m.text}</span>
      <span class={`max-w-full font-bold ${m.ghost ? '' : 'truncate'} ${m.own ? 'text-base leading-tight not-wide:text-xs' : 'text-[13px] leading-tight not-wide:text-[11px]'}`}>{m.who}</span>
      {!m.ghost && <span class={`leading-tight font-bold ${m.own ? 'text-base not-wide:text-xs' : 'text-[13px] not-wide:text-[11px]'}`}>{m.ok ? 'richtig' : 'falsch'}</span>}
    </div>
  );
  return (
    <div ref={strip} class="relative flex items-center justify-center-safe gap-1.5 overflow-x-auto [scrollbar-width:none] not-wide:gap-1">
      {cards.flatMap(({ id, y }, i) => [
        ...marks(i).map(mark),
        <YearCard key={id} id={id} was={y} class="h-[84px] w-[88px] flex-none [&>span:last-child]:line-clamp-2 not-wide:h-10 not-wide:w-14 not-wide:p-1! not-wide:[&>span:last-child]:line-clamp-1" />,
      ])}
      {marks(cards.length).map(mark)}
    </div>
  );
}

export function Reveal() {
  const p = S.players[S.cur];
  const L = S.last!;
  const s = S.pool[L.id];
  const next = S.players[nextPlayer(S)];
  const chal = L.chal || [];
  const names = andList(chal.map((c) => S.players[c.pi].name));
  const many = chal.length > 1;
  const thief = L.thief != null ? S.players[L.thief] : null;
  const head = L.ok ? 'Richtig!' : 'Daneben.';
  const hitsterText = !chal.length ? ''
    : L.ok ? `${names} ${many ? 'haben' : 'hat'} Hitster! gerufen und den Chip verloren.`
    : thief ? `HITSTER! ${thief.name} lag richtig und schnappt sich die Karte.`
    : `${names} ${many ? 'haben' : 'hat'} Hitster! gerufen, lag${many ? 'en' : ''} aber auch daneben.`;

  const cards = thief ? `${thief.name} hat jetzt ${thief.cards.length} von ${S.target} Karten.`
    : L.ok ? `${p.name} hat jetzt ${p.cards.length} von ${S.target} Karten.` : '';

  return (
    <>
      <Head />
      <section class="flex min-h-0 flex-1 gap-4 compact:gap-3 tall:flex-col tall:gap-2">
        <div class="flex min-h-0 w-[68%] flex-none gap-5 compact:w-[60%] compact:gap-3 tall:h-[30cqh] tall:w-full tall:gap-3">
          <div class="flex w-1/2 flex-none flex-col items-center gap-1 text-center tall:w-[46%]">
            <Cover s={s} />
            <span class="flex-none leading-tight not-wide:hidden"><TransitionName /></span>
          </div>
          <div class="flex flex-1 flex-col items-start justify-center gap-2 overflow-hidden not-wide:gap-1">
            <div class="font-display flex-none text-[88px] leading-none tracking-[-.03em] not-wide:text-[44px] compact:text-[38px]">{s.y}</div>
            <YearButton id={L.id} />
            <p class="m-0 line-clamp-3 flex-none text-2xl leading-tight font-bold wrap-anywhere not-wide:line-clamp-2 not-wide:text-base not-wide:leading-tight" title={s.t}>„{s.t}“</p>
            <p class="m-0 line-clamp-2 flex-none text-xl leading-tight opacity-85 not-wide:line-clamp-1 not-wide:text-sm">von {s.a}</p>
            <div class="mt-1 flex max-h-[68px] flex-wrap gap-1.5 overflow-hidden not-wide:hidden">
              {[...s.w, s.pl, ...(s.g ? [s.g] : [])].map((w, i) => <span key={i} class="max-w-full truncate rounded-full bg-white/18 px-2.5 py-1 text-[13px] font-bold">{w}</span>)}
            </div>
            {sourceOf(s) && <div class="mt-1 flex flex-none flex-wrap gap-2 not-wide:gap-1 compact:m-0 compact:[&_button]:min-h-8 compact:[&_button]:px-3 compact:[&_button]:text-[13px]"><AfterControls fx={s.f ? curFx() : 'normal'} /></div>}
          </div>
        </div>
        <div class="flex min-h-0 flex-1 gap-3 not-wide:gap-2">
          <Reactor pi={S.cur} mood={L.ok ? 'cheer' : 'sad'} label={head} ok={L.ok} />
          {chal.length > 0 && (
            <div class="grid min-h-0 w-full auto-rows-[minmax(0,1fr)] gap-2" style={{ gridTemplateColumns: `repeat(${chal.length > 2 ? 2 : 1}, minmax(0, 1fr))` }}>
              {chal.map((c) => (
                <Reactor key={c.pi} pi={c.pi} mood={L.thief === c.pi ? 'cheer' : 'sad'} ok={!!c.ok} label={L.thief === c.pi ? 'Geschnappt!' : c.ok ? 'Auch richtig' : 'Daneben.'} />
              ))}
            </div>
          )}
        </div>
      </section>
      <section class="flex flex-none items-stretch gap-4 wide:grid wide:grid-cols-[minmax(0,1fr)_auto] wide:items-center wide:gap-y-3 wide:rounded-[22px] wide:bg-(--soft) wide:p-4 compact:gap-3 tall:flex-col tall:gap-2">
        <div class="wide:contents not-wide:grid compact:w-[60%] not-wide:flex-none not-wide:content-center not-wide:gap-1 not-wide:rounded-xl not-wide:bg-(--soft) not-wide:p-2 tall:w-full">
          <div class="wide:col-span-full"><Placements /></div>
          <div>
            <span class="text-sm leading-tight font-semibold opacity-80 not-wide:hidden">So wurde gelegt</span>
            {(hitsterText || cards) && <p class="m-0 line-clamp-2 text-[15px] leading-tight not-wide:text-xs not-wide:leading-tight"><b>{hitsterText}</b> <span class="opacity-85">{cards}</span></p>}
          </div>
        </div>
        <div class="flex flex-1 flex-col justify-center gap-3 wide:col-start-2 wide:flex-row wide:items-center wide:*:w-auto not-wide:gap-2">
          {S.earned
            ? <Button variant="white" size="sm" disabled class="w-full">Chip gutgeschrieben</Button>
            : <Button variant="ghost" size="sm" class="w-full leading-tight not-wide:px-2! not-wide:text-[13px]!" onClick={() => play('earn')}><i class="inline-block size-5 flex-none rounded-full border-3 border-dotted border-dark bg-lime" aria-hidden="true" />+1: Songname oder Interpret gewusst<PadHint press="left" label="Titel gewusst" by="next" big colored /></Button>}
          <Button size="lg" class="w-full not-wide:min-h-12! not-wide:text-base!" onClick={() => play('next')}><span class="truncate">{isOver(S) ? 'Zur Siegerehrung' : `Weiter: ${next.name}`}</span><PadHint press="accept" label="weiter" by="next" big /></Button>
        </div>
      </section>
    </>
  );
}
