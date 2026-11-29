//! Exp7 circuit language, version 8. Phase V1 of matching real Verse gave it Verse's surface syntax (`=` `<>`, `not`
//! as a prefix, `<# #>` comments, `array{}`, `.Length`, `for (I -> X : L)`, `for (I := A..B)`, `first(...)`, text with
//! `{X}`, Verse's built-in names). Phase V2 gives it Verse's declarations: functions `Name(X, ?N)<effects> = Body` with
//! effects checked at load, named parameters, and `Event.Subscribe(Handler)` in place of rules. Phase V3 gives it Verse's
//! state: the atlas is the named value `Atlas`, read with `Atlas.a[K]` and changed with `set` (`=`, `+=`, `-=`, `*=`,
//! `/=`), `var` names that `set` changes and a failed context puts back, options (`option{}`, `x?`), `map{}`, tuples,
//! and `for` over a map. Phase V4 gives it Verse's types (see `types`): every parameter, result and `var` is typed
//! (`Name(X:int)<computes>:int`, `var X:float = E`), `int` (64 bits) and `float` are kept apart, int division gives a
//! `rational`, lists, maps and options are typed, circuits declare structs and enums, and the Atlas has the shape of the
//! struct named `atlas`, so most mistakes are refused at load. Phase V5 gives it the rest of Verse's control flow: a
//! body may be braces, a `:` and indented lines, or a `.` and one statement; `if (C) then A else B` and the `if:`,
//! `for:` and `then:`/`do:` forms; `case`; `loop` with `break`; `return`; `defer`; and `struct:`/`enum:` with a member on
//! each line. Phase V6 gives it Verse's concurrency (see `task`): `<suspends>` functions, `Sleep`, `spawn` and `Await`,
//! `sync`, `race`, `rush` and `branch`, run on a clock of the request's own. Phase V7 gives it Verse's modules (see
//! `module`): `M<public> := module:` holding functions, structs and enums that each say `<public>` or `<internal>`,
//! `M.F`, and `using { M }` or `using { /circuit/M }` for another circuit's public module. Exp7 is stricter than official Verse about failing first
//! and carrying on: see docs/circuit-language.md in exp7-platform.
//!
//! - Failable expressions: reading the atlas or a field that isn't there, a comparison that is false, `x?` on false,
//!   dividing by zero and calling a `<decides>` function fail instead of giving a value.
//! - Failure contexts: a failable step may only be used inside one (checked when the circuit loads). A failure ends its
//!   context and goes no further.
//! - Rollback: what a context wrote to the Atlas or to a var is put back when it fails; a handler's ops are proposed only
//!   when its whole body works.
//!
//! The platform talks to it through one request in and one answer out, both JSON (see `handle`). In WebAssembly:
//! `circuit_input(n)` gives a buffer of n bytes to write the request into, `circuit_run()` answers and returns the
//! answer's length, `circuit_output()` points at the answer. No imports, no wasm-bindgen.

pub mod check;
pub mod eval;
pub mod json;
pub mod lex;
pub mod module;
pub mod parse;
pub mod task;
pub mod types;

use eval::{Fail, OutOp, RuleOut};
use json::Val;
use parse::{Decl, Invalid};
use types::Ty;

/// Bounds on what one request may carry.
pub const MAX_SRC: usize = 1 << 20;
pub const MAX_REQUEST: usize = 64 << 20;
pub const VERSION: u32 = 8;

/// A loaded circuit: what loads (its modules' members by their names `M.F`, and the other circuits' members it reaches,
/// `/circuit/M.F`), what is left out, and its own `<internal>` members.
pub struct Circuit { pub decls: Vec<Decl>, pub invalid: Vec<Invalid>, pub internal: Vec<String> }

/// Loads a circuit that uses no other circuit's modules.
pub fn load(src: &str) -> Circuit { load_with(src, &[]) }

/// Loads a circuit with the circuits its `using { /circuit/Module }` lines name (by name): every declaration that parses,
/// links and passes the checks; the rest are listed, and only they are left out.
pub fn load_with(src: &str, libs: &[(String, String)]) -> Circuit {
    let libs: Vec<(String, parse::File)> = libs.iter().map(|(n, s)| (n.clone(), parse::parse_file(s))).collect();
    let module::Linked { decls, mut bad, internal } = module::link(parse::parse_file(src), &libs);
    let decls = check::check(decls, &mut bad);
    Circuit { decls, invalid: bad, internal }
}

/// Runs every handler subscribed to `event`, in file order, each alone, against the same atlas snapshot. The line is
/// the subscription's.
pub fn fire(c: &Circuit, event: &str, args: &Val, atlas: &Val) -> Vec<(u32, RuleOut)> {
    c.decls.iter().filter_map(|d| match d {
        Decl::Subscribe { event: e, handler, pos, hpos } if e == event => Some((pos.line, task::handler(&c.decls, atlas, handler, args, *hpos))),
        _ => None,
    }).collect()
}

/// Runs a `<computes>` or `<reads>` function as a score.
pub fn score(c: &Circuit, name: &str, args: &Val, atlas: &Val) -> Result<Val, Fail> { score_tasks(c, name, args, atlas).0 }

/// A score, with the tasks that failed alone while it ran.
pub fn score_tasks(c: &Circuit, name: &str, args: &Val, atlas: &Val) -> (Result<Val, Fail>, Vec<Fail>) {
    let no = |detail: String| (Err(Fail { code: "UNKNOWN_SCORE", pos: lex::Pos::default(), detail, hard: true }), Vec::new());
    if name.starts_with('/') { return no(format!("{} is another circuit's", name)); }
    if c.internal.iter().any(|n| n == name) { return no(format!("{} is <internal>", name)); }
    match c.decls.iter().find(|d| matches!(d, Decl::Func { name: n, .. } if n == name)) {
        Some(Decl::Func { effects, pos, .. }) => match check::effects(name, effects, *pos) {
            Ok((check::Heap::Transacts, _)) => no(format!("{} is <transacts>", name)),
            _ => task::score(&c.decls, atlas, name, args),
        },
        _ => no(format!("the circuit has no function {}", name)),
    }
}

fn fails_json(l: &[Fail], out: &mut String) {
    out.push('[');
    for (i, f) in l.iter().enumerate() { if i > 0 { out.push(','); } fail_json(f, out); }
    out.push(']');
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

/// One request, one answer. Every request carries `src` and `libs`, the other circuits its `using` lines may name
/// (`{"name": src}`, at most 16, each at most 1 MiB; `{}` when it uses none). Requests:
/// - `{"op":"check","src"}` -> `{"result":"done","decls":[...],"invalid":[...]}`, where a declaration is
///   `{kind:"function",name,line,params,types,named,named_types,result,effects,decides}`,
///   `{kind:"subscribe",name,line,event,handler}`, `{kind:"struct",name,line,fields:["F:t"]}` or
///   `{kind:"enum",name,line,values}`
/// - `{"op":"fire","src","event","args","atlas"}` -> `{"result":"done","invalid":[...],"rules":[{line,result,ops,failed_tasks|failure}]}`
///   with one entry per subscription to the event: `done` (its handler's ops, and the tasks that failed alone, each a
///   failure as below) or `failed` (nothing kept)
/// - `{"op":"score","src","name","args","atlas"}` -> `{"result":"done","value","failed_tasks"}` or `{"result":"failed","failure"}`;
///   the function is `<computes>` or `<reads>`, and its parameters (named ones too) come by name from `args`
pub fn handle(req: &str) -> String {
    let r = match json::parse(req) { Some(v @ Val::Rec(_)) => v, _ => return refused("the request isn't a JSON object") };
    let text = |k: &str| match r.get(k) { Some(Val::Str(s)) => Some(s.clone()), _ => None };
    let op = match text("op") { Some(s) => s, None => return refused("the request has no op") };
    let src = match text("src") { Some(s) => s, None => return refused("the request has no src") };
    if src.len() > MAX_SRC { return refused("the circuit is larger than 1 MiB"); }
    let libs = match r.get("libs") { Some(Val::Rec(l)) => l, _ => return refused("the request has no libs") };
    if libs.len() > module::MAX_LIBS { return refused("the request carries more than 16 libs"); }
    let mut lv: Vec<(String, String)> = Vec::new();
    for (n, v) in libs.iter() {
        let id = n.as_bytes().first().map_or(false, |c| c.is_ascii_alphabetic()) && n.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_');
        if !id || lex::KEYWORDS.contains(&n.as_str()) { return refused("a lib's name is a letter, then letters, digits and _"); }
        match v { Val::Str(s) if s.len() <= MAX_SRC => lv.push((n.clone(), s.clone())), Val::Str(_) => return refused("a lib is larger than 1 MiB"), _ => return refused("a lib is a circuit's text") }
    }
    let c = load_with(&src, &lv);
    let mut out = String::new();
    match op.as_str() {
        "check" => {
            out.push_str("{\"result\":\"done\",\"decls\":[");
            for (i, d) in c.decls.iter().enumerate() {
                if i > 0 { out.push(','); }
                let names = |l: &[String]| Val::List(l.iter().map(|p| Val::Str(p.clone())).collect());
                out.push('{');
                kv(&mut out, "kind"); json::string(d.kind(), &mut out); out.push(',');
                kv(&mut out, "name"); json::string(d.name(), &mut out); out.push(',');
                kv(&mut out, "line"); json::num(d.pos().line as f64, &mut out); out.push(',');
                match d {
                    Decl::Func { name, params, named, effects, result, pos, .. } => {
                        let decides = matches!(check::effects(name, effects, *pos), Ok((_, true)));
                        let eff: Vec<String> = effects.iter().map(|e| e.0.clone()).collect();
                        let first = |l: &[(String, Ty)]| l.iter().map(|p| p.0.clone()).collect::<Vec<_>>();
                        let shown = |l: &[(String, Ty)]| l.iter().map(|p| p.1.show()).collect::<Vec<_>>();
                        kv(&mut out, "params"); json::write(&names(&first(params)), &mut out); out.push(',');
                        kv(&mut out, "types"); json::write(&names(&shown(params)), &mut out); out.push(',');
                        kv(&mut out, "named"); json::write(&names(&first(named)), &mut out); out.push(',');
                        kv(&mut out, "named_types"); json::write(&names(&shown(named)), &mut out); out.push(',');
                        kv(&mut out, "result"); json::string(&result.show(), &mut out); out.push(',');
                        kv(&mut out, "effects"); json::write(&names(&eff), &mut out); out.push(',');
                        kv(&mut out, "decides"); out.push_str(if decides { "true" } else { "false" });
                    }
                    Decl::Struct { fields, .. } => {
                        let f: Vec<String> = fields.iter().map(|x| format!("{}:{}", x.0, x.1.show())).collect();
                        kv(&mut out, "fields"); json::write(&names(&f), &mut out);
                    }
                    Decl::Enum { values, .. } => {
                        let v: Vec<String> = values.iter().map(|x| x.0.clone()).collect();
                        kv(&mut out, "values"); json::write(&names(&v), &mut out);
                    }
                    Decl::Subscribe { event, handler, .. } => {
                        kv(&mut out, "event"); json::string(event, &mut out); out.push(',');
                        kv(&mut out, "handler"); json::string(handler, &mut out);
                    }
                }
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
                    RuleOut::Done(ops, failed) => {
                        out.push_str("\"result\":\"done\",\"ops\":"); ops_json(ops, &mut out);
                        out.push_str(",\"failed_tasks\":"); fails_json(failed, &mut out);
                    }
                    RuleOut::Failed(f) => { out.push_str("\"result\":\"failed\",\"failure\":"); fail_json(f, &mut out); }
                }
                out.push('}');
            }
            out.push_str("]}");
        }
        "score" => {
            let name = match text("name") { Some(s) => s, None => return refused("score needs a name") };
            let (args, atlas) = match (r.get("args"), r.get("atlas")) { (Some(a), Some(b)) => (a, b), _ => return refused("score needs args and atlas") };
            match score_tasks(&c, &name, args, atlas) {
                (Ok(v), failed) => {
                    out.push_str("{\"result\":\"done\",\"value\":"); json::write(&v, &mut out);
                    out.push_str(",\"failed_tasks\":"); fails_json(&failed, &mut out); out.push('}');
                }
                (Err(f), _) => { out.push_str("{\"result\":\"failed\",\"failure\":"); fail_json(&f, &mut out); out.push('}'); }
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
