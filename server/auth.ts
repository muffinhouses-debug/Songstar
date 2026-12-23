/* One shared password. A signed cookie keeps the browser logged in. */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const DAYS = 90;

const equal = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export function createAuth(password: string) {
  const sign = (until: number) => createHmac('sha256', 'songstar-session:' + password).update(String(until)).digest('hex');
  return {
    maxAge: DAYS * 24 * 3600,
    check: (given: string) => equal(given, password),
    issue() {
      const until = Date.now() + DAYS * 24 * 3600_000;
      return until + '.' + sign(until);
    },
    valid(cookie: string | undefined) {
      const [until, mac] = (cookie || '').split('.');
      return !!mac && Number(until) > Date.now() && equal(mac, sign(Number(until)));
    },
  };
}

export const loginPage = (wrong: boolean) => `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Songstar</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#2b35e6;color:#fff;font:16px/1.5 system-ui,sans-serif}
form{display:grid;gap:12px;width:min(320px,100vw - 32px)}h1{margin:0}
input,button{font:inherit;min-height:48px;border:0;border-radius:999px;padding:0 18px;color:#10121a;background:#fff}
button{background:#d7ff3c;font-weight:700;cursor:pointer}</style></head>
<body><form method="post" action="/login"><h1>Songstar</h1>
<label for="p">Passwort</label><input id="p" name="password" type="password" autocomplete="current-password" required autofocus>
${wrong ? '<p role="alert">Das Passwort stimmt nicht.</p>' : ''}<button>Los</button></form></body></html>`;
