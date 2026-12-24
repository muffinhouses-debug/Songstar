import { play } from '../game/actions';
import { PLAYER_COLORS } from '../lib/util';
import { S } from '../store';
import type { Player } from '../types';
import { Card } from './Card';

const GHOST = 'flex aspect-[3/4] w-[118px] flex-none flex-col items-center justify-center rounded-[14px] border-3 border-dashed p-2.5';

export function Timeline({ player, interactive, newId, cardSize }: {
  player: Player;
  interactive?: boolean;
  newId?: number;
  cardSize?: 'timeline' | 'rank';
}) {
  const ids = player.cards;
  const canPlace = S.placing !== null || !S.chal.length;

  /* a gap between two cards: the chosen one, one taken by HITSTER!, or a button */
  const slot = (i: number) => {
    if (S.slot === i)
      return (
        <div key={'s' + i} class={`${GHOST} border-lime text-lime`} id="sel">
          <div class="font-display text-[44px] leading-none">?</div>
        </div>
      );
    const c = S.chal.find((x) => x.slot === i);
    if (c)
      return (
        <div key={'s' + i} class={`${GHOST} border-(--pc) text-(--pc)`} style={{ '--pc': PLAYER_COLORS[c.pi] }}>
          <div class="font-display text-[30px] leading-none">P{c.pi + 1}</div>
        </div>
      );
    return canPlace ? (
      <button key={'s' + i} id={S.cursor === i ? 'sel' : undefined} class={`flex w-10 flex-none items-center justify-center rounded-xl border-2 border-dashed bg-transparent text-2xl font-bold text-white hover:bg-white/12 ${S.cursor === i ? 'border-lime bg-lime/25' : 'border-white/50'}`} aria-label="Hier einordnen" onClick={() => play('slot', i)}>+</button>
    ) : (
      <span key={'s' + i} class="w-10 flex-none rounded-xl border-2 border-dotted border-white/50 opacity-35" aria-hidden="true" />
    );
  };

  return (
    <div class="flex snap-x snap-proximity scroll-p-5 items-stretch gap-1.5 overflow-x-auto [scrollbar-width:none] *:snap-center">
      {ids.flatMap((id, i) => [
        interactive ? slot(i) : null,
        <Card key={id} id={id} size={cardSize} isNew={id === newId} />,
      ])}
      {interactive && slot(ids.length)}
    </div>
  );
}
