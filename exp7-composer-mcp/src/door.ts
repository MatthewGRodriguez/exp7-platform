/* The door of the online composer: who gets in. One person, one passcode. Claude signs in the way remote MCP servers ask (OAuth 2.1:
 * discovery, registration, a code with PKCE, tokens that are renewed); the person sees one page and types the passcode there.
 * The door folder (made by --set-passcode, only its owner can read it) holds
 *   passcode.json   { format, salt, hash }, scrypt of the passcode: never the passcode
 *   sessions.json   { format, sessions }, one a sign-in, with the sha256 of its tokens: never a token
 * Bound driven: a passcode is 12 to 200 characters; 5 wrong ones from one address, or 50 from all, shut sign-in for 15 minutes; a sign-in
 * code works once, for 2 minutes; an access token 1 hour; a sign-in not used for 60 days is over; at most 5 sign-ins, the one longest
 * unused goes. A code goes only to Claude's own address (BACK).
 * Strict fail: what does not check is refused; a sessions file that does not read signs everyone out, and says so. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { atomicWrite } from './layouts.js';

export const BACK = ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'];
export const PASS_MIN = 12, PASS_MAX = 200, WRONG_ONE = 5, WRONG_ALL = 50, SHUT_MS = 15 * 60000, CODE_MS = 120000, ACCESS_S = 3600, IDLE_MS = 60 * 86400000, SESSIONS = 5, AGAIN_MS = 60000;
const PASS = 'exp7-composer-passcode/1', SIGNED = 'exp7-composer-sessions/1';

const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const same = (a: string, b: string) => { const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex'); return x.length === y.length && x.length > 0 && timingSafeEqual(x, y); };
const HEX = /^[0-9a-f]{64}$/;

/* access and refresh are the pair given last; old is the refresh token it took the place of, good until the new pair is used */
interface Session { access: string; until: number; refresh: string; old: string; fresh: boolean; made: number; used: number }
export interface Ask { client_id: string; redirect_uri: string; response_type: string; code_challenge: string; code_challenge_method: string; state: string; resource: string }
export interface Tokens { access_token: string; token_type: 'Bearer'; expires_in: number; refresh_token: string }

/* setPasscode(dir, pass) -> null, or why not. A new passcode ends every sign-in there was */
export function setPasscode(dir: string, pass: string): string | null {
  if (pass.length < PASS_MIN || pass.length > PASS_MAX) return 'a passcode is ' + PASS_MIN + ' to ' + PASS_MAX + ' characters';
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); fs.chmodSync(dir, 0o700);
  const salt = randomBytes(16).toString('hex');
  return atomicWrite(dir, 'passcode.json', JSON.stringify({ format: PASS, salt, hash: scryptSync(pass, salt, 32).toString('hex') }) + '\n', 0o600) || signOut(dir);
}
/* signOut(dir): every sign-in is over; a door that is open sees it at the next request */
export function signOut(dir: string): string | null { return atomicWrite(dir, 'sessions.json', JSON.stringify({ format: SIGNED, sessions: [] }) + '\n', 0o600); }

export class Door {
  private codes = new Map<string, { until: number; challenge: string; back: string }>();
  private wrong = new Map<string, number[]>();
  /* a renewal asked for twice at once is answered the same twice */
  private again = new Map<string, { until: number; tokens: Tokens }>();
  constructor(readonly dir: string, readonly resource: string, readonly log: (s: string) => void, readonly now: () => number = Date.now) {
    const st = fs.statSync(dir, { throwIfNoEntry: false });
    if (!st || !st.isDirectory()) throw new Error('there is no passcode yet: run it with --set-passcode first');
    if (st.mode & 0o077) throw new Error('the door folder ' + dir + ' can be read by others: chmod 700 it');
    this.pass();
  }
  private pass(): { salt: string; hash: string } {
    let x: { format?: unknown; salt?: unknown; hash?: unknown };
    try { x = JSON.parse(fs.readFileSync(path.join(this.dir, 'passcode.json'), 'utf8')); } catch { throw new Error('there is no passcode yet: run it with --set-passcode first'); }
    if (!x || x.format !== PASS || typeof x.salt !== 'string' || !/^[0-9a-f]{32}$/.test(x.salt) || typeof x.hash !== 'string' || !HEX.test(x.hash)) throw new Error('passcode.json does not read: set the passcode again');
    return { salt: x.salt, hash: x.hash };
  }
  private read(): Session[] {
    let x: { format?: unknown; sessions?: unknown };
    try { x = JSON.parse(fs.readFileSync(path.join(this.dir, 'sessions.json'), 'utf8')); } catch { this.log('sessions.json does not read, so nobody is signed in'); return []; }
    const ok = (s: Session) => s && typeof s === 'object' && [s.access, s.refresh].every(h => typeof h === 'string' && HEX.test(h)) && (s.old === '' || HEX.test(s.old)) && typeof s.fresh === 'boolean' && [s.until, s.made, s.used].every(Number.isFinite);
    if (!x || x.format !== SIGNED || !Array.isArray(x.sessions) || !x.sessions.every(ok)) { this.log('sessions.json does not read, so nobody is signed in'); return []; }
    return (x.sessions as Session[]).filter(s => this.now() - s.used < IDLE_MS);
  }
  private write(all: Session[]): boolean {
    const w = atomicWrite(this.dir, 'sessions.json', JSON.stringify({ format: SIGNED, sessions: all }) + '\n', 0o600);
    if (w) this.log('sessions.json was not written: ' + w); return !w;
  }

  /* askWhy(q) -> null for a sign-in Claude may ask for, or why not */
  askWhy(q: Ask): string | null {
    return !BACK.includes(q.redirect_uri) ? 'it would send the sign-in to an address that is not Claude\'s' : q.client_id !== 'claude' ? 'it does not name Claude' : q.response_type !== 'code' ? 'response_type is code' :
      q.code_challenge_method !== 'S256' || !/^[\w-]{43}$/.test(q.code_challenge) ? 'it has no S256 code_challenge' : q.resource && q.resource !== this.resource ? 'it is for another address' : null;
  }
  /* enter(q, pass, from) -> a code for Claude, or why not. A shut door does not look at the passcode */
  enter(q: Ask, pass: string, from: string): { code: string } | { why: string } {
    const t = this.now(), last = (a: number[]) => a.filter(x => t - x < SHUT_MS), one = last(this.wrong.get(from) || []);
    for (const [k, v] of this.wrong) if (!last(v).length) this.wrong.delete(k);
    if (one.length >= WRONG_ONE || [...this.wrong.values()].reduce((n, v) => n + last(v).length, 0) >= WRONG_ALL) { this.log('sign-in is shut for now (too many wrong passcodes)'); return { why: 'Too many wrong passcodes. Wait 15 minutes, then try again.' }; }
    const p = this.pass(), given = pass.length <= PASS_MAX ? scryptSync(pass, p.salt, 32).toString('hex') : '';
    if (!same(given, p.hash)) { this.wrong.set(from, [...one, t]); this.log('a wrong passcode from ' + from); return { why: 'That is not the passcode.' }; }
    this.wrong.delete(from);
    for (const [k, v] of this.codes) if (v.until < t) this.codes.delete(k);
    const code = token(); this.codes.set(hash(code), { until: t + CODE_MS, challenge: q.code_challenge, back: q.redirect_uri }); return { code };
  }
  private pair(): { tokens: Tokens; access: string; until: number; refresh: string } {
    const access = token(), refresh = token();
    return { tokens: { access_token: access, token_type: 'Bearer', expires_in: ACCESS_S, refresh_token: refresh }, access: hash(access), until: this.now() + ACCESS_S * 1000, refresh: hash(refresh) };
  }
  /* exchange(code, verifier, back) -> the first tokens of a new sign-in, or null */
  exchange(code: string, verifier: string, back: string): Tokens | null {
    const h = hash(code), c = this.codes.get(h); this.codes.delete(h);
    if (!c || c.until < this.now() || c.back !== back || createHash('sha256').update(verifier).digest('base64url') !== c.challenge) return null;
    const { tokens, ...p } = this.pair(), t = this.now(), all = this.read().sort((a, b) => b.used - a.used).slice(0, SESSIONS - 1);
    if (!this.write([{ ...p, old: '', fresh: true, made: t, used: t }, ...all])) return null;
    this.log('signed in'); return tokens;
  }
  /* renew(refresh) -> new tokens in place of these, or null. A refresh token used again after its new pair was is a stolen one or a
   * copy: that sign-in is over */
  renew(refresh: string): Tokens | null {
    const h = hash(refresh), t = this.now(), g = this.again.get(h), all = this.read();
    for (const [k, v] of this.again) if (v.until < t) this.again.delete(k);
    const s = all.find(x => x.refresh === h || (x.old !== '' && x.old === h)); if (!s) return null;
    if (g && g.until >= t) return g.tokens;
    if (s.refresh !== h && !s.fresh) { this.write(all.filter(x => x !== s)); this.log('an old token was used again, so that sign-in is over'); return null; }
    const { tokens, ...p } = this.pair(); Object.assign(s, p, { old: h, fresh: true, used: t });
    if (!this.write(all)) return null;
    this.again.set(h, { until: t + AGAIN_MS, tokens }); return tokens;
  }
  /* allows(access) -> whether this access token is good now */
  allows(access: string): boolean {
    const h = hash(access), t = this.now(), all = this.read(), s = all.find(x => x.access === h); if (!s || s.until < t) return false;
    if (s.fresh || t - s.used > 3600000) { s.fresh = false; s.used = t; this.write(all); } return true;
  }
}
