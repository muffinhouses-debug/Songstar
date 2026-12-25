/* The dialog that shows who has which controller and lets them trade places, by shoulder button or by mouse. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { closeOrder, hasPlace, nextSeat, openOrder, orderOpen, orderSignal } from '../input/order';
import { padSignal, pads, swapPads } from '../input/pads';
import { seatCount } from '../input/seats';
import { PLAYER_COLORS } from '../lib/util';
import { S } from '../store';
import { FaceButton, MouseIcon, PadIcon } from './PadIcon';
import { Button } from './ui';

const DRAG_PX = 8;

/** Lives outside the screens, like the settings. */
export function ControllerOrder() {
  orderSignal.useSubscribe();
  padSignal.useSubscribe();
  const ref = useRef<HTMLDialogElement>(null);
  const open = orderOpen();
  const [picked, setPicked] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ seat: number; x: number; y: number; dx: number; dy: number } | null>(null);
  /* the browser still sends a click after dragging */
  const dragged = useRef(false);
  useLayoutEffect(() => {
    setPicked(null);
    setDrag(null);
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  useEffect(() => closeOrder, []);

  const next = nextSeat();
  const seats = Math.max(S.roster.length, seatCount());
  const swap = (a: number, b: number) => {
    swapPads(a, b);
    setPicked(null);
  };
  const pick = (seat: number) => {
    if (dragged.current) return void (dragged.current = false);
    if (picked === null) setPicked(seat);
    else if (picked === seat) setPicked(null);
    else swap(picked, seat);
  };

  return (
    <dialog
      ref={ref} aria-labelledby="order-title"
      class="m-auto max-h-[calc(100dvh-24px)] w-[min(900px,calc(100vw-24px))] overflow-y-auto rounded-[22px] border-0 bg-(--bg) p-0 text-white backdrop:bg-black/60"
      onClose={closeOrder}
      onClick={(e) => e.target === e.currentTarget && closeOrder()}
    >
      {open && (
        <div class="p-[clamp(16px,3vw,28px)]">
          <h2 id="order-title" class="mb-2 text-[28px]">Controller anordnen</h2>
          <p class="mt-0 mb-1 text-lg" aria-live="polite">
            {!pads.length ? 'Kein Controller verbunden. Verbindet einen und drückt eine Taste.'
              : next === null ? 'Fertig, alle Controller haben ihren Platz.'
              : <>Drückt der Reihe nach L oder R. Jetzt: <b>P{next + 1} {S.roster[next]?.name.trim()}</b></>}
          </p>
          <p class="mt-0 mb-4 text-sm opacity-85">Mit der Maus: einen Controller auf einen anderen Platz ziehen, oder beide nacheinander anklicken.</p>
          <div class="grid grid-cols-[repeat(auto-fit,minmax(125px,1fr))] gap-2.5">
            {Array.from({ length: seats }, (_, seat) => {
              const pad = pads.find((p) => p.seat === seat);
              const name = seat < S.roster.length ? S.roster[seat].name.trim() || 'Person ' + (seat + 1) : 'niemand';
              const what = pad?.name ?? 'Ohne Controller';
              const moving = drag?.seat === seat;
              return (
                <button
                  key={seat}
                  data-seat={seat}
                  class={`flex min-w-0 touch-none flex-col items-center gap-1 rounded-2xl border-3 p-3 text-white select-none ${pad ? 'cursor-grab' : ''} ${pad?.held.size ? 'bg-white/35' : 'bg-dark/45 hover:bg-dark/60'} ${picked === seat ? 'border-white' : next === seat ? 'border-dashed border-lime' : 'border-transparent'}`}
                  aria-pressed={picked === seat}
                  aria-label={`P${seat + 1} ${name}: ${what}`}
                  onClick={() => pick(seat)}
                  onPointerDown={(e) => {
                    dragged.current = false;
                    if (!pad || e.button) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDrag({ seat, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
                  }}
                  onPointerMove={(e) => {
                    if (!drag) return;
                    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
                    if (Math.hypot(dx, dy) > DRAG_PX) dragged.current = true;
                    if (dragged.current) setDrag({ ...drag, dx, dy });
                  }}
                  onPointerUp={(e) => {
                    setDrag(null);
                    if (!drag || !dragged.current) return;
                    const target = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest<HTMLElement>('[data-seat]')).find(Boolean);
                    if (target) swap(drag.seat, Number(target.dataset.seat));
                  }}
                  onPointerCancel={() => setDrag(null)}
                >
                  <span class="w-full truncate font-bold"><span class="font-display text-xl" style={{ color: PLAYER_COLORS[seat] }}>P{seat + 1}</span> {name}</span>
                  <span class={`w-full ${moving ? 'pointer-events-none relative z-10' : ''} ${pad ? '' : 'opacity-60'}`} style={moving ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}>
                    {pad ? <PadIcon pad={pad} cls="mx-auto block size-20" /> : <MouseIcon cls="mx-auto block size-20" />}
                    <span class="block text-sm leading-tight">{what}</span>
                  </span>
                  <span class="min-h-5 text-sm font-bold text-lime">{pad && hasPlace(pad.id) ? 'Platz gewählt' : next === seat ? 'L oder R drücken' : ''}</span>
                </button>
              );
            })}
          </div>
          <div class="mt-5 flex flex-wrap gap-2.5">
            <Button class="flex-1" onClick={closeOrder}>Fertig{pads.length > 0 && <FaceButton press="accept" label="fertig" mono cls="size-6!" />}</Button>
            {pads.some((p) => hasPlace(p.id)) && <Button variant="ghost" onClick={openOrder}>Von vorn</Button>}
          </div>
        </div>
      )}
    </dialog>
  );
}
