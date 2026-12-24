/* /controller: check pairing and buttons before playing. */
import { UnknownPads } from '../components/Controllers';
import { gripName, PadIcon } from '../components/PadIcon';
import { FEEL_LABEL, type Feel } from '../input/haptics';
import { connect, supported, turnGrip } from '../input/joycon';
import { padSignal, pads, vibrate, type Button as Pressed, type Side } from '../input/pads';
import { Button, Panel } from '../components/ui';

const names = (side?: Side, upright?: boolean): [Pressed, string][] => [
  ['south', 'Unten'], ['east', 'Rechts'], ['north', 'Oben'], ['west', 'Links'],
  ['start', side ? (side === 'left' ? 'Minus' : 'Plus') : 'Plus/Minus/Menü'],
  ...(side ? ([['sl', 'Schulter links (SL)'], ['sr', 'Schulter rechts (SR)']] as [Pressed, string][]) : []),
  ...(!side || upright ? ([['shoulder', side ? (side === 'left' ? 'L / ZL' : 'R / ZR') : 'Schultertasten']] as [Pressed, string][]) : []),
];

export function ControllerTest() {
  padSignal.useSubscribe();
  return (
    <div class="mx-auto max-w-[720px] px-4 py-6">
      <h1 class="mb-3 text-[clamp(30px,5vw,48px)]">Controller-Test</h1>
      <p class="mb-4">Xbox, PlayStation, Switch Pro und andere: per Kabel oder Bluetooth verbinden, dann eine Taste drücken.</p>
      <p class="mb-4">Joy-Cons: Koppel sie per Bluetooth (kleine Taste an der Schiene gedrückt halten, bis die Lichter laufen), dann verbinde sie hier einzeln. Halte jeden hochkant, oder stell ihn auf quer um (Schiene nach oben).</p>
      {!supported() && <p class="mb-4 font-bold">Joy-Cons gehen nur in Chrome oder Edge am Computer.</p>}
      <div class="mb-4 flex flex-wrap gap-2.5">
        <Button disabled={!supported()} onClick={() => connect().catch(() => {})}>Joy-Con verbinden</Button>
        <a class="self-center" href="/">Zum Spiel</a>
      </div>
      <UnknownPads />
      <div class="grid gap-3">
        {pads.map((p) => (
          <Panel key={p.id}>
            <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 class="flex items-center gap-2 text-xl"><PadIcon pad={p} cls="size-12 flex-none" />Controller {p.seat + 1}: {p.name}</h2>
              {p.driver.side && (
                <span class="mr-auto flex items-center gap-2 text-sm">
                  <i class="size-6 rounded-full border-2 border-white" style={{ background: p.color ?? 'transparent' }} />
                  {p.color ? `Farbe ${p.color}` : 'Farbe unbekannt'}
                  <Button variant="ghost" size="sm" onClick={() => turnGrip(p)}>Gehalten: {gripName(p)}</Button>
                </span>
              )}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              {names(p.driver.side, p.upright).map(([k, label]) => (
                <span key={k} class={`rounded-full px-3 py-1.5 font-bold ${p.held.has(k) ? 'bg-lime text-dark' : 'bg-white/15'}`}>{label}</span>
              ))}
              <span class="relative ml-2 size-20 rounded-full bg-white/15" role="img" aria-label={`Stick ${p.x.toFixed(1)} ${p.y.toFixed(1)}`}>
                <i class="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime" style={{ left: 50 + p.x * 35 + '%', top: 50 - p.y * 35 + '%' }} />
              </span>
            </div>
            <h3 class="mt-4 mb-2 text-base">Vibration ausprobieren</h3>
            <div class="flex flex-wrap gap-2">
              {(Object.entries(FEEL_LABEL) as [Feel, string][]).map(([feel, label]) => (
                <Button key={feel} variant="ghost" size="sm" onClick={() => vibrate(p, feel)}>{label}</Button>
              ))}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
