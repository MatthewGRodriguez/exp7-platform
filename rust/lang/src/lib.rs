//! Exp7 circuit language, version 2 (phase V1 of matching real Verse: Verse's surface syntax, `=` `<>`, `not` as a
//! prefix, `<# #>` comments, `array{}`, `.Length`, `for (I -> X : L)`, `for (I := A..B)`, `first(...)`, text with `{X}`,
//! Verse's built-in names). Exp7 is stricter than official Verse about failing first and carrying on: see
//! docs/circuit-language.md in exp7-platform.
//!
//! - Failable expressions: reading the atlas or a field that isn't there, a comparison that is false, `x?` on false,
//!   dividing by zero and calling a `<decides>` function or a score fail instead of giving a value.
//! - Failure contexts: a failable step may only be used inside one (checked when the circuit loads). A failure ends its
//!   context and goes no further.
//! - Rollback: what a context wrote is dropped when it fails; a rule's ops are proposed only when its whole body works.
//!
//! The platform talks to it through one request in and one answer out, both JSON (see `handle`). In WebAssembly:
//! `circuit_input(n)` gives a buffer of n bytes to write the request into, `circuit_run()` answers and returns the
//! answer's length, `circuit_output()` points at the answer. No imports, no wasm-bindgen.

pub mod check;
pub mod eval;
pub mod json;
pub mod lex;
pub mod parse;

use eval::{Ev, Fail, OutOp, RuleOut};
use json::Val;
use parse::{Decl, Invalid};

/// Bounds on what one request may carry.
pub const MAX_SRC: usize = 1 << 20;
pub const MAX_REQUEST: usize = 64 << 20;
pub const VERSION: u32 = 2;

pub struct Circuit { pub decls: Vec<Decl>, pub invalid: Vec<Invalid> }

/// Loads a circuit: every declaration that parses and passes the checks; the rest are listed, and only they are left out.
pub fn load(src: &str) -> Circuit {
    let (decls, mut invalid) = parse::parse_file(src);
    let decls = check::check(decls, &mut invalid);
    Circuit { decls, invalid }
}

/// Runs every rule for `event`, each alone, against the same atlas snapshot.
pub fn fire(c: &Circuit, event: &str, args: &Val, atlas: &Val) -> Vec<(u32, RuleOut)> {
    c.decls.iter().filter(|d| matches!(d, Decl::Rule { event: e, .. } if e == event))
        .map(|d| (d.pos().line, Ev::new(&c.decls, atlas).rule(d, args))).collect()
}

pub fn score(c: &Circuit, name: &str, args: &Val, atlas: &Val) -> Result<Val, Fail> {
    match c.decls.iter().find(|d| matches!(d, Decl::Score { name: n, .. } if n == name)) {
        Some(d) => Ev::new(&c.decls, atlas).score(d, args),
        None => Err(Fail { code: "UNKNOWN_SCORE", pos: lex::Pos::default(), detail: format!("the circuit has no score {}", name), hard: true }),
    }
}

// ---------- JSON answers ----------
fn kv(out: &mut String, k: &str) { json::string(k, out); out.push(':'); }

fn fail_json(f: &Fail, out: &mut String) {
    out.push('{');
    kv(out, "code"); json::string(f.code, out); out.push(',');
    kv(out, "kind"); json::string(if f.hard { "fault" } else { "decision" }, out); out.push(',');
    kv(out, "line"); json::num(f.pos.line as f64, out); out.push(',');
    kv(out, "col"); json::num(f.pos.col as f64, out); out.push(',');
    kv(out, "detail"); json::string(&f.detail, out);
    out.push('}');
}

fn invalid_json(l: &[Invalid], out: &mut String) {
    out.push('[');
    for (i, b) in l.iter().enumerate() {
        if i > 0 { out.push(','); }
        out.push('{');
        kv(out, "code"); json::string(b.code, out); out.push(',');
        kv(out, "kind"); json::string(&b.kind, out); out.push(',');
        kv(out, "name"); json::string(&b.name, out); out.push(',');
        kv(out, "line"); json::num(b.pos.line as f64, out); out.push(',');
        kv(out, "col"); json::num(b.pos.col as f64, out); out.push(',');
        kv(out, "detail"); json::string(&b.detail, out);
        out.push('}');
    }
    out.push(']');
}

fn ops_json(ops: &[OutOp], out: &mut String) {
    out.push('[');
    for (i, o) in ops.iter().enumerate() {
        if i > 0 { out.push(','); }
        out.push('{');
        kv(out, "op"); json::string(o.op, out); out.push(',');
        kv(out, "path"); json::string(&o.path.join("/"), out); out.push(',');
        kv(out, "value"); json::write(&o.value, out);
        out.push('}');
    }
    out.push(']');
}

fn refused(detail: &str) -> String {
    let mut out = String::from("{\"result\":\"failed\",\"failure\":");
    fail_json(&Fail { code: "REQUEST", pos: lex::Pos::default(), detail: detail.into(), hard: true }, &mut out);
    out.push('}');
    out
}

/// One request, one answer. Requests:
/// - `{"op":"check","src"}` -> `{"result":"done","decls":[{kind,name,line,params,decides}],"invalid":[...]}`
/// - `{"op":"fire","src","event","args","atlas"}` -> `{"result":"done","invalid":[...],"rules":[{line,result,ops|failure}]}`
///   where a rule's result is `done` (its ops), `skipped` (its `when` failed) or `failed` (its body failed; nothing kept)
/// - `{"op":"score","src","name","args","atlas"}` -> `{"result":"done","value"}` or `{"result":"failed","failure"}`
pub fn handle(req: &str) -> String {
    let r = match json::parse(req) { Some(v @ Val::Rec(_)) => v, _ => return refused("the request isn't a JSON object") };
    let text = |k: &str| match r.get(k) { Some(Val::Str(s)) => Some(s.clone()), _ => None };
    let op = match text("op") { Some(s) => s, None => return refused("the request has no op") };
    let src = match text("src") { Some(s) => s, None => return refused("the request has no src") };
    if src.len() > MAX_SRC { return refused("the circuit is larger than 1 MiB"); }
    let c = load(&src);
    let mut out = String::new();
    match op.as_str() {
        "check" => {
            out.push_str("{\"result\":\"done\",\"decls\":[");
            for (i, d) in c.decls.iter().enumerate() {
                if i > 0 { out.push(','); }
                let (params, decides) = match d { Decl::Score { params, .. } => (params, true), Decl::Fn { params, decides, .. } => (params, *decides), Decl::Rule { params, .. } => (params, true) };
                out.push('{');
                kv(&mut out, "kind"); json::string(d.kind(), &mut out); out.push(',');
                kv(&mut out, "name"); json::string(d.name(), &mut out); out.push(',');
                kv(&mut out, "line"); json::num(d.pos().line as f64, &mut out); out.push(',');
                kv(&mut out, "params"); json::write(&Val::List(params.iter().map(|p| Val::Str(p.clone())).collect()), &mut out); out.push(',');
                kv(&mut out, "decides"); out.push_str(if decides { "true" } else { "false" });
                out.push('}');
            }
            out.push_str("],\"invalid\":"); invalid_json(&c.invalid, &mut out); out.push('}');
        }
        "fire" => {
            let event = match text("event") { Some(s) => s, None => return refused("fire needs an event") };
            let (args, atlas) = match (r.get("args"), r.get("atlas")) { (Some(a), Some(b)) => (a, b), _ => return refused("fire needs args and atlas") };
            out.push_str("{\"result\":\"done\",\"invalid\":"); invalid_json(&c.invalid, &mut out);
            out.push_str(",\"rules\":[");
            for (i, (line, ro)) in fire(&c, &event, args, atlas).iter().enumerate() {
                if i > 0 { out.push(','); }
                out.push('{'); kv(&mut out, "line"); json::num(*line as f64, &mut out); out.push(',');
                match ro {
                    RuleOut::Done(ops) => { out.push_str("\"result\":\"done\",\"ops\":"); ops_json(ops, &mut out); }
                    RuleOut::Skipped(f) => { out.push_str("\"result\":\"skipped\",\"failure\":"); fail_json(f, &mut out); }
                    RuleOut::Failed(f) => { out.push_str("\"result\":\"failed\",\"failure\":"); fail_json(f, &mut out); }
                }
                out.push('}');
            }
            out.push_str("]}");
        }
        "score" => {
            let name = match text("name") { Some(s) => s, None => return refused("score needs a name") };
            let (args, atlas) = match (r.get("args"), r.get("atlas")) { (Some(a), Some(b)) => (a, b), _ => return refused("score needs args and atlas") };
            match score(&c, &name, args, atlas) {
                Ok(v) => { out.push_str("{\"result\":\"done\",\"value\":"); json::write(&v, &mut out); out.push('}'); }
                Err(f) => { out.push_str("{\"result\":\"failed\",\"failure\":"); fail_json(&f, &mut out); out.push('}'); }
            }
        }
        _ => return refused("op is check, fire or score"),
    }
    out
}

// ---------- WebAssembly ----------
#[cfg(target_arch = "wasm32")]
mod wasm {
    use core::ptr::{addr_of, addr_of_mut};
    static mut INPUT: Vec<u8> = Vec::new();
    static mut OUTPUT: Vec<u8> = Vec::new();

    /// A buffer of n bytes for the next request, or 0 when n is over the bound.
    #[no_mangle]
    pub extern "C" fn circuit_input(n: u32) -> *mut u8 {
        if n as usize > super::MAX_REQUEST { return core::ptr::null_mut(); }
        unsafe { let v = &mut *addr_of_mut!(INPUT); v.clear(); v.resize(n as usize, 0); v.as_mut_ptr() }
    }
    /// Answers the request in the input buffer; returns the answer's length in bytes.
    #[no_mangle]
    pub extern "C" fn circuit_run() -> u32 {
        let ans = unsafe {
            match core::str::from_utf8(&*addr_of!(INPUT)) { Ok(s) => super::handle(s), Err(_) => super::refused("the request isn't UTF-8") }
        };
        unsafe { let o = &mut *addr_of_mut!(OUTPUT); *o = ans.into_bytes(); o.len() as u32 }
    }
    #[no_mangle]
    pub extern "C" fn circuit_output() -> *const u8 { unsafe { (*addr_of!(OUTPUT)).as_ptr() } }
    #[no_mangle]
    pub extern "C" fn circuit_version() -> u32 { super::VERSION }
}
