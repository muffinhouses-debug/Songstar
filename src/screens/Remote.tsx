/* The phone page, /r/CODE from the QR code on the big screen: choose who you are, then see your chips and cards,
   call HITSTER!, place your card on your turn. Built for a phone held upright. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Avatar } from '../characters/Figure';
import { ChipStack } from '../components/Chips';
import { joinRoom, phone, phoneSignal, send, takeSeat } from '../remote/phone';
import type { PhoneCard, PhoneView } from '../remote/protocol';

type Player = PhoneView['players'][number];

const BIG = 'grid min-h-16 w-full place-items-center rounded-2xl border-0 font-display text-2xl shadow-[0_5px_0_rgba(0,0,0,.3)] active:translate-y-0.5 active:shadow-none disabled:opacity-45';

function Center({ title, children }: { title: string; children?: ComponentChildren }) {
  return (
    <div class="grid min-h-dvh place-content-center gap-3 p-6 text-center">
      <h1 class="text-3xl">{title}</h1>
      {children && <p class="m-0 text-lg opacity-90">{children}</p>}
    </div>
  );
}

const name = (v: PhoneView, i: number | null) => (i === null ? '' : v.players[i]?.name ?? 'P' + (i + 1));

function ChooseSeat({ v }: { v: PhoneView }) {
  const online = new Set(phone.claims.filter((c) => c.online).map((c) => c.seat));
  return (
    <div class="mx-auto grid max-w-md gap-3 p-5">
      <h1 class="text-3xl">Wer bist du?</h1>
      <p class="m-0 opacity-90">Tipp auf deinen Namen. Dein Handy ist dann deine Fernbedienung.</p>
      {v.players.map((p, i) => (
        <button key={i} class="flex min-h-16 items-center gap-3 rounded-2xl border-0 bg-white px-3 text-left text-dark" style={{ '--pc': p.color }} onClick={() => void takeSeat(i)}>
          <Avatar id={p.char} cls="sm" />
          <span class="grid flex-1 leading-tight">
            <b class="text-lg">{p.name}</b>
            <small class="opacity-70">P{i + 1}{online.has(i) && ' · hat schon ein Handy, tippen übernimmt'}</small>
          </span>
          <span class="size-4 flex-none rounded-full" style={{ background: p.color }} aria-hidden="true" />
        </button>
      ))}
      {!v.players.length && <p class="opacity-90">Am großen Bildschirm werden gerade die Spieler eingestellt …</p>}
    </div>
  );
}

/** Counts down the time to call HITSTER!, on this phone's clock. */
function useLeft(v: PhoneView) {
  const end = v.callLeft ? phone.at + v.callLeft : 0;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!end) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [end]);
  return end ? Math.max(0, Math.ceil((end - now) / 1000)) : 0;
}

/** A timeline from top (oldest) to bottom, with tappable gaps where a card can go. */
function Line({ v, cards, pick, mine }: { v: PhoneView; cards: PhoneCard[]; pick?: (i: number) => void; mine?: number | null }) {
  const taken = (i: number) => v.chal.find((c) => c.slot === i);
  const gap = (i: number) => {
    const chosen = v.slot === i;
    const call = taken(i);
    const free = !!pick && !chosen && !call;
    const label = chosen ? (v.cur === phone.seat ? 'Hier soll er hin' : `${name(v, v.cur)}: hier`) : call ? `HITSTER! ${name(v, call.pi)}` : free ? (i === 0 ? 'Davor einordnen' : i === cards.length ? 'Danach einordnen' : 'Hier dazwischen') : '';
    if (!label && !pick) return <div key={'g' + i} class="h-2" />;
    return (
      <button
        key={'g' + i}
        class={`min-h-11 w-full rounded-xl border-2 px-3 text-sm font-bold ${chosen ? 'border-lime bg-lime text-dark' : call ? 'border-transparent text-white' : 'border-dashed border-white/50 bg-white/5 text-white'} disabled:opacity-100`}
        style={call ? { background: v.players[call.pi]?.color } : undefined}
        disabled={!free && !(chosen && mine === v.cur && !!pick)}
        aria-pressed={chosen}
        onClick={() => pick?.(i)}
      >
        {label || '·'}
      </button>
    );
  };
  return (
    <ol class="m-0 grid list-none gap-1.5 p-0" aria-label="Zeitleiste">
      {gap(0)}
      {cards.map((c, i) => (
        <li key={i} class="contents">
          <div class="flex items-center gap-3 rounded-xl bg-white/14 px-3 py-2">
            <b class="font-display text-xl">{c.y}</b>
            <span class="grid min-w-0 leading-tight">
              <span class="truncate font-bold">{c.t}</span>
              <small class="truncate opacity-75">{c.a}</small>
            </span>
          </div>
          {gap(i + 1)}
        </li>
      ))}
    </ol>
  );
}

function Header({ v, me }: { v: PhoneView; me: Player }) {
  return (
    <header class="flex items-center gap-3 rounded-2xl bg-white/12 p-2.5" style={{ '--pc': me.color }}>
      <Avatar id={me.char} cls="sm" />
      <div class="grid min-w-0 flex-1 leading-tight">
        <b class="truncate text-lg">{me.name}</b>
        <button class="w-fit border-0 bg-transparent p-0 text-left text-xs text-white/75 underline" onClick={() => void takeSeat(null)}>Nicht du?</button>
      </div>
      {v.mode === 'timeline' && (
        <>
          <span class="flex items-center gap-1 font-display text-xl" aria-label={`${me.chips} Chips`}><ChipStack n={Math.max(1, me.chips)} class="size-7" />{me.chips}</span>
          <span class="rounded-full bg-white px-2.5 py-0.5 font-bold text-dark" aria-label={`${me.cards.length} von ${v.target} Karten`}>{me.cards.length}/{v.target}</span>
        </>
      )}
    </header>
  );
}

function Play({ v, seat }: { v: PhoneView; seat: number }) {
  const left = useLeft(v);
  const [sure, setSure] = useState(false);
  const active = v.cur === seat;
  const cur = v.players[v.cur];
  const me = v.players[seat];
  if (v.stuck) return <Note>Der Song lässt sich nicht abspielen. Am großen Bildschirm geht es mit dem nächsten weiter.</Note>;

  if (v.placing === seat) {
    return (
      <>
        <h2 class="text-2xl">HITSTER! Wo gehört der Song hin?</h2>
        <p class="m-0 opacity-90">Tipp eine freie Lücke in der Zeitleiste von {cur.name}.</p>
        <Line v={v} cards={cur.cards} pick={(i) => void send({ t: 'gap', i })} />
      </>
    );
  }

  if (active) {
    if (v.locked) {
      return (
        <>
          <h2 class="text-2xl">Eingeloggt!</h2>
          <p class="m-0 opacity-90">{v.placing !== null ? `${name(v, v.placing)} hat HITSTER! gerufen und sucht eine Lücke …` : left ? `Die anderen können noch ${left} s HITSTER! rufen.` : 'Gleich wird aufgedeckt.'}</p>
          <Line v={v} cards={me.cards} />
        </>
      );
    }
    return (
      <>
        <h2 class="text-2xl">Du bist dran!</h2>
        <p class="m-0 opacity-90">Hör zu und tipp, wo der Song in deine Zeitleiste gehört.</p>
        <Line v={v} cards={me.cards} pick={(i) => void send({ t: 'gap', i })} mine={seat} />
        <button class={`${BIG} sticky bottom-3 bg-lime text-dark`} disabled={v.slot === null} onClick={() => void send({ t: 'lock' })}>Einloggen</button>
        {me.chips > 0 && (
          sure
            ? <button class="min-h-11 rounded-full border-0 bg-orange font-bold text-dark" onClick={() => { setSure(false); void send({ t: 'skip' }); }}>Ja, 1 Chip für einen neuen Song</button>
            : <button class="min-h-11 rounded-full border-0 bg-transparent font-bold text-white underline" onClick={() => setSure(true)}>Song überspringen (1 Chip)</button>
        )}
      </>
    );
  }

  const can = v.can.includes(seat);
  return (
    <>
      <h2 class="text-2xl">{cur.name} ist dran</h2>
      {!v.locked ? (
        <p class="m-0 opacity-90">{cur.name} sucht noch die Lücke. Sobald eingeloggt ist, kannst du HITSTER! rufen.</p>
      ) : v.placing !== null ? (
        <p class="m-0 opacity-90">{name(v, v.placing)} hat HITSTER! gerufen und sucht eine Lücke …</p>
      ) : can ? (
        <button class={`${BIG} hitster-call min-h-28 bg-pink text-4xl text-white`} onClick={() => void send({ t: 'hitster' })}>
          HITSTER!
          <small class="font-sans text-base font-bold">1 Chip · noch {left} s</small>
        </button>
      ) : (
        <p class="m-0 opacity-90">{v.chal.some((c) => c.pi === seat) ? 'Dein HITSTER! zählt, gleich wird aufgedeckt.' : me.chips < 1 ? 'Du hast keine Chips mehr für HITSTER!.' : 'Gleich wird aufgedeckt.'}</p>
      )}
      <Line v={v} cards={cur.cards} />
    </>
  );
}

const Note = ({ children }: { children: ComponentChildren }) => <p class="m-0 rounded-2xl bg-white/12 p-4 text-lg">{children}</p>;

function Reveal({ v, seat }: { v: PhoneView; seat: number }) {
  const l = v.last!;
  const active = v.cur === seat;
  const who = l.ok ? `${name(v, v.cur)} lag richtig!` : l.thief !== null ? `${name(v, l.thief)} schnappt sich die Karte!` : 'Daneben, die Karte ist weg.';
  const good = l.ok ? v.cur === seat : l.thief === seat;
  return (
    <>
      <div class={`grid gap-1 rounded-2xl p-4 text-center ${good ? 'bg-lime text-dark' : 'bg-white text-dark'}`}>
        <b class="font-display text-6xl">{l.y}</b>
        <b class="text-xl">{l.t}</b>
        <span>{l.a}</span>
      </div>
      <h2 class="text-2xl">{who}</h2>
      {active && (
        <>
          {!l.earned && <button class={`${BIG} bg-white text-xl text-dark`} onClick={() => void send({ t: 'earn' })}>Songname oder Interpret gewusst · +1 Chip</button>}
          <button class={`${BIG} bg-lime text-dark`} onClick={() => void send({ t: 'next' })}>Weiter</button>
        </>
      )}
    </>
  );
}

function End({ v, seat }: { v: PhoneView; seat: number }) {
  const ranked = v.players.map((p, i) => ({ ...p, i })).sort((a, b) => b.cards.length - a.cards.length || b.chips - a.chips);
  return (
    <>
      <h2 class="text-3xl">{ranked[0]?.i === seat ? 'Du hast gewonnen! 🏆' : `${ranked[0]?.name} gewinnt!`}</h2>
      <ol class="m-0 grid gap-2 p-0">
        {ranked.map((p, r) => (
          <li key={p.i} class={`flex items-center gap-3 rounded-2xl px-3 py-2 ${p.i === seat ? 'bg-lime text-dark' : 'bg-white/12'}`} style={{ '--pc': p.color }}>
            <b class="w-6 font-display text-xl">{r + 1}</b>
            <Avatar id={p.char} cls="sm" />
            <span class="flex-1 font-bold">{p.name}</span>
            <span>{p.cards.length} Karten</span>
          </li>
        ))}
      </ol>
    </>
  );
}

function Others({ v, seat }: { v: PhoneView; seat: number }) {
  return (
    <ul class="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Spielstand">
      {v.players.map((p, i) => i !== seat && (
        <li key={i} class={`flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-1 text-sm ${i === v.cur ? 'bg-white text-dark' : 'bg-white/12'}`} style={{ '--pc': p.color }}>
          <Avatar id={p.char} cls="sm" />
          <b>{p.name}</b> {p.cards.length}/{v.target} · {p.chips} Chips
        </li>
      ))}
    </ul>
  );
}

function Game({ v, seat }: { v: PhoneView; seat: number }) {
  const me = v.players[seat];
  /* a little buzz when it is your turn or you may call HITSTER! */
  const was = useRef('');
  const cue = v.phase === 'play' ? (v.cur === seat && !v.locked ? 'turn' : v.can.includes(seat) ? 'call' : v.placing === seat ? 'place' : '') : '';
  useEffect(() => {
    if (cue && cue !== was.current) navigator.vibrate?.([60, 40, 60]);
    was.current = cue;
  }, [cue]);

  let body: ComponentChildren;
  if (v.mode === 'draw') body = <Note>Dieses Spiel läuft ohne Zeitleiste, ihr spielt am großen Bildschirm.</Note>;
  else if (v.phase === 'play') body = <Play v={v} seat={seat} />;
  else if (v.phase === 'reveal' && v.last) body = <Reveal v={v} seat={seat} />;
  else if (v.phase === 'end') body = <End v={v} seat={seat} />;
  else if (v.phase === 'order') body = <Note>Am großen Bildschirm wird ausgelost, wer anfängt …</Note>;
  else if (v.phase === 'select') body = <Note>Wählt am großen Bildschirm eure Figuren. Dann geht's los!</Note>;
  else body = <Note>Gleich geht's los. Am großen Bildschirm wird das Spiel eingestellt.</Note>;

  return (
    <div class="mx-auto grid max-w-md content-start gap-3 p-3 pb-6">
      <Header v={v} me={me} />
      {body}
      {v.cur >= 0 && v.phase !== 'end' && <Others v={v} seat={seat} />}
    </div>
  );
}

export function Remote({ code }: { code: string }) {
  phoneSignal.useSubscribe();
  useEffect(() => {
    document.title = 'Songstar · ' + code;
    void joinRoom(code);
  }, [code]);
  const [shownRefused, setShownRefused] = useState(0);
  useEffect(() => {
    if (!phone.refused) return;
    setShownRefused(phone.refused);
    const t = setTimeout(() => setShownRefused(0), 2500);
    return () => clearTimeout(t);
  }, [phone.refused]);

  const v = phone.view;
  let page: ComponentChildren;
  if (phone.status === 'gone') page = <Center title="Raum nicht gefunden">Das Spiel ist vorbei oder der Code stimmt nicht. Scann den QR-Code am großen Bildschirm nochmal.</Center>;
  else if (phone.status === 'closed') page = <Center title="Spiel beendet">Am großen Bildschirm wurde das Mitspielen per Handy beendet.</Center>;
  else if (!v) page = <Center title="Verbinde …">Raum {code}</Center>;
  else if (phone.seat === null || !v.players[phone.seat]) page = <ChooseSeat v={v} />;
  else page = <Game v={v} seat={phone.seat} />;

  return (
    <main class="remote min-h-dvh bg-(--bg) text-white">
      {phone.status === 'connecting' && v && <p class="m-0 bg-orange px-3 py-1.5 text-center text-sm font-bold text-dark" role="status">Verbindung weg, verbinde neu …</p>}
      {page}
      {shownRefused > 0 && <p class="fixed inset-x-3 bottom-3 m-0 rounded-xl bg-dark px-4 py-3 text-center font-bold" role="alert">Das ging gerade nicht. Ist der große Bildschirm noch an?</p>}
    </main>
  );
}
