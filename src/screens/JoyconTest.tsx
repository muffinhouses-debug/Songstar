/* /joycon: check pairing and buttons before playing. */
import { connect, padSignal, pads, rumble, supported } from '../input/joycon';
import { Button, Panel } from '../components/ui';

const NAMES = { south: 'Unten', east: 'Rechts', north: 'Oben', west: 'Links', start: 'Plus/Minus' } as const;

export function JoyconTest() {
  padSignal.useSubscribe();
  return (
    <div class="mx-auto max-w-[720px] px-4 py-6">
      <h1 class="mb-3 text-[clamp(30px,5vw,48px)]">Joy-Con-Test</h1>
      <p class="mb-4">Koppel die Joy-Cons per Bluetooth (kleine Taste an der Schiene gedrückt halten, bis die Lichter laufen), dann verbinde sie hier einzeln. Halte jeden quer, die Schiene nach oben.</p>
      {!supported() && <p class="mb-4 font-bold">Dieser Browser kann das nicht. Nimm Chrome oder Edge am Computer.</p>}
      <div class="mb-4 flex flex-wrap gap-2.5">
        <Button disabled={!supported()} onClick={() => connect().catch(() => {})}>Joy-Con verbinden</Button>
        <a class="self-center" href="/">Zum Spiel</a>
      </div>
      <div class="grid gap-3">
        {pads.map((p) => (
          <Panel key={p.id}>
            <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-xl">Joy-Con {p.seat + 1}: {p.side === 'left' ? 'linker' : 'rechter'} Joy-Con</h2>
              <Button variant="ghost" size="sm" onClick={() => rumble(p.seat, 2)}>Vibrieren</Button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              {Object.entries(NAMES).map(([k, label]) => (
                <span key={k} class={`rounded-full px-3 py-1.5 font-bold ${p.held.has(k as keyof typeof NAMES) ? 'bg-lime text-dark' : 'bg-white/15'}`}>{label}</span>
              ))}
              <span class="relative ml-2 size-20 rounded-full bg-white/15" role="img" aria-label={`Stick ${p.x.toFixed(1)} ${p.y.toFixed(1)}`}>
                <i class="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime" style={{ left: 50 + p.x * 35 + '%', top: 50 - p.y * 35 + '%' }} />
              </span>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
