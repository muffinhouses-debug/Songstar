/* Reveal: song cover, title and year, the avatars reacting, and how everyone had placed the card. */
import { useEffect, useState } from 'preact/hooks';
import { curFx, sourceOf } from '../audio/player';
import { Figure } from '../characters/Figure';
import { AfterControls } from '../components/Audio';
import { decadeBg, TransitionName, TransitionOverlay, transitionClass } from '../components/Card';
import { ChipStack } from '../components/Chips';
import { Head } from '../components/Stage';
import { Button, Panel } from '../components/ui';
import { play } from '../game/actions';
import { isOver } from '../game/rules';
import { coverOf } from '../lib/cover';
import { andList, chipTxt, PLAYER_COLORS } from '../lib/util';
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
    <div key={S.txSeq} class={`relative aspect-square w-full overflow-hidden rounded-[22px] shadow-[0_10px_0_rgba(0,0,0,.2)] ${decadeBg(s.y)} ${transitionClass()}`}>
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
  );
}

/** A tall avatar box that reacts to the result. */
function Reactor({ pi, mood, label, ok, small, wide }: { pi: number; mood: 'cheer' | 'sad'; label: string; ok: boolean; small?: boolean; wide?: boolean }) {
  const o = S.players[pi];
  return (
    <div class={`reactor relative grid content-end justify-items-center overflow-hidden rounded-[22px] px-3 pt-4 pb-3 ${ok ? 'bg-[linear-gradient(180deg,#1a7a3c,#0d3f22)]' : 'bg-[linear-gradient(180deg,#5a1a44,#2a0d22)]'} ${small ? 'min-h-[200px]' : 'min-h-[320px] h-full max-[560px]:min-h-[240px]'} ${wide ? 'max-[900px]:col-span-2' : ''}`} style={{ '--pc': PLAYER_COLORS[pi] }}>
      <span class="absolute top-3 left-3 rounded-md bg-(--pc) px-2 py-0.5 font-display text-xs text-dark">P{pi + 1}</span>
      <div class={`pop font-display leading-none ${small ? 'text-2xl' : 'text-[clamp(24px,4vw,44px)]'} ${ok ? 'text-lime' : 'text-pink'}`}>{label}</div>
      <div class={`figbox relative aspect-[200/220] ${small ? 'w-[min(100%,150px)]' : 'w-[min(100%,250px)]'}`}><Figure id={o.char} mode={mood} bg /></div>
      <b class="mt-1 max-w-full truncate text-lg">{o.name}</b>
    </div>
  );
}

/** The timeline as it was before the reveal, with every placement marked green (right) or red (wrong). */
function Placements() {
  const L = S.last!;
  const p = S.players[S.cur];
  const y = S.pool[L.id].y;
  if (L.how === 'buy')
    return <Strip cards={p.cards} marks={(i) => (p.cards[i] === L.id ? [{ text: String(y), ok: true, who: p.name }] : [])} skip={L.id} />;
  const cards = p.cards.filter((id) => id !== L.id);
  const valid = (i: number) => (i === 0 || S.pool[cards[i - 1]].y <= y) && (i === cards.length || y <= S.pool[cards[i]].y);
  const right = Array.from({ length: cards.length + 1 }, (_, i) => i).find(valid)!;
  const anyRight = L.ok || (L.chal || []).some((c) => c.ok);
  return (
    <Strip
      cards={cards}
      marks={(i) => {
        const m: Mark[] = [];
        if (S.slot === i) m.push({ text: String(y), ok: L.ok, who: p.name });
        for (const c of L.chal || []) if (c.slot === i) m.push({ text: 'P' + (c.pi + 1), ok: !!c.ok, who: S.players[c.pi].name, color: PLAYER_COLORS[c.pi] });
        if (!anyRight && i === right) m.push({ text: String(y), ok: true, who: 'Hier wäre es richtig', ghost: true });
        return m;
      }}
    />
  );
}

interface Mark { text: string; ok: boolean; who: string; color?: string; ghost?: boolean }

function Strip({ cards, marks, skip }: { cards: number[]; marks: (gap: number) => Mark[]; skip?: number }) {
  const mark = (m: Mark, k: number) => (
    <div key={k} class={`grid w-[86px] flex-none justify-items-center gap-1 rounded-xl px-1.5 py-2 text-center ${m.ghost ? 'border-2 border-dashed border-[#3ddc84] text-[#3ddc84]' : m.ok ? 'bg-[#3ddc84] text-dark' : 'bg-[#ff4d6d] text-dark'}`}>
      <span class="font-display text-xl leading-none">{m.text}</span>
      <span class="max-w-full truncate text-[11px] font-bold">{m.who}</span>
      {!m.ghost && <span class="text-[11px] font-bold">{m.ok ? 'richtig' : 'falsch'}</span>}
    </div>
  );
  return (
    <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
      {cards.flatMap((id, i) => [
        ...marks(i).map(mark),
        id === skip ? null : <span key={id} class="flex-none rounded-lg bg-white/16 px-2.5 py-2 font-display text-lg leading-none">{S.pool[id].y}</span>,
      ])}
      {marks(cards.length).map(mark)}
    </div>
  );
}

export function Reveal() {
  const p = S.players[S.cur];
  const L = S.last!;
  const s = S.pool[L.id];
  const next = S.players[(S.cur + 1) % S.players.length];
  const chal = L.chal || [];
  const names = andList(chal.map((c) => S.players[c.pi].name));
  const many = chal.length > 1;
  const thief = L.thief != null ? S.players[L.thief] : null;
  const head = L.how === 'buy' ? 'Eingelöst!' : L.ok ? 'Richtig!' : 'Daneben.';
  const hitsterText = !chal.length ? ''
    : L.ok ? `${names} ${many ? 'haben' : 'hat'} Hitster! gerufen und den Chip verloren.`
    : thief ? `HITSTER! ${thief.name} lag richtig und schnappt sich die Karte.`
    : `${names} ${many ? 'haben' : 'hat'} Hitster! gerufen, lag${many ? 'en' : ''} aber auch daneben.`;

  return (
    <>
      <Head />
      <section class={`grid items-stretch gap-5 ${chal.length ? 'grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)]' : 'grid-cols-[minmax(0,1.7fr)_minmax(0,2fr)]'} max-[900px]:grid-cols-2`}>
        <div class="grid content-start justify-items-center gap-3 max-[900px]:col-span-2 max-[900px]:[&>div:first-child]:max-w-[420px]">
          <Cover s={s} />
          <TransitionName />
        </div>
        <Reactor pi={S.cur} mood={L.ok ? 'cheer' : 'sad'} label={head} ok={L.ok} wide={!chal.length} />
        {chal.length > 0 && (
          <div class="grid content-stretch gap-3">
            {chal.map((c) => (
              <Reactor key={c.pi} pi={c.pi} small={many} mood={L.thief === c.pi ? 'cheer' : 'sad'} ok={!!c.ok} label={L.thief === c.pi ? 'Geschnappt!' : c.ok ? 'Auch richtig' : 'Daneben.'} />
            ))}
          </div>
        )}
      </section>
      <section class="mt-5 grid grid-cols-[minmax(0,1.7fr)_minmax(0,2fr)] items-start gap-5 max-[900px]:grid-cols-1">
        <div class="grid gap-1">
          <p class="m-0 text-xl font-bold leading-tight">„{s.t}“ <span class="font-normal opacity-85">von {s.a}</span></p>
          <div class="font-display text-[clamp(56px,8vw,88px)] leading-none tracking-[-.03em]">{s.y}</div>
          <div class="mt-1 flex flex-wrap gap-1.5">
            {[...s.w, s.pl, ...(s.g ? [s.g] : [])].map((w, i) => <span key={i} class="whitespace-nowrap rounded-full bg-white/18 px-2.5 py-1 text-[13px] font-bold">{w}</span>)}
          </div>
          {sourceOf(s) && <div class="mt-2 flex flex-wrap gap-2.5"><AfterControls fx={s.f ? curFx() : 'normal'} /></div>}
        </div>
        <div class="grid gap-3">
          <Panel class="grid gap-2">
            <span class="text-sm font-semibold opacity-80">So wurde gelegt</span>
            <Placements />
            {hitsterText && <p class="m-0 font-bold">{hitsterText}</p>}
          </Panel>
          <div class="flex flex-wrap items-center gap-3">
            <span class="flex items-center gap-1 font-display text-2xl"><ChipStack n={1} class="w-12" />+1</span>
            {S.earned
              ? <Button variant="white" disabled class="flex-1">Chip gutgeschrieben</Button>
              : <Button variant="ghost" class="flex-1" onClick={() => play('earn')}>Songname oder Interpret gewusst</Button>}
            <Button onClick={() => play('next')}>{isOver(S) ? 'Zur Siegerehrung' : `Weiter: ${next.name}`}</Button>
          </div>
          {thief && <p class="m-0 text-sm opacity-85">{thief.name} hat jetzt {thief.cards.length} von {S.target} Karten.</p>}
          {L.ok && <p class="m-0 text-sm opacity-85">{p.name} hat jetzt {p.cards.length} von {S.target} Karten{L.how === 'buy' ? ` (für ${chipTxt(S.cost)} geholt)` : ''}.</p>}
        </div>
      </section>
    </>
  );
}
