import { connect, padSignal, pads, supported } from '../input/joycon';
import { Button } from './ui';

export const LEGEND: [string, string][] = [
  ['Stick', 'Lücke oder Charakter wählen'],
  ['Untere Taste', 'bestätigen, aufdecken, weiter'],
  ['Obere Taste, SL / SR', 'Hitster! rufen'],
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
          <Button variant="ghost" size="sm" onClick={() => connect().catch(() => {})}>Joy-Con verbinden</Button>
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
