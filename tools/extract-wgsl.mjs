#!/usr/bin/env node
// Instantiate a JRender core wasm (zero imports) and write the WGSL that
// GPUContext loads: new TextDecoder().decode(core.mem(x.jrd_ptr(0, 6), x.jrd_len(0, 6))).
import fs from "node:fs";

const wasmPath = process.argv[2];
const outPath = process.argv[3];
if (!wasmPath || !outPath) {
  console.error("usage: node extract-wgsl.mjs <jrender.wasm> <out.wgsl>");
  process.exit(2);
}
const wasm = fs.readFileSync(wasmPath);
if (wasm[0] !== 0x00 || wasm[1] !== 0x61 || wasm[2] !== 0x73 || wasm[3] !== 0x6d) {
  console.error("not a wasm binary:", wasmPath);
  process.exit(1);
}
const inst = await WebAssembly.instantiate(wasm, {});
const x = inst.instance.exports;
if (typeof x.jrd_ptr !== "function" || typeof x.jrd_len !== "function" || !x.memory) {
  console.error("wasm is missing jrd_ptr/jrd_len/memory exports");
  process.exit(1);
}
const ptr = x.jrd_ptr(0, 6);
const len = x.jrd_len(0, 6);
if (!(len > 0) || ptr < 0) {
  console.error("jrd slot 6 empty or invalid", { ptr, len });
  process.exit(1);
}
const bytes = new Uint8Array(x.memory.buffer, ptr, len);
const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
fs.writeFileSync(outPath, text);
process.stdout.write(JSON.stringify({ ptr, len, bytes: text.length }) + "\n");
