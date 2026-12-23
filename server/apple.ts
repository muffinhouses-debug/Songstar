/* Signs the MusicKit developer token, so the private key never leaves the server. */
import { createPrivateKey, sign } from 'node:crypto';

export interface AppleConfig {
  teamId: string;
  keyId: string;
  privateKey: string;
}

/** Accepts the .p8 file as is, with "\n" escapes, or pasted into one line. */
export function normalizeKey(raw: string) {
  const body = raw.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  return `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g)?.join('\n')}\n-----END PRIVATE KEY-----\n`;
}

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

export function developerToken(c: AppleConfig, origin: string | undefined, hours = 12) {
  const iat = Math.floor(Date.now() / 1000);
  const data =
    b64({ alg: 'ES256', kid: c.keyId }) +
    '.' +
    b64({ iss: c.teamId, iat, exp: iat + hours * 3600, ...(origin ? { origin: [origin] } : {}) });
  const key = createPrivateKey(normalizeKey(c.privateKey));
  return data + '.' + sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
}
