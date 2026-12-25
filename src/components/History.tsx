/* The saved games with their results, in the setup. */
import { ranking } from '../game/rules';
import { people } from '../lib/people';
import { rate } from '../lib/stats';
import { cardTxt } from '../lib/util';
import { history } from '../services/history';
import type { GameSummary } from '../types';
import { Details, Panel } from './ui';

const date = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function Row({ g }: { g: GameSummary }) {
  const facts = [
    date.format(g.start),
    g.count === 1 ? '1 Lied' : `${g.count} Lieder`,
    ...(g.mode === 'draw' ? ['Karten gezogen'] : g.end === null ? ['nicht zu Ende gespielt'] : []),
  ];
  return (
    <li class="rounded-[14px] bg-white/10 px-3.5 py-2.5">
      <span class="block text-[13px] opacity-85">{facts.join(' · ')}</span>
      {g.players.length > 0 && (
        <ol class="m-0 mt-1 flex list-none flex-wrap gap-x-4 gap-y-0.5 p-0">
          {ranking(g).map((p, i) => (
            <li key={i} class={p.rank === 1 && g.end !== null ? 'font-bold text-lime' : ''}>
              {p.rank}. {p.name} <span class="text-[13px] opacity-85">{cardTxt(p.cards.length)}</span>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}

function People({ games }: { games: GameSummary[] }) {
  const list = people(games);
  if (!list.length) return null;
  const cell = 'border-b border-white/10 px-2 py-2 text-left first:pl-3';
  return (
    <Details k="people" class="" summary={`Ergebnisse der Spieler (${list.length})`}>
      <div class="mt-2 mb-3 max-h-[420px] overflow-auto rounded-[14px] bg-white/10">
        <table class="w-full border-collapse text-sm tabular-nums">
          <thead><tr>{['Name', 'Spiele', 'Siege', 'Richtig', 'Titel gewusst', 'Stark in'].map((h) => <th key={h} class={`${cell} text-[13px]`}>{h}</th>)}</tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.name}>
                <th class={`${cell} text-[15px]`}>{p.name}</th>
                <td class={cell}>{p.games}</td>
                <td class={cell}>{p.wins}</td>
                <td class={cell}>{p.turns ? `${rate(p)} %` : '–'}</td>
                <td class={cell}>{p.named}</td>
                <td class={cell}>{p.bestDecade ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Details>
  );
}

export function History() {
  const games = history();
  if (!games.length) return null;
  return (
    <Panel class="mt-5">
      <People games={games} />
      <Details k="history" class="" summary={`Bisherige Spiele (${games.length})`}>
        <ul class="m-0 mt-2 grid max-h-[420px] list-none gap-2 overflow-auto p-0">
          {games.map((g) => <Row key={g.id} g={g} />)}
        </ul>
      </Details>
    </Panel>
  );
}
