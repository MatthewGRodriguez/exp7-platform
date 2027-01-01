/* A stand-in for GitHub and its program gh, for tests: repos kept in memory as git keeps them (blobs, trees, commits, one branch), answering the calls the composer makes as GitHub's documents
 * say (contents, and git/blobs, trees, commits, refs). gh(dir) writes a program that takes gh's words and asks it. Nothing leaves this computer.
 *   hub.asked     every call: { method, path, body }        hub.before = async (method, path, body) => undefined, or { status, done }   runs first: another writer, a refusal (status), or an
 *   answer that is lost (done: it was done all the same)
 *   hub.web(method, url, { headers, body })   the same, asked as the platform asks api.github.com, with a made-up key: { status, text, headers }, or null when GitHub is not reached
 * Each answer has an ETag, and one asked for with the ETag it still has is 304, with nothing in it, as GitHub does; in hub.asked that call is free, as GitHub counts it. hub.left: how many calls the
 * sign-in has left, with hub.anew, when it starts anew (seconds). hub.late = a commit: the lists still show it, as GitHub's can for a moment after a write */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const sha1 = (kind, b) => createHash('sha1').update(kind + ' ' + b.length + '\0').update(b).digest('hex');
const blobSha = t => sha1('blob', Buffer.from(t));
export async function github(name, { branch = 'main' } = {}) {
  const blobs = new Map(), trees = new Map(), commits = new Map(), blob = b => { const s = blobSha(b); blobs.set(s, Buffer.from(b)); return s; };
  /* a tree is every file under it by path; a folder in it has a sha of its own, made of what is in it */
  const treeOf = files => { const s = sha1('tree', Buffer.from(JSON.stringify([...files].sort()))); trees.set(s, files); return s; }, under = (files, dir) => new Map([...files].filter(([p]) => p.startsWith(dir + '/')).map(([p, s]) => [p.slice(dir.length + 1), s]));
  const commit = (files, message, parents) => { const tree = treeOf(files), s = sha1('commit', Buffer.from(JSON.stringify([tree, message, parents, commits.size]))); commits.set(s, { tree, message, parents }); return s; };
  const hub = { asked: [], before: null, left: 5000, anew: Math.floor(Date.now() / 1000) + 3600, late: null, paid: () => hub.asked.filter(x => !x.free).length, head: commit(new Map([['README.md', blob('made up')]]), 'first', []), there: true,
    files: () => trees.get(commits.get(hub.head).tree), text: p => blobs.get(hub.files().get(p))?.toString(), paths: () => [...hub.files().keys()].sort(),
    put(p, t) { const f = new Map(hub.files()); if (t === null) f.delete(p); else f.set(p, blob(t)); hub.head = commit(f, 'put ' + p, [hub.head]); },
    /* all there ever was, as somebody without the key sees it: names, messages, and each file */
    seen: () => [...commits.values()].map(c => c.message + '\n' + [...trees.get(c.tree).keys()].join('\n')).join('\n') + [...blobs.values()].map(b => b.toString('latin1')).join('\n'), commits: () => commits.size, close: () => new Promise(ok => { srv.close(ok); srv.closeAllConnections(); }) };
  const no = (status, message) => ({ status, body: { message } }), ok = body => ({ status: 200, body });
  function answer(method, at, body, raw) {
    const [p, q] = at.split('?'), ref = new URLSearchParams(q || '').get('ref'), rest = p.replace('repos/' + name, ''); if (!hub.there || !p.startsWith('repos/' + name)) return no(404, 'Not Found'); if (rest === '') return ok({ default_branch: branch, private: false });
    const from = ref === null || ref === branch ? method === 'GET' && hub.late && !/atlas\.sealed\.json$/.test(p) ? hub.late : hub.head : ref; let m;
    if ((m = /^\/contents\/(.+)$/.exec(rest))) {
      const f = decodeURIComponent(m[1]), c = commits.get(from); if (!c) return no(404, 'No commit found for the ref'); const files = trees.get(c.tree), had = files.get(f);
      if (method === 'GET') {
        if (had) return raw ? { status: 200, raw: blobs.get(had) } : ok({ name: path.posix.basename(f), path: f, type: 'file', sha: had, size: blobs.get(had).length }); const inside = under(files, f); if (!inside.size) return no(404, 'Not Found');
        return ok([...new Set([...inside.keys()].map(x => x.split('/')[0]))].map(n => inside.has(n) ? { name: n, path: f + '/' + n, type: 'file', sha: inside.get(n), size: blobs.get(inside.get(n)).length } : { name: n, path: f + '/' + n, type: 'dir', sha: treeOf(under(inside, n)), size: 0 }));
      }
      if (had && body.sha === undefined) return no(422, 'Invalid request. "sha" wasn\'t supplied.'); if ((had || undefined) !== body.sha) return no(409, f + ' does not match ' + body.sha);
      const s = blob(Buffer.from(body.content, 'base64')); hub.head = commit(new Map(files).set(f, s), body.message, [hub.head]); return ok({ content: { path: f, sha: s }, commit: { sha: hub.head } });
    }
    if (method === 'GET' && (m = /^\/git\/blobs\/(\w+)$/.exec(rest))) return blobs.has(m[1]) ? { status: 200, raw: blobs.get(m[1]) } : no(404, 'Not Found');
    if (method === 'GET' && (m = /^\/git\/trees\/(\w+)$/.exec(rest))) return trees.has(m[1]) ? ok({ sha: m[1], truncated: false, tree: [...trees.get(m[1])].map(([f, s]) => ({ path: f, type: 'blob', mode: '100644', sha: s, size: blobs.get(s).length })) }) : no(404, 'Not Found');
    if (method === 'GET' && rest === '/git/ref/heads/' + branch) return ok({ ref: 'refs/heads/' + branch, object: { type: 'commit', sha: hub.head } });
    if (method === 'GET' && (m = /^\/git\/commits\/(\w+)$/.exec(rest))) return ok({ sha: m[1], tree: { sha: commits.get(m[1]).tree } });
    if (method === 'POST' && rest === '/git/blobs') return ok({ sha: blob(Buffer.from(body.content, body.encoding === 'base64' ? 'base64' : 'utf8')) });
    if (method === 'POST' && rest === '/git/trees') {
      const f = new Map(trees.get(body.base_tree)); for (const e of body.tree) { if (e.sha === null) { if (!f.delete(e.path)) return no(422, 'GitRPC::BadObjectState'); } else if (e.content !== undefined) f.set(e.path, blob(e.content)); else if (blobs.has(e.sha)) f.set(e.path, e.sha); else return no(422, 'tree.sha ' + e.sha + ' is not a valid blob'); } return ok({ sha: treeOf(f) });
    }
    if (method === 'POST' && rest === '/git/commits') return ok({ sha: commit(trees.get(body.tree), body.message, body.parents) });
    if (method === 'PATCH' && rest === '/git/refs/heads/' + branch) { if (body.force) return no(422, 'no forcing here'); if (commits.get(body.sha).parents[0] !== hub.head) return no(422, 'Update is not a fast forward'); hub.head = body.sha; return ok({ object: { sha: body.sha } }); }
    return no(404, 'Not Found: ' + method + ' ' + at);
  }
  /* headed(a, tag, call) -> the headers of that answer, and whether it is the one the caller has (tag) */
  const headed = (a, tag, call) => { const etag = '"' + sha1('etag', Buffer.from(JSON.stringify([a.status, a.body ?? '', a.raw ? blobSha(a.raw) : '']))) + '"', same = a.status === 200 && !!tag && tag.replace(/^W\//, '') === etag; if (same) call.free = true; else hub.left--; return { same, headers: { etag, 'x-ratelimit-limit': '5000', 'x-ratelimit-remaining': String(hub.left), 'x-ratelimit-reset': String(hub.anew) } }; };
  /* the few words of jq that are used */
  const jq = (v, q) => { if (/^(\.\w+)+$/.test(q)) return q.slice(1).split('.').reduce((x, k) => x[k], v); if (q === '[.default_branch, .private] | @json') return JSON.stringify([v.default_branch, v.private]); if (q === '[.[] | select(.type == "file") | {name, sha}]') return JSON.stringify(v.filter(x => x.type === 'file').map(x => ({ name: x.name, sha: x.sha }))); throw new Error('jq: ' + q); };
  const srv = http.createServer((q, r) => { const c = []; q.on('data', d => c.push(d)); q.on('end', async () => {
    /* something else on this computer that looks at every open port */
    if (q.method !== 'POST') { r.writeHead(404); return r.end(); }
    const { args, input } = JSON.parse(Buffer.concat(c)), tag = (args.find(a => a.startsWith('If-None-Match: ')) || '').slice(15), after = k => { const i = args.indexOf(k); return i < 0 ? undefined : args[i + 1]; }, method = after('--method') || 'GET', at = args[args.length - 1], body = input ? JSON.parse(input) : undefined, raw = args.includes('Accept: application/vnd.github.raw+json'), end = (code, out) => { r.writeHead(code); r.end(out); };
    const call = { method, path: at, body, args }, top = (status, h) => args.includes('-i') ? 'HTTP/2.0 ' + status + ' made up\n' + Object.entries(h).map(([k, v]) => k.replace(/(^|-)\w/g, x => x.toUpperCase()) + ': ' + v + '\r\n').join('') + '\r\n' : ''; hub.asked.push(call); const way = hub.before ? await hub.before(method, at, body) : undefined; if (way && !way.done) return end(way.status || 0 ? 400 : 401, way.status ? JSON.stringify([top(way.status, way.headers || {}) + JSON.stringify({ message: way.say || 'refused' }), way.say || 'gh: refused (HTTP ' + way.status + ')']) : JSON.stringify(['', 'error connecting to api.github.com']));
    const a = answer(method, at, body, raw), { same, headers } = headed(a, tag, call); if (way) return end(401, JSON.stringify(['', 'connection reset'])); if (same) return end(400, JSON.stringify([top(304, headers), 'gh: HTTP 304'])); if (a.status !== 200) return end(400, JSON.stringify([top(a.status, headers) + JSON.stringify(a.body), 'gh: ' + a.body.message + ' (HTTP ' + a.status + ')'])); end(200, a.raw || top(200, headers) + (after('--jq') ? String(jq(a.body, after('--jq'))) + '\n' : JSON.stringify(a.body)));
  }); });
  await new Promise(ok2 => srv.listen(0, '127.0.0.1', ok2));
  /* what the platform asks besides: who is signed in, and its key */
  hub.key = 'made-up-key-for-tests-only'; hub.login = name.split('/')[0];
  hub.web = async (method, url, { headers = {}, body } = {}) => {
    const u = new URL(url), at = u.pathname.slice(1) + u.search, h = k => Object.entries(headers).find(([n]) => n.toLowerCase() === k)?.[1] || '', b = body ? JSON.parse(body) : undefined; if (h('authorization') !== 'Bearer ' + hub.key) return { status: 401, text: '{"message":"Bad credentials"}' };
    const call = { method, path: at, body: b }; hub.asked.push(call); if (at === 'user') return { status: 200, text: JSON.stringify({ login: hub.login }) }; const way = hub.before ? await hub.before(method, at, b) : undefined; if (way && !way.done) return way.status ? { status: way.status, text: JSON.stringify({ message: way.say || 'refused' }), headers: way.headers || {} } : null;
    const a = answer(method, at, b, h('accept').includes('raw')), { same, headers: H } = headed(a, h('if-none-match'), call); if (way) return null; if (same) return { status: 304, text: '', headers: H }; return { status: a.status, headers: H, text: a.raw ? a.raw.toString('utf8') : JSON.stringify(rest1(at) && a.status === 200 ? { ...a.body, name: name.split('/')[1], owner: { login: hub.login } } : a.body) };
  }; const rest1 = at => at === 'repos/' + name;
  hub.gh = dir => { const f = path.join(dir, 'gh'); fs.writeFileSync(f, `#!${process.execPath}
const a = process.argv.slice(2), input = a.includes('--input') ? require('fs').readFileSync(0, 'utf8') : ''; const q = require('http').request({ host: '127.0.0.1', port: ${srv.address().port}, method: 'POST' }, r => { const c = []; r.on('data', d => c.push(d)); r.on('end', () => { const b = Buffer.concat(c); if (r.statusCode === 200) process.stdout.write(b); else { const [o, e] = JSON.parse(b); process.stdout.write(o); process.stderr.write(e); process.exitCode = 1; } }); });
q.on('error', e => { process.stderr.write('error connecting: ' + e.message); process.exitCode = 1; }); q.end(JSON.stringify({ args: a, input }));`, { mode: 0o755 }); return f; };
  return hub;
}
