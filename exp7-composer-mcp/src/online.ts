/* The composer online: the same tools and screen as over stdio, over Streamable HTTP on this computer (127.0.0.1), behind the door
 * (door.ts). A tunnel brings the public address to it; nothing listens on the network. What answers without a sign-in: how to sign in
 * (the /.well-known pages, /register, /authorize, /token), and nothing else. The address and each path are exact: another host name or
 * path is not there. Claude's own requests come from Anthropic's published addresses, so through the tunnel only those reach /mcp,
 * /register and /token; the sign-in is the lock, this is one more. */
import http from 'node:http';
import { createMcpHandler, type McpServer } from '@modelcontextprotocol/server';
import { Door, BACK, type Ask } from './door.js';

/* https://platform.claude.com/docs/en/api/ip-addresses, read 2026-12-29 */
export const ANTHROPIC = ['160.79.104.0/21', '153.61.208.0/20'];
const MAX_BODY = 4 * 1048576, MAX_FORM = 16384;
const ip4 = (s: string) => { const p = s.split('.').map(Number); return p.length === 4 && p.every(n => Number.isInteger(n) && n >= 0 && n < 256) ? p.reduce((a, n) => a * 256 + n, 0) : -1; };
export function fromClaude(ip: string): boolean { const a = ip4(ip); return a >= 0 && ANTHROPIC.some(r => { const [b, n] = r.split('/'), size = 2 ** (32 - Number(n)); return Math.floor(a / size) === Math.floor(ip4(b) / size); }); }
const esc = (s: string) => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const FIELDS = ['client_id', 'redirect_uri', 'response_type', 'code_challenge', 'code_challenge_method', 'state', 'resource'] as const;

function page(body: string): string {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Exp7 composer</title><style>:root{color-scheme:light dark}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:light-dark(#eceef1,#15161a);color:light-dark(#1c1d1f,#eceef1);font:16px/24px system-ui,sans-serif}main{width:100%;max-width:380px}h1{margin:0 0 8px;font-size:22px;line-height:28px}p{margin:0 0 20px}label{display:block;margin-bottom:6px;font-weight:600}input,button{width:100%;height:48px;border-radius:8px;font:inherit}input{padding:0 12px;border:1px solid light-dark(#80858e,#8a8f98);background:light-dark(#fff,#1f2023);color:inherit}button{margin-top:12px;border:0;background:light-dark(#1f5fbf,#7fb0f5);color:light-dark(#fff,#10203a);font-weight:600;cursor:pointer}.bad{color:light-dark(#a3261b,#ff9a8f)}:focus-visible{outline:2px solid light-dark(#1f5fbf,#7fb0f5);outline-offset:2px}</style></head><body><main><h1>Exp7 composer</h1>' + body + '</main></body></html>';
}
function form(q: Ask, why: string): string {
  return page((why ? '<p class="bad" role="alert">' + esc(why) + '</p>' : '') + '<p>Claude asks to use the composer on your Mac: to read, change and build your layouts. Go on only if you added it in Claude yourself, just now; whoever sent you a link here would get in with your passcode. The sign-in goes back to ' + esc(new URL(q.redirect_uri).hostname) + '.</p><form method="post" action="/authorize">' +
    FIELDS.map(k => '<input type="hidden" name="' + k + '" value="' + esc(q[k]) + '">').join('') + '<label for="p">Passcode</label><input id="p" name="passcode" type="password" autocomplete="current-password" autofocus required><button>Let Claude in</button></form>');
}

export function serveOnline(make: () => McpServer, door: Door, address: URL, port: number, log: (s: string) => void): http.Server {
  const origin = address.origin, mcp = createMcpHandler(make, { onerror: e => log(e.message), maxRequestBodySize: MAX_BODY });
  const about = origin + '/.well-known/oauth-protected-resource' + address.pathname;
  const resource = { resource: address.href, authorization_servers: [origin], bearer_methods_supported: ['header'], resource_name: 'Exp7 composer' };
  const issuer = { issuer: origin, authorization_endpoint: origin + '/authorize', token_endpoint: origin + '/token', registration_endpoint: origin + '/register', response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'] };

  const answer = async (q: http.IncomingMessage, r: http.ServerResponse) => {
    const send = (code: number, type: string, body: string, more: Record<string, string> = {}) => { r.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', ...more }); r.end(body); };
    const json = (code: number, x: unknown, more?: Record<string, string>) => send(code, 'application/json', JSON.stringify(x), more);
    const html = (code: number, x: string) => send(code, 'text/html; charset=utf-8', x, { 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' " + BACK.map(b => new URL(b).origin).join(' ') + "; frame-ancestors 'none'; base-uri 'none'" });
    const body = async (max: number) => { let n = 0; const c: Buffer[] = []; for await (const d of q) { n += (d as Buffer).length; if (n > max) return null; c.push(d as Buffer); } return Buffer.concat(c); };
    const u = new URL(q.url || '/', origin), at = u.pathname, via = q.headers['cf-connecting-ip'], from = typeof via === 'string' ? via : 'this computer';
    if (q.headers.host !== address.host) return send(421, 'text/plain', 'Not here.');
    if ([address.pathname, '/register', '/token'].includes(at) && typeof via === 'string' && !fromClaude(via)) { log('refused ' + at + ' from ' + via + ', which is not Anthropic\'s'); return send(403, 'text/plain', 'Only Claude can use this.'); }

    if (at === address.pathname) {
      const b = /^Bearer ([\w-]{20,200})$/.exec(q.headers.authorization || '');
      if (!b || !door.allows(b[1])) return json(401, { error: b ? 'invalid_token' : 'unauthorized' }, { 'www-authenticate': 'Bearer ' + (b ? 'error="invalid_token", ' : '') + 'resource_metadata="' + about + '"' });
      const c = q.method === 'POST' ? await body(MAX_BODY) : Buffer.alloc(0); if (!c) return json(413, { error: 'too big' });
      const h = Object.entries(q.headers).filter(([k]) => ['content-type', 'accept', 'user-agent'].includes(k) || k.startsWith('mcp-')).map(([k, v]) => [k, String(v)] as [string, string]);
      const gone = new AbortController(); r.on('close', () => gone.abort());
      const a = await mcp.fetch(new Request(address.href, { method: q.method, headers: h, body: c.length ? new Uint8Array(c) : undefined, signal: gone.signal }));
      r.writeHead(a.status, { ...Object.fromEntries(a.headers), 'cache-control': 'no-store' });
      if (a.body) for await (const d of a.body) r.write(d);
      r.end(); return;
    }
    if (q.method === 'GET' && (at === '/.well-known/oauth-protected-resource' + address.pathname || at === '/.well-known/oauth-protected-resource')) return json(200, resource);
    if (q.method === 'GET' && at === '/.well-known/oauth-authorization-server') return json(200, issuer);
    /* every registration is Claude's and gets the one name there is: nothing is kept */
    if (q.method === 'POST' && at === '/register') {
      let x: { redirect_uris?: unknown } | null = null; const b = await body(MAX_FORM); try { x = b && JSON.parse(b.toString('utf8')); } catch { /* refused below */ }
      const back = x && Array.isArray(x.redirect_uris) ? x.redirect_uris.filter(v => BACK.includes(v as string)) : [];
      return back.length ? json(201, { client_id: 'claude', client_name: 'Claude', redirect_uris: back, grant_types: issuer.grant_types_supported, response_types: ['code'], token_endpoint_auth_method: 'none' }) : json(400, { error: 'invalid_redirect_uri', error_description: 'only Claude\'s own address can be registered' });
    }
    if (at === '/authorize' && (q.method === 'GET' || q.method === 'POST')) {
      const b = q.method === 'POST' ? await body(MAX_FORM) : null, p = q.method === 'POST' ? new URLSearchParams(b ? b.toString('utf8') : '') : u.searchParams;
      const ask = Object.fromEntries(FIELDS.map(k => [k, (p.get(k) || '').slice(0, 2000)])) as unknown as Ask, why = door.askWhy(ask);
      if (why) return html(400, page('<p class="bad">This sign-in can\'t go on: ' + esc(why) + '. Start again from Claude.</p>'));
      if (q.method === 'GET') return html(200, form(ask, ''));
      const e = door.enter(ask, p.get('passcode') || '', from); if ('why' in e) return html(403, form(ask, e.why));
      const to = new URL(ask.redirect_uri); to.searchParams.set('code', e.code); if (ask.state) to.searchParams.set('state', ask.state);
      return send(303, 'text/plain', '', { location: to.href });
    }
    if (q.method === 'POST' && at === '/token') {
      const b = await body(MAX_FORM), p = new URLSearchParams(b ? b.toString('utf8') : ''), g = p.get('grant_type'), f = (k: string) => p.get(k) || '';
      if (g !== 'authorization_code' && g !== 'refresh_token') return json(400, { error: 'unsupported_grant_type' });
      const t = g === 'refresh_token' ? door.renew(f('refresh_token')) : door.exchange(f('code'), f('code_verifier'), f('redirect_uri'));
      return t ? json(200, t) : json(400, { error: 'invalid_grant' });
    }
    return send(404, 'text/plain', 'Not here.');
  };
  const s = http.createServer((q, r) => { answer(q, r).catch(e => { log((e as Error).message); if (!r.headersSent) r.writeHead(500); r.end(); }); });
  s.requestTimeout = 30000; s.headersTimeout = 10000; s.maxConnections = 200;
  s.listen(port, '127.0.0.1'); return s;
}
