import { playersOf } from '../input/commands';
import { connect, padSignal, pads, renumber, supported } from '../input/joycon';
import { seatCount } from '../input/seats';
import { S } from '../store';
import { Button } from './ui';

export const LEGEND: [string, string][] = [
  ['Stick', 'Lücke oder Charakter wählen'],
  ['Untere Taste', 'bestätigen, aufdecken, weiter'],
  ['Obere Taste', 'Hitster! rufen'],
  ['Linke Taste', 'Titel gewusst (+1 Chip), gehalten: Karte holen'],
  ['Rechte Taste', 'gehalten: Song überspringen'],
  ['Plus / Minus', 'Musik an und aus'],
];

export function Controllers() {
  padSignal.useSubscribe();
  return (
    <>
      <span class="mt-5 mb-2 block text-[17px] font-bold">Joy-Cons ({pads.length})</span>
      {!supported() ? (
        <p class="m-0 text-sm opacity-85">Joy-Cons gehen nur in Chrome oder Edge am Computer.</p>
      ) : (
        <>
          <div class="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => connect().catch(() => {})}>Joy-Con verbinden</Button>
            {pads.length > 0 && <Button variant="ghost" size="sm" onClick={renumber}>Neu zuordnen</Button>}
          </div>
          {seatCount() > 0 && (
            <ul class="mt-2 mb-0 list-none p-0 text-sm">
              {Array.from({ length: seatCount() }, (_, seat) => {
                const pad = pads.find((p) => p.seat === seat);
                const names = playersOf(seat, seatCount(), S.roster.length).map((i) => S.roster[i].name.trim() || 'Person ' + (i + 1));
                return (
                  <li key={seat} class={pad ? '' : 'font-bold text-orange'}>
                    <b>Joy-Con {seat + 1}</b> ({pad ? (pad.side === 'left' ? 'links' : 'rechts') : 'nicht verbunden'}): {names.join(', ') || 'niemand'}
                  </li>
                );
              })}
            </ul>
          )}
          <p class="mt-2 text-sm opacity-85">Erst per Bluetooth mit dem Computer koppeln, dann hier verbinden. Quer halten. <a href="/joycon">Testseite</a></p>
          {pads.length > 0 && (
            <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-3 text-sm">
              {LEGEND.map(([k, v]) => <><dt class="font-bold">{k}</dt><dd class="m-0 opacity-85">{v}</dd></>)}
            </dl>
          )}
        </>
      )}
    </>
  );
}
