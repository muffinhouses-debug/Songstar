/* Brings a new version into the open page without reloading it. Vite names every build after its content, so the
   index page tells which version is live. The new script is loaded next to the running one; in a quiet moment the
   running version stops and the new one takes over its state (keep.ts). */
import { FORMAT, keep } from './keep';

interface Version {
  format: number;
  /** Everything the version sets up must end when the signal aborts, so that another one can take over. */
  start(signal: AbortSignal): void;
}

export interface Build {
  js: string;
  css: string[];
}

const CHECK_MS = 15_000;
const me = import.meta.url;

const live = keep('live', () => ({
  versions: {} as Record<string, Version>,
  failed: new Set<string>(),
  running: '',
  stop: () => {},
}));

function run(url: string) {
  const c = new AbortController();
  live.stop = () => c.abort();
  live.running = url;
  live.versions[url].start(c.signal);
}

/** Called once by every version when its script is loaded. Only the first one starts right away. */
export function launch(start: Version['start']) {
  live.versions[me] = { format: FORMAT, start };
  if (!live.running) run(me);
}

/** Script and stylesheets of a built index page, or null for any other page, such as the login. */
export function readBuild(html: string, base: string): Build | null {
  const urls = (tag: RegExp, attr: RegExp) =>
    (html.match(tag) || []).map((t) => t.match(attr)?.[1]).filter((u) => u?.startsWith('/assets/')).map((u) => new URL(u!, base).href);
  const [js] = urls(/<script\b[^>]*\btype="module"[^>]*>/g, /\bsrc="([^"]+)"/);
  return js ? { js, css: urls(/<link\b[^>]*\brel="stylesheet"[^>]*>/g, /\bhref="([^"]+)"/) } : null;
}

const sheets = () => [...document.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet][href^="/assets/"], link[data-build]')];

/** Loads the stylesheets without applying them yet. */
async function loadSheets(css: string[]) {
  const links = css.map((href) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.dataset.build = '';
    link.media = 'not all';
    link.href = href;
    return link;
  });
  try {
    await Promise.all(links.map((link) => new Promise((done, fail) => {
      link.onload = done;
      link.onerror = fail;
      document.head.append(link);
    })));
  } catch (e) {
    links.forEach((l) => l.remove());
    throw e;
  }
  return links;
}

async function loadScript(js: string) {
  if (live.versions[js]) return;
  /* while the server is being replaced, the old one may answer and not have the file yet */
  /* past the browser cache, which may have kept a "not found" from that moment; this also replaces it for the import */
  const res = await fetch(js, { cache: 'reload' });
  if (!res.ok || !res.headers.get('content-type')?.includes('javascript')) throw new Error('not there yet');
  await import(/* @vite-ignore */ js);
}

const log = (...info: unknown[]) => console.info('[update]', ...info);

/** Looks for new versions and switches to them once `calm` says that nobody would be interrupted. */
export function watchForUpdates(signal: AbortSignal, calm: () => boolean) {
  if (!import.meta.env.PROD) return;
  let busy = false;
  let backwards = 0;

  const quiet = async () => {
    while (!signal.aborted && !calm()) await new Promise((r) => setTimeout(r, 500));
  };

  async function check() {
    const res = await fetch('/', { cache: 'no-store' });
    const next = res.ok ? readBuild(await res.text(), location.origin) : null;
    if (!next || signal.aborted || live.failed.has(next.js)) return;
    const before = sheets();
    const sameCss = next.css.join() === before.map((l) => l.href).join();
    if (next.js === me && sameCss) {
      backwards = 0;
      return;
    }
    /* old and new server answer in turns during a deployment, so going back has to be meant */
    if (next.js !== me && live.versions[next.js] && ++backwards < 4) return;

    if (next.js !== me) {
      await loadScript(next.js);
      if (live.versions[next.js]?.format !== FORMAT) {
        live.failed.add(next.js);
        log('the new version needs a reload');
        return;
      }
    }
    const links = sameCss ? [] : await loadSheets(next.css);
    if (next.js !== me) await quiet();
    if (signal.aborted) return links.forEach((l) => l.remove());

    const apply = (on: HTMLLinkElement[], off: HTMLLinkElement[]) => {
      on.forEach((l) => (l.media = 'all'));
      off.forEach((l) => (l.media = 'not all'));
    };
    if (!sameCss) apply(links, before);
    if (next.js !== me) {
      live.stop();
      try {
        run(next.js);
      } catch (e) {
        console.error('[update] the new version does not start, going back', e);
        live.failed.add(next.js);
        live.stop();
        if (!sameCss) apply(before, links);
        links.forEach((l) => l.remove());
        run(me);
        return;
      }
    }
    if (!sameCss) before.forEach((l) => l.remove());
    log('now running', next.js);
  }

  const look = async () => {
    if (busy || document.hidden) return;
    busy = true;
    /* offline or in the middle of a deployment: the next check tries again */
    await check().catch(() => {});
    busy = false;
  };
  const timer = setInterval(look, CHECK_MS);
  signal.addEventListener('abort', () => clearInterval(timer));
  document.addEventListener('visibilitychange', look, { signal });
}
