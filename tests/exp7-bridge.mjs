#!/usr/bin/env node
/**
 * exp7-bridge.mjs — loopback page-tools bridge (Ash, 2026-11-22).
 *
 * Zero npm dependencies. Node 24 stdlib only.
 * Listens on 127.0.0.1 only:
 *   WS   ws://127.0.0.1:PORT/     — the maker page registers tools and receives calls
 *   HTTP GET  /tools              — list tools the connected page registered
 *   HTTP POST /call               — { "name", "arguments" } forwarded to the page
 *   MCP  stdio                    — protocol 2025-06-18: initialize, tools/list,
 *                                   tools/call, notifications/tools/list_changed
 *
 * WebSocket handshake and framing are implemented here (no ws package).
 * Non-loopback sockets are closed. WS Origin must be null or file:.
 * Logs go to stderr so stdout stays a clean MCP stream.
 *
 * This is a test in exp7-budget-studies, not a platform change.
 */
import http from "node:http";
import crypto from "node:crypto";
import process from "node:process";

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const PROTOCOL = "2025-06-18";
const BRIDGE_VERSION = "0.1.0";
const CALL_TIMEOUT_MS = 15000;

function parseArgs(argv) {
  const out = { port: 8977, help: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") out.help = true;
    else if (a === "--port" || a === "-p") {
      const v = argv[++i];
      if (!/^\d{1,5}$/.test(v || "") || +v < 1 || +v > 65535) {
        throw new Error("bad --port");
      }
      out.port = +v;
    } else if (a === "--cli") {
      // HTTP + WS are always on; --cli is accepted as an alias for "run the
      // local endpoints for curl", with no extra behaviour.
      out.cli = true;
    } else {
      throw new Error("unknown argument: " + a);
    }
  }
  return out;
}

function log(...args) {
  process.stderr.write(args.map(String).join(" ") + "\n");
}

function isLoopbackAddress(addr) {
  if (!addr) return false;
  return addr === "127.0.0.1" || addr === "::1" || addr === "localhost" || addr === "::ffff:127.0.0.1";
}

/** WS Origin must be null or a file: origin, per the test rules. */
function isAllowedWsOrigin(origin) {
  if (origin == null || origin === "") return true; // non-browser local client on loopback
  if (origin === "null") return true;
  const o = String(origin).trim();
  if (o === "null") return true;
  if (/^file:/i.test(o)) return true;
  return false;
}

function isAllowedHttpOrigin(origin) {
  if (origin == null || origin === "" || origin === "null") return true;
  if (/^file:/i.test(origin)) return true;
  return false;
}

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(data),
    "Cache-Control": "no-store",
  });
  res.end(data);
}

function reject(res, status, message) {
  sendJson(res, status, { ok: false, error: message });
}

/* ---------- MCP stdio (Content-Length framing, 2025-06-18) ---------- */

let stdinBuf = Buffer.alloc(0);
const mcpPending = new Map(); // jsonrpc id waiters not needed; we reply directly

function mcpWrite(obj) {
  const body = Buffer.from(JSON.stringify(obj), "utf8");
  const head = Buffer.from("Content-Length: " + body.length + "\r\n\r\n", "utf8");
  process.stdout.write(head);
  process.stdout.write(body);
}

function mcpNotifyToolsChanged() {
  mcpWrite({ jsonrpc: "2.0", method: "notifications/tools/list_changed" });
}

function mcpError(id, code, message, data) {
  const err = { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
  if (data !== undefined) err.error.data = data;
  mcpWrite(err);
}

function publicTools() {
  return pageConn && pageConn.tools ? pageConn.tools.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.inputSchema || { type: "object", properties: {} },
  })) : [];
}

async function handleMcp(msg) {
  if (!msg || msg.jsonrpc !== "2.0") {
    mcpError(msg && "id" in msg ? msg.id : null, -32600, "invalid JSON-RPC");
    return;
  }
  if (msg.method === undefined) return; // a response; we don't send requests
  const { id, method, params } = msg;
  const isNote = id === undefined;
  try {
    if (method === "initialize") {
      if (isNote) return;
      mcpWrite({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: PROTOCOL,
          capabilities: { tools: { listChanged: true } },
          serverInfo: { name: "exp7-bridge", version: BRIDGE_VERSION },
          instructions: "Connect the Exp7 maker page (file://) to ws://127.0.0.1 on this port. Tools are exactly those the page registers.",
        },
      });
      return;
    }
    if (method === "notifications/initialized" || method === "initialized") return;
    if (method === "ping") {
      if (!isNote) mcpWrite({ jsonrpc: "2.0", id, result: {} });
      return;
    }
    if (method === "tools/list") {
      if (isNote) return;
      mcpWrite({ jsonrpc: "2.0", id, result: { tools: publicTools() } });
      return;
    }
    if (method === "tools/call") {
      if (isNote) return;
      const name = params && params.name;
      const args = (params && params.arguments) || {};
      if (!name) {
        mcpWrite({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: "missing tool name" }], isError: true } });
        return;
      }
      const out = await callPage(name, args);
      const text = typeof out.result === "string" ? out.result : JSON.stringify(out.result, null, 2);
      mcpWrite({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: out.ok ? text : (out.error || "call failed") }],
          isError: !out.ok,
        },
      });
      return;
    }
    if (isNote) return;
    mcpError(id, -32601, "method not found: " + method);
  } catch (e) {
    if (isNote) {
      log("MCP notification failed alone:", e.message);
      return;
    }
    mcpWrite({
      jsonrpc: "2.0",
      id,
      result: { content: [{ type: "text", text: e.message || String(e) }], isError: true },
    });
  }
}

function feedMcpBytes(chunk) {
  stdinBuf = Buffer.concat([stdinBuf, chunk]);
  for (;;) {
    if (stdinBuf.length === 0) return;
    // Content-Length framing
    if (stdinBuf[0] === 67 /* C */ || /^content-length:/i.test(stdinBuf.toString("utf8", 0, Math.min(32, stdinBuf.length)))) {
      const headerEnd = stdinBuf.indexOf("\r\n\r\n");
      if (headerEnd < 0) return;
      const header = stdinBuf.toString("utf8", 0, headerEnd);
      const m = /Content-Length:\s*(\d+)/i.exec(header);
      if (!m) {
        log("MCP: bad header, dropping line");
        const nl = stdinBuf.indexOf("\n");
        stdinBuf = nl >= 0 ? stdinBuf.subarray(nl + 1) : Buffer.alloc(0);
        continue;
      }
      const len = +m[1];
      const start = headerEnd + 4;
      if (stdinBuf.length < start + len) return;
      const body = stdinBuf.subarray(start, start + len).toString("utf8");
      stdinBuf = stdinBuf.subarray(start + len);
      let msg;
      try { msg = JSON.parse(body); } catch (e) {
        mcpError(null, -32700, "parse error: " + e.message);
        continue;
      }
      handleMcp(msg);
      continue;
    }
    // If a raw JSON object arrives (some clients), take one line. This is not a
    // second protocol we advertise; it's only to fail that message cleanly if
    // someone pastes JSON onto stdin by hand.
    const nl = stdinBuf.indexOf("\n");
    if (nl < 0) return;
    const line = stdinBuf.subarray(0, nl).toString("utf8").trim();
    stdinBuf = stdinBuf.subarray(nl + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch (e) {
      mcpError(null, -32700, "parse error: " + e.message);
      continue;
    }
    handleMcp(msg);
  }
}

/* ---------- page WebSocket connection ---------- */

let pageConn = null; // { socket, tools, pending: Map, nextId }
let server;

function dropPage(reason) {
  if (!pageConn) return;
  log("page disconnected:", reason || "close");
  const pending = pageConn.pending;
  pageConn = null;
  for (const [, p] of pending) {
    p.reject(new Error("page disconnected: " + (reason || "close")));
  }
  mcpNotifyToolsChanged();
}

function callPage(name, args) {
  return new Promise((resolve, reject) => {
    if (!pageConn || !pageConn.socket || pageConn.socket.destroyed) {
      resolve({ ok: false, error: "no page is connected to the bridge" });
      return;
    }
    const known = (pageConn.tools || []).some((t) => t.name === name);
    if (!known) {
      resolve({ ok: false, error: "tool not registered by the page: " + name });
      return;
    }
    const id = String(++pageConn.nextId);
    const timer = setTimeout(() => {
      pageConn.pending.delete(id);
      resolve({ ok: false, error: "page did not answer " + name + " within " + CALL_TIMEOUT_MS + " ms" });
    }, CALL_TIMEOUT_MS);
    pageConn.pending.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); },
    });
    try {
      wsSend(pageConn.socket, 1, Buffer.from(JSON.stringify({
        v: 1, type: "call", id, name, arguments: args || {},
      }), "utf8"));
    } catch (e) {
      clearTimeout(timer);
      pageConn.pending.delete(id);
      resolve({ ok: false, error: "send failed: " + e.message });
    }
  });
}

function onPageMessage(text) {
  let msg;
  try { msg = JSON.parse(text); } catch (e) {
    log("page message was not JSON; left out:", e.message);
    return;
  }
  if (!pageConn) return;
  if (msg.type === "register") {
    const list = Array.isArray(msg.tools) ? msg.tools : [];
    const clean = [];
    for (const t of list) {
      if (!t || typeof t.name !== "string" || !t.name) {
        log("a tool without a name was left out");
        continue;
      }
      if (typeof t.description !== "string" || !t.description) {
        log("tool", t.name, "missing description; left out");
        continue;
      }
      clean.push({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema && typeof t.inputSchema === "object" ? t.inputSchema : { type: "object", properties: {} },
      });
    }
    pageConn.tools = clean;
    log("page registered", clean.length, "tools:", clean.map((t) => t.name).join(", "));
    mcpNotifyToolsChanged();
    return;
  }
  if (msg.type === "result" || msg.type === "error") {
    const p = pageConn.pending.get(String(msg.id));
    if (!p) {
      log("result for unknown id", msg.id, "left out");
      return;
    }
    pageConn.pending.delete(String(msg.id));
    if (msg.type === "error" || msg.ok === false) {
      p.resolve({ ok: false, error: (msg.error && (msg.error.message || msg.error)) || "tool failed" });
    } else {
      p.resolve({ ok: true, result: msg.result });
    }
    return;
  }
  log("unknown page message type", msg.type, "left out");
}

/* ---------- WebSocket framing (RFC 6455) ---------- */

function wsAccept(key) {
  return crypto.createHash("sha1").update(String(key) + WS_GUID).digest("base64");
}

function wsSend(socket, opcode, data) {
  if (!socket || socket.destroyed) throw new Error("socket closed");
  const payload = data ? Buffer.from(data) : Buffer.alloc(0);
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeUInt32BE(0, 2);
    header.writeUInt32BE(len, 6);
  }
  socket.write(Buffer.concat([header, payload]));
}

function wsClose(socket, code, reason) {
  try {
    const buf = Buffer.alloc(2 + Buffer.byteLength(reason || ""));
    buf.writeUInt16BE(code || 1000, 0);
    if (reason) buf.write(reason, 2);
    wsSend(socket, 8, buf);
  } catch {
    /* already closing */
  }
  try { socket.end(); } catch { /* ignore */ }
}

function attachWsParser(socket, onText, onClose) {
  let buf = Buffer.alloc(0);
  let textParts = [];
  socket.on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    try {
      for (;;) {
        if (buf.length < 2) return;
        const fin = (buf[0] & 0x80) !== 0;
        const opcode = buf[0] & 0x0f;
        const masked = (buf[1] & 0x80) !== 0;
        let len = buf[1] & 0x7f;
        let off = 2;
        if (len === 126) {
          if (buf.length < off + 2) return;
          len = buf.readUInt16BE(off); off += 2;
        } else if (len === 127) {
          if (buf.length < off + 8) return;
          const hi = buf.readUInt32BE(off);
          const lo = buf.readUInt32BE(off + 4);
          off += 8;
          if (hi !== 0 || lo > 0x7fffffff) {
            wsClose(socket, 1009, "frame too large");
            onClose("frame too large");
            return;
          }
          len = lo;
        }
        const maskOff = off;
        if (masked) off += 4;
        if (buf.length < off + len) return;
        let payload = buf.subarray(off, off + len);
        if (masked) {
          const mask = buf.subarray(maskOff, maskOff + 4);
          const un = Buffer.alloc(len);
          for (let i = 0; i < len; i++) un[i] = payload[i] ^ mask[i % 4];
          payload = un;
        }
        buf = buf.subarray(off + len);

        if (opcode === 8) {
          onClose("peer close");
          try { socket.end(); } catch { /* ignore */ }
          return;
        }
        if (opcode === 9) {
          wsSend(socket, 10, payload);
          continue;
        }
        if (opcode === 10) continue;
        if (opcode === 1 || opcode === 0 || opcode === 2) {
          if (opcode === 2) {
            log("binary frame left out (text only)");
            textParts = [];
            continue;
          }
          textParts.push(payload);
          if (fin) {
            const text = Buffer.concat(textParts).toString("utf8");
            textParts = [];
            onText(text);
          }
          continue;
        }
        log("unknown ws opcode", opcode, "left out");
      }
    } catch (e) {
      log("ws parse failed alone:", e.message);
      onClose("parse error");
      try { socket.destroy(); } catch { /* ignore */ }
    }
  });
}

function handleUpgrade(req, socket, head) {
  const addr = req.socket.remoteAddress;
  if (!isLoopbackAddress(addr)) {
    log("rejecting non-loopback upgrade from", addr);
    socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }
  const origin = req.headers.origin;
  if (!isAllowedWsOrigin(origin)) {
    log("rejecting WS origin", origin);
    socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }
  const upgrade = String(req.headers.upgrade || "").toLowerCase();
  const key = req.headers["sec-websocket-key"];
  const version = req.headers["sec-websocket-version"];
  if (upgrade !== "websocket" || !key || String(version) !== "13") {
    socket.write("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }
  const accept = wsAccept(key);
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\n" +
    "Upgrade: websocket\r\n" +
    "Connection: Upgrade\r\n" +
    "Sec-WebSocket-Accept: " + accept + "\r\n" +
    "\r\n"
  );
  if (head && head.length) socket.unshift(head);

  if (pageConn && pageConn.socket && pageConn.socket !== socket) {
    log("replacing the previous page connection");
    try { wsClose(pageConn.socket, 1000, "replaced"); } catch { /* ignore */ }
    dropPage("replaced");
  }

  pageConn = { socket, tools: [], pending: new Map(), nextId: 0 };
  log("page connected, origin=" + (origin === undefined ? "(absent)" : JSON.stringify(origin)));
  try {
    wsSend(socket, 1, Buffer.from(JSON.stringify({ v: 1, type: "hello", protocol: "exp7-bridge/1" }), "utf8"));
  } catch (e) {
    log("hello failed alone:", e.message);
  }

  socket.on("error", (e) => log("page socket error (left out):", e.message));
  socket.on("close", () => {
    if (pageConn && pageConn.socket === socket) dropPage("socket close");
  });
  attachWsParser(socket, onPageMessage, (why) => {
    if (pageConn && pageConn.socket === socket) dropPage(why);
  });
}

/* ---------- HTTP ---------- */

async function readBody(req, limit) {
  const chunks = [];
  let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > limit) throw new Error("body too large");
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function handleHttp(req, res) {
  const addr = req.socket.remoteAddress;
  if (!isLoopbackAddress(addr)) {
    reject(res, 403, "loopback only");
    return;
  }
  const origin = req.headers.origin;
  if (!isAllowedHttpOrigin(origin)) {
    reject(res, 403, "origin not allowed: " + origin);
    return;
  }
  const url = new URL(req.url || "/", "http://127.0.0.1");
  const path = url.pathname;
  if (req.method === "GET" && (path === "/" || path === "/health")) {
    sendJson(res, 200, {
      ok: true,
      name: "exp7-bridge",
      version: BRIDGE_VERSION,
      pageConnected: !!(pageConn && pageConn.socket && !pageConn.socket.destroyed),
      toolCount: publicTools().length,
      ws: "ws://127.0.0.1:" + currentPort + "/",
    });
    return;
  }
  if (req.method === "GET" && path === "/tools") {
    sendJson(res, 200, { ok: true, tools: publicTools(), pageConnected: !!(pageConn && pageConn.socket && !pageConn.socket.destroyed) });
    return;
  }
  if (req.method === "POST" && path === "/call") {
    let body;
    try { body = await readBody(req, 1e6); } catch (e) {
      reject(res, 400, e.message);
      return;
    }
    let msg;
    try { msg = body ? JSON.parse(body) : {}; } catch (e) {
      reject(res, 400, "JSON parse error: " + e.message);
      return;
    }
    const name = msg.name;
    const args = msg.arguments || msg.args || {};
    if (!name) { reject(res, 400, "missing name"); return; }
    const out = await callPage(name, args);
    sendJson(res, out.ok ? 200 : 400, out);
    return;
  }
  reject(res, 404, "not found");
}

let currentPort = 8977;

function help() {
  return `exp7-bridge — loopback bridge between an Exp7 page and an MCP client.

Usage:
  node tests/exp7-bridge.mjs [--port 8977]

Then, in Safari, open tests/exp7-maker.html via file:// and press Connect to bridge.

Drive tools from a shell (loopback only):
  curl -s http://127.0.0.1:8977/tools
  curl -s http://127.0.0.1:8977/call -H 'Content-Type: application/json' \\
    -d '{"name":"get_canvas","arguments":{}}'

MCP clients launch this same process over stdio (protocol 2025-06-18).
Logs go to stderr. Binds 127.0.0.1 only. WS Origin must be null or file:.
`;
}

function main() {
  let opts;
  try { opts = parseArgs(process.argv); } catch (e) {
    log(e.message);
    process.exit(2);
  }
  if (opts.help) {
    process.stdout.write(help());
    process.exit(0);
  }
  currentPort = opts.port;
  server = http.createServer((req, res) => {
    handleHttp(req, res).catch((e) => {
      log("http failed alone:", e.message);
      try { reject(res, 500, e.message); } catch { /* ignore */ }
    });
  });
  server.on("upgrade", handleUpgrade);
  server.on("error", (e) => {
    log("listen failed:", e.message);
    process.exit(1);
  });
  server.listen(currentPort, "127.0.0.1", () => {
    log("exp7-bridge " + BRIDGE_VERSION + " on http://127.0.0.1:" + currentPort + " (GET /tools, POST /call) and ws://127.0.0.1:" + currentPort + "/");
    log("MCP stdio protocol " + PROTOCOL + " (stdout). Waiting for a page to register tools.");
  });

  if (process.stdin.readable) {
    process.stdin.on("data", feedMcpBytes);
    process.stdin.on("end", () => {
      // Keep HTTP/WS up if a human launched this in a terminal and stdin closed.
      log("MCP stdin ended; HTTP and WS stay up.");
    });
  }
}

main();
