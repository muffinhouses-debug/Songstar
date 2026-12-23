/* Reads title, artist and year from audio files (ID3, MP4, Vorbis comments). */
export interface Tags {
  t?: string;
  a?: string;
  y?: number | null;
}

const td = (b: Uint8Array, enc: string) => {
  try {
    return new TextDecoder(enc).decode(b);
  } catch {
    return '';
  }
};
export const yearOf = (v: unknown) => {
  const m = String(v || '').match(/(?:^|\D)((?:19|20)\d\d)(?!\d)/);
  return m ? +m[1] : null;
};
const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const u32le = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const ss = (b: Uint8Array, o: number) => ((b[o] & 127) << 21) | ((b[o + 1] & 127) << 14) | ((b[o + 2] & 127) << 7) | (b[o + 3] & 127);
const rd = async (f: Blob, o: number, n: number) => new Uint8Array(await f.slice(o, o + n).arrayBuffer());
const fourcc = (b: Uint8Array, p: number) => String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]);

const unsync = (b: Uint8Array) => {
  const o: number[] = [];
  for (let i = 0; i < b.length; i++) {
    o.push(b[i]);
    if (b[i] === 255 && b[i + 1] === 0) i++;
  }
  return new Uint8Array(o);
};

function id3parts(b: Uint8Array) {
  const e = b[0];
  const x = b.subarray(1);
  let s: string;
  if (e === 1) s = td(x, x[0] === 0xfe && x[1] === 0xff ? 'utf-16be' : 'utf-16le');
  else if (e === 2) s = td(x, 'utf-16be');
  else if (e === 3) s = td(x, 'utf-8');
  else s = td(x, 'latin1');
  return s.replace(/\uFEFF/g, '').split('\u0000').map((v) => v.trim());
}

async function readID3(f: Blob): Promise<Tags | null> {
  const h = await rd(f, 0, 10);
  if (h.length < 10 || h[0] !== 73 || h[1] !== 68 || h[2] !== 51) return null;
  const v = h[3];
  const fl = h[5];
  const size = ss(h, 6);
  let d = await rd(f, 10, Math.min(size, 16e6));
  if (fl & 128 && v < 4) d = unsync(d);
  let p = 0;
  if (fl & 64) p = v === 4 ? ss(d, 0) : 4 + u32(d, 0);
  const o: Record<string, string> = {};
  const il = v === 2 ? 3 : 4;
  const hl = v === 2 ? 6 : 10;
  while (p + hl <= d.length) {
    const id = String.fromCharCode(...d.subarray(p, p + il));
    if (!/^[A-Z0-9]+$/.test(id)) break;
    const sz = v === 2 ? (d[p + 3] << 16) | (d[p + 4] << 8) | d[p + 5] : v === 4 ? ss(d, p + 4) : u32(d, p + 4);
    if (sz <= 0 || p + hl + sz > d.length) break;
    let b = d.subarray(p + hl, p + hl + sz);
    if (v === 4) {
      const ff = d[p + 9];
      if (ff & 2) b = unsync(b);
      if (ff & 1) b = b.subarray(4);
    }
    if (id === 'TXXX') {
      const pr = id3parts(b);
      if (/ORIGINAL ?(YEAR|DATE)|ORIGYEAR/.test((pr[0] || '').toUpperCase())) o.ORIG = pr.slice(1).join('');
    } else if (id[0] === 'T' && !o[id]) o[id] = id3parts(b).filter(Boolean).join(', ');
    p += hl + sz;
  }
  return {
    t: o.TIT2 || o.TT2,
    a: o.TPE1 || o.TP1 || o.TPE2 || o.TP2,
    y: yearOf(o.TDOR || o.TORY || o.TOR || o.ORIG) || yearOf(o.TDRC || o.TYER || o.TYE || o.TDRL),
  };
}

async function readV1(f: Blob): Promise<Tags | null> {
  if (f.size < 128) return null;
  const b = await rd(f, f.size - 128, 128);
  if (b[0] !== 84 || b[1] !== 65 || b[2] !== 71) return null;
  const s = (a: number, n: number) => td(b.subarray(a, a + n), 'latin1').replace(/\u0000.*$/, '').trim();
  return { t: s(3, 30), a: s(33, 30), y: yearOf(s(93, 4)) };
}

async function readMP4(f: Blob): Promise<Tags | null> {
  let o = 0;
  let moov: Uint8Array | null = null;
  for (let i = 0; i < 64 && o + 8 <= f.size; i++) {
    const h = await rd(f, o, 16);
    let sz = u32(h, 0);
    let hs = 8;
    const ty = fourcc(h, 4);
    if (sz === 1) {
      sz = u32(h, 8) * 4294967296 + u32(h, 12);
      hs = 16;
    } else if (sz === 0) sz = f.size - o;
    if (sz < hs) break;
    if (ty === 'moov') {
      if (sz > 48e6) return null;
      moov = await rd(f, o, sz);
      break;
    }
    o += sz;
  }
  if (!moov) return null;
  const r: Record<string, string> = {};
  const walk = (b: Uint8Array, s: number, e: number) => {
    let p = s;
    while (p + 8 <= e) {
      const sz = u32(b, p);
      const ty = fourcc(b, p + 4);
      if (sz < 8 || p + sz > e) break;
      if (ty === 'moov' || ty === 'udta' || ty === 'ilst') walk(b, p + 8, p + sz);
      else if (ty === 'meta') walk(b, p + 12, p + sz);
      else if (['©nam', '©ART', 'aART', '©day'].includes(ty) && p + 24 <= e && fourcc(b, p + 12) === 'data') {
        const dz = u32(b, p + 8);
        r[ty] = td(b.subarray(p + 24, p + 8 + dz), 'utf-8').trim();
      }
      p += sz;
    }
  };
  walk(moov, 0, moov.length);
  return { t: r['©nam'], a: r['©ART'] || r.aART, y: yearOf(r['©day']) };
}

function vorbis(b: Uint8Array, p: number): Tags | null {
  const r: Record<string, string> = {};
  if (p + 8 > b.length) return null;
  p += 4 + u32le(b, p);
  if (p + 4 > b.length) return null;
  const n = u32le(b, p);
  p += 4;
  for (let i = 0; i < n && p + 4 <= b.length; i++) {
    const l = u32le(b, p);
    if (p + 4 + l > b.length) break;
    const s = td(b.subarray(p + 4, p + 4 + l), 'utf-8');
    p += 4 + l;
    const k = s.slice(0, s.indexOf('=')).toUpperCase();
    const v = s.slice(s.indexOf('=') + 1).trim();
    if (k && v) r[k] = r[k] ? r[k] + ', ' + v : v;
  }
  return {
    t: r.TITLE,
    a: r.ARTIST || r.ALBUMARTIST,
    y: yearOf(r.ORIGINALDATE || r.ORIGINALYEAR) || yearOf(r.DATE || r.YEAR),
  };
}

async function readFLAC(f: Blob): Promise<Tags | null> {
  const h = await rd(f, 0, 4);
  if (td(h, 'latin1') !== 'fLaC') return null;
  let o = 4;
  for (let i = 0; i < 64; i++) {
    const bh = await rd(f, o, 4);
    if (bh.length < 4) break;
    const last = bh[0] & 128;
    const ty = bh[0] & 127;
    const len = (bh[1] << 16) | (bh[2] << 8) | bh[3];
    if (ty === 4) return vorbis(await rd(f, o + 4, len), 0);
    o += 4 + len;
    if (last) break;
  }
  return null;
}

async function readOGG(f: Blob): Promise<Tags | null> {
  const b = await rd(f, 0, 512 * 1024);
  const find = (sig: string) => {
    outer: for (let i = 0; i + sig.length <= b.length; i++) {
      for (let j = 0; j < sig.length; j++) if (b[i + j] !== sig.charCodeAt(j)) continue outer;
      return i;
    }
    return -1;
  };
  let i = find('\u0003vorbis');
  if (i >= 0) return vorbis(b, i + 7);
  i = find('OpusTags');
  return i >= 0 ? vorbis(b, i + 8) : null;
}

export function fromName(n: string) {
  let s = n.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  let y: number | null = null;
  const m = s.match(/[([]((?:19|20)\d\d)[)\]]/);
  if (m) {
    y = +m[1];
    s = s.replace(m[0], '').trim();
  }
  s = s.replace(/^\d{1,3}\s*[-.)]\s*/, '').trim();
  const pr = s.split(/\s+[-–—]\s+/);
  return pr.length >= 2 ? { a: pr[0].trim(), t: pr.slice(1).join(' - ').trim(), y } : { t: s, a: '', y };
}

export async function readTags(f: File): Promise<{ t: string; a: string; y: number | null }> {
  let r: Tags | null = null;
  try {
    r = await readID3(f);
    if (!r || !r.t) {
      const e = f.name.toLowerCase().split('.').pop()!;
      const x =
        e === 'flac' ? await readFLAC(f)
        : /^(m4a|mp4|aac)$/.test(e) ? await readMP4(f)
        : /^(ogg|oga|opus)$/.test(e) ? await readOGG(f)
        : e === 'mp3' ? await readV1(f)
        : null;
      if (x && (x.t || x.y)) r = { t: r?.t || x.t, a: r?.a || x.a, y: r?.y || x.y };
    }
  } catch {
    /* unreadable tags: fall back to the file name */
  }
  const n = fromName(f.name);
  return { t: r?.t || n.t, a: r?.a || n.a || 'Unbekannt', y: r?.y || n.y || null };
}
