import { playersOf } from '../input/commands';
import { unknownPads } from '../input/gamepad';
import { connect, supported } from '../input/joycon';
import { padSignal, pads, renumber } from '../input/pads';
import { seatCount } from '../input/seats';
import { S } from '../store';
import { Button } from './ui';

export const LEGEND: [string, string][] = [
  ['Stick oder Steuerkreuz', 'Lücke oder Charakter wählen'],
  ['Untere Taste', 'bestätigen, aufdecken, weiter'],
  ['Obere Taste, Joy-Con auch SL / SR', 'Hitster! rufen'],
  ['Linke Taste', 'Titel gewusst (+1 Chip), gehalten: Karte holen'],
  ['Rechte Taste', 'gehalten: Song überspringen'],
  ['Plus / Minus, Menü', 'Musik an und aus'],
];

export function UnknownPads() {
  const names = unknownPads();
  return names.length ? <p class="mt-2 text-sm font-bold text-orange">Der Browser kennt die Tasten nicht: {names.join(', ')}. Versuch es in Chrome oder Edge oder stell den Controller auf den Xbox-Modus um.</p> : null;
}

export function Controllers() {
  padSignal.useSubscribe();
  return (
    <>
      <span class="mt-5 mb-2 block text-[17px] font-bold">Controller ({pads.length})</span>
      <p class="mt-0 mb-2 text-sm opacity-85">Xbox, PlayStation, Switch Pro und andere: per Kabel oder Bluetooth verbinden, dann eine Taste drücken.</p>
      <p class="mt-0 mb-2 text-sm opacity-85">
        {supported() ? 'Joy-Cons: per Bluetooth koppeln, dann hier verbinden. Quer halten.' : 'Joy-Cons gehen nur in Chrome oder Edge am Computer.'} <a href="/controller">Testseite</a>
      </p>
      <div class="flex flex-wrap gap-2">
        {supported() && <Button variant="ghost" size="sm" onClick={() => connect().catch(() => {})}>Joy-Con verbinden</Button>}
        {pads.length > 0 && <Button variant="ghost" size="sm" onClick={renumber}>Neu zuordnen</Button>}
      </div>
      <UnknownPads />
      {seatCount() > 0 && (
        <ul class="mt-2 mb-0 list-none p-0 text-sm">
          {Array.from({ length: seatCount() }, (_, seat) => {
            const pad = pads.find((p) => p.seat === seat);
            const names = playersOf(seat, seatCount(), S.roster.length).map((i) => S.roster[i].name.trim() || 'Person ' + (i + 1));
            return (
              <li key={seat} class={pad ? '' : 'font-bold text-orange'}>
                <b>Controller {seat + 1}</b> ({pad ? pad.name : 'nicht verbunden'}): {names.join(', ') || 'niemand'}
              </li>
            );
          })}
        </ul>
      )}
      {pads.length > 0 && (
        <dl class="mt-2 grid grid-cols-[auto_1fr] gap-x-3 text-sm">
          {LEGEND.map(([k, v]) => <><dt class="font-bold">{k}</dt><dd class="m-0 opacity-85">{v}</dd></>)}
        </dl>
      )}
    </>
  );
}
