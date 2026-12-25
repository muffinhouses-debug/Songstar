import { unknownPads } from '../input/gamepad';
import { connect, supported } from '../input/joycon';
import { openOrder } from '../input/order';
import { padSignal, pads, renumber } from '../input/pads';
import { seatCount, seatTaken } from '../input/seats';
import { S } from '../store';
import { Button } from './ui';

export const LEGEND: [string, string][] = [
  ['Controller 1', 'startet Spiel und nächste Runde, steuert Musik, Menü und Siegerehrung'],
  ['Stick oder Steuerkreuz', 'Lücke, Charakter oder Knopf wählen; hoch und runter: Name'],
  ['Rechte Taste', 'bestätigen, einloggen, weiter, bei der Charakterwahl: mitspielen'],
  ['Schultertasten oder obere Taste', 'Hitster! rufen'],
  ['Schultertasten', 'bei der Charakterwahl: zeigen, wer du bist'],
  ['Linke Taste', 'Titel gewusst (+1 Chip), gehalten: Karte holen, bei der Charakterwahl: Zufall'],
  ['Untere Taste', 'gehalten: Song überspringen, bei der Charakterwahl: „Bereit“ zurücknehmen'],
  ['Plus / Minus, Menü', 'Musik an und aus, bei der Charakterwahl: Joy-Con quer oder hochkant; gehalten: Menü'],
];

export function UnknownPads() {
  const names = unknownPads();
  return names.length ? <p class="mt-2 text-sm font-bold text-orange">Der Browser kennt die Tasten nicht: {names.join(', ')}. Versuch es in Chrome oder Edge oder stell den Controller auf den Xbox-Modus um.</p> : null;
}

const nameOf = (i: number) => S.roster[i].name.trim() || 'Person ' + (i + 1);

export function Controllers() {
  padSignal.useSubscribe();
  const without = S.roster.map((_, i) => i).filter((i) => !seatTaken(i));
  return (
    <>
      <span class="mt-5 mb-2 block text-[17px] font-bold">Controller ({pads.length})</span>
      <p class="mt-0 mb-2 text-sm opacity-85">Xbox, PlayStation, Switch Pro und andere: per Kabel oder Bluetooth verbinden, dann eine Taste drücken.</p>
      <p class="mt-0 mb-2 text-sm opacity-85">
        {supported() ? 'Joy-Cons: per Bluetooth koppeln, dann hier verbinden. Hochkant halten; auf quer stellt ihr bei der Charakterwahl um.' : 'Joy-Cons gehen nur in Chrome oder Edge am Computer.'} <a href="/controller">Testseite</a>
      </p>
      <div class="flex flex-wrap gap-2">
        {supported() && <Button variant="ghost" size="sm" onClick={() => connect().catch(() => {})}>Joy-Con verbinden</Button>}
        {pads.length > 0 && <Button variant="ghost" size="sm" onClick={openOrder}>Controller anordnen</Button>}
        {pads.length > 0 && <Button variant="ghost" size="sm" onClick={renumber}>Neu zuordnen</Button>}
      </div>
      <UnknownPads />
      {seatCount() > 0 && (
        <ul class="mt-2 mb-0 list-none p-0 text-sm">
          {Array.from({ length: seatCount() }, (_, seat) => seat).filter(seatTaken).map((seat) => {
            const pad = pads.find((p) => p.seat === seat);
            return (
              <li key={seat} class={pad ? '' : 'font-bold text-orange'}>
                <b>Controller {seat + 1}</b> ({pad ? pad.name : 'nicht verbunden'}): {seat < S.roster.length ? nameOf(seat) : 'niemand'}
              </li>
            );
          })}
          {without.length > 0 && <li><b>Ohne Controller</b> (Maus oder Touch): {without.map(nameOf).join(', ')}</li>}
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
