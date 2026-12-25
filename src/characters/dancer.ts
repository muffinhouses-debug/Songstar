/* Placeholder animation: every figure on screen is posed each frame; one shared state per mood (and `solo`).
   This writes to the SVG directly so that 60 fps do not go through rendering. */
import { bassLevel } from '../audio/local';
import { isPlaying, sourceOf } from '../audio/player';
import { S } from '../store';

/* [torso, l upper arm, l forearm, r upper arm, r forearm, l thigh, l shin, r thigh, r shin, height] */
type Pose = number[];
const IDLE: Pose = [0,-14,-8,14,8,-8,0,8,0,0];
const POSES: Pose[] = [[-6,-45,100,155,15,-18,8,12,0,3],[0,-155,-10,155,10,-14,4,14,-4,6],[6,-95,-45,95,45,-10,0,10,0,0],[-4,-30,-90,40,90,-6,0,70,-95,-4],[4,-40,-90,30,90,-70,95,6,0,-4],[0,-60,-110,60,110,-38,60,38,-60,16],[8,-150,-10,30,60,-16,6,16,0,2],[-8,-30,20,150,-20,-16,0,16,6,2]];
const WIN: Pose[] = [[0,-160,-15,160,15,-14,6,14,-6,-10],[0,-145,30,145,-30,-22,34,22,-34,10],[-6,-170,0,120,40,-10,0,40,-60,-12],[6,-120,-40,170,0,-40,60,10,0,-12]];
const CLAP: Pose[] = [[0,-48,-104,48,104,-8,0,8,0,0],[0,-70,-76,70,76,-8,0,8,0,3]];
const SAD: Pose[] = [[-5,-6,-4,6,4,-5,4,7,-4,9],[5,-4,-6,8,6,-7,4,5,-4,10]];
const POSE: Pose[] = [[-8,-35,95,150,10,-28,14,26,-12,4],[-5,-40,100,160,2,-30,16,28,-14,6]];

interface Dance {
  cur: Pose;
  tgt: Pose;
  b: number;
  last: number;
  pi: number;
}
const states: Record<string, Dance> = {};
const history: number[] = [];
const stateOf = (m: string) => (states[m] ||= { cur: IDLE.slice(), tgt: IDLE.slice(), b: 0, last: 0, pi: 0 });

function pose(st: Dance, list: Pose[], now: number) {
  st.last = now;
  let n: number;
  do n = Math.floor(Math.random() * list.length);
  while (n === st.pi && list.length > 1);
  st.pi = n;
  st.tgt = list[n].slice();
  st.b = 1;
}

function musicOn() {
  if (S.phase === 'select' || S.phase === 'order') return true;
  const s = S.mystery === null ? undefined : S.pool[S.mystery];
  if (!s) return false;
  if (sourceOf(s)) return isPlaying();
  return S.phase === 'play' || (S.phase === 'draw' && !S.flipped);
}

type Point = [number, number];

function geom(st: Dance) {
  const R = Math.PI / 180;
  const [T, lua, lfa, rua, rfa, lth, lsh, rth, rsh, dy] = st.cur;
  const up: Point = [Math.sin(T * R), -Math.cos(T * R)];
  const vv = (a: number): Point => [Math.sin(a * R), Math.cos(a * R)];
  const at = (p: Point, l: number, d: Point): Point => [p[0] + l * d[0], p[1] + l * d[1]];
  const H: Point = [100, 124 + dy + st.b * 7];
  const N = at(H, 50, up), Sh = at(H, 44, up), Hd = at(H, 72, up);
  const lE = at(Sh, 30, vv(lua - T)), lW = at(lE, 28, vv(lua + lfa - T));
  const rE = at(Sh, 30, vv(rua - T)), rW = at(rE, 28, vv(rua + rfa - T));
  const lK = at(H, 34, vv(lth)), lF = at(lK, 34, vv(lth + lsh));
  const rK = at(H, 34, vv(rth)), rF = at(rK, 34, vv(rth + rsh));
  const segs: [Point, Point][] = [[H, N], [H, N], [Sh, lE], [lE, lW], [Sh, rE], [rE, rW], [H, lK], [lK, lF], [H, rK], [rK, rF]];
  return { segs, head: `translate(${Hd[0].toFixed(1)} ${Hd[1].toFixed(1)}) rotate(${(T * 1.5).toFixed(1)})` };
}

/** Figures with the same key move alike; `solo` gives a figure its own moves on the same beat. */
const keyOf = (s: SVGElement) => (s.dataset.mode || 'dance') + ' ' + (s.dataset.solo ?? '');

/** Whether the bass hits right now; null if the music cannot be heard here, then the figures dance to a fixed beat. */
function bassHit(on: boolean): boolean | null {
  const s = on && S.mystery !== null ? S.pool[S.mystery] : undefined;
  const e = s?.f ? bassLevel() : null;
  if (e === null) return null;
  history.push(e);
  if (history.length > 45) history.shift();
  return e > (history.reduce((a, b) => a + b, 0) / history.length) * 1.18 && e > 50;
}

function frame(now: number) {
  const on = musicOn();
  document.querySelectorAll('.cfig[data-mode=dance]').forEach((x) => x.classList.toggle('on', on));
  const ds = document.querySelectorAll<SVGElement>('svg.dancer');
  if (!ds.length) return;
  const hit = bassHit(on);
  const keys = new Set<string>();
  ds.forEach((s) => keys.add(keyOf(s)));
  const g: Record<string, ReturnType<typeof geom>> = {};
  keys.forEach((key) => {
    const m = key.split(' ')[0];
    const st = stateOf(key);
    let live = false;
    if (m === 'turn' || (m === 'dance' && on)) {
      live = true;
      if (now - st.last > (hit === null ? 500 : hit ? 260 : 1100)) pose(st, POSES, now);
    } else if (m === 'win' || m === 'cheer') {
      live = true;
      if (now - st.last > 430) pose(st, WIN, now);
    } else if (m === 'clap') {
      live = true;
      if (now - st.last > 620) pose(st, CLAP, now);
    } else if (m === 'sad') {
      if (now - st.last > 1100) {
        pose(st, SAD, now);
        st.b = 0;
      }
    } else if (m === 'pose') {
      live = true;
      if (now - st.last > 700) {
        pose(st, POSE, now);
        st.b = 0.4;
      }
    } else {
      st.tgt = IDLE.slice();
      const breath = Math.sin(now / 600) * 3;
      st.tgt[1] -= breath;
      st.tgt[3] += breath;
    }
    for (let i = 0; i < st.cur.length; i++) st.cur[i] += (st.tgt[i] - st.cur[i]) * (live ? 0.32 : 0.1);
    st.b *= 0.86;
    g[key] = geom(st);
  });
  ds.forEach((svg) => {
    const G = g[keyOf(svg)];
    if (!G) return;
    const lines = svg.querySelectorAll('line');
    G.segs.forEach(([a, b], i) => {
      const l = lines[i];
      if (!l) return;
      l.setAttribute('x1', a[0].toFixed(1));
      l.setAttribute('y1', a[1].toFixed(1));
      l.setAttribute('x2', b[0].toFixed(1));
      l.setAttribute('y2', b[1].toFixed(1));
    });
    svg.querySelector('.hd')?.setAttribute('transform', G.head);
  });
}

export function startDancing(signal: AbortSignal) {
  const loop = (now: number) => {
    if (signal.aborted) return;
    requestAnimationFrame(loop);
    frame(now);
  };
  requestAnimationFrame(loop);
}
