//! Exp7 circuit language, version 9. Phase V1 of matching real Verse gave it Verse's surface syntax (`=` `<>`, `not`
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
//! `M.F`, and `using { M }` or `using { /circuit/M }` for another circuit's public module. Phase A1 (apps in the atlas)
//! gives every circuit the Atlas parts its app owns and the other circuits' shared write functions its app lists: a `set`
//! on a part it doesn't own is refused (`OWNER`), a module may share `<transacts>` functions, and a call to another
//! circuit's one that isn't listed is refused (`UNLISTED`), both at load. Language 13 lets a `set` place go into a full
//! option with `?` (`set Atlas.items[I].values?.amount = option{5.0}`, failing alone when the option is empty), lets a
//! struct hold itself through an option field (`phase := struct{then:?phase}`), and has an `=` set fail (`SHAPE`)
//! rather than write over a whole struct, list or map in the Atlas that holds what the circuit doesn't read. Exp7 is stricter than official Verse about failing first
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
pub const VERSION: u32 = 13;
/// Bound on the Atlas parts a circuit owns and the shared write functions it lists.
pub const MAX_GRANTS: usize = 256;

/// A loaded circuit: what loads (its modules' members by their names `M.F`, and the other circuits' members it reaches,
/// `/circuit/M.F`), what is left out, and its own `<internal>` members.
pub struct Circuit { pub decls: Vec<Decl>, pub invalid: Vec<Invalid>, pub internal: Vec<String> }

/// Another circuit a request carries: its name, its text, the Atlas parts its app owns and the shared write functions
/// it lists.
#[derive(Clone, Debug)]
pub struct Lib { pub name: String, pub src: String, pub owns: Vec<String>, pub listed: Vec<String> }

/// Loads a circuit that uses no other circuit's modules, owns no part of the Atlas and lists no write function.
pub fn load(src: &str) -> Circuit { load_app(src, &[], &[], &[]) }

/// Loads a circuit with the circuits its `using { /circuit/Module }` lines name, none of them owning a part of the Atlas
/// or listing a write function.
pub fn load_with(src: &str, libs: &[(String, String)]) -> Circuit {
    let libs: Vec<Lib> = libs.iter().map(|(n, s)| Lib { name: n.clone(), src: s.clone(), owns: Vec::new(), listed: Vec::new() }).collect();
    load_app(src, &[], &[], &libs)
}

/// Loads a circuit (phase A1, apps in the atlas): `owns` the Atlas parts its app owns, `listed` the other circuits'
/// shared write functions it may call, `libs` the circuits its `using { /circuit/Module }` lines name, each with its own
/// parts and list. Every declaration that parses, links and passes the checks loads; the rest are listed, and only they
/// are left out.
pub fn load_app(src: &str, owns: &[String], listed: &[String], libs: &[Lib]) -> Circuit {
    let files: Vec<(String, parse::File)> = libs.iter().map(|l| (l.name.clone(), parse::parse_file(&l.src))).collect();
    let grants = check::Grants { owns: owns.to_vec(), listed: listed.to_vec(), libs: libs.iter().map(|l| (l.name.clone(), l.owns.clone(), l.listed.clone())).collect() };
    let module::Linked { decls, mut bad, internal } = module::link(parse::parse_file(src), &files);
    let decls = check::check(decls, &mut bad, &grants);
    Circuit { decls, invalid: bad, internal }
}

fn is_id(n: &str) -> bool {
    n.as_bytes().first().map_or(false, |c| c.is_ascii_alphabetic()) && n.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_') && !lex::KEYWORDS.contains(&n)
}
/// `/circuit/M.F`: a write function another circuit shares, as a list names it.
fn is_shared(n: &str) -> bool {
    match n.strip_prefix('/').and_then(|r| r.split_once('/')) {
        Some((c, mf)) => is_id(c) && matches!(mf.split_once('.'), Some((m, f)) if is_id(m) && is_id(f)),
        None => false,
    }
}
/// A request's list of parts or write functions: every item a text that `ok` accepts, at most `MAX_GRANTS`.
fn grant_list(v: Option<&Val>, what: &str, ok: fn(&str) -> bool) -> Result<Vec<String>, String> {
    let l = match v { Some(Val::List(l)) => l, _ => return Err(format!("the request has no {}", what)) };
    if l.len() > MAX_GRANTS { return Err(format!("{} holds more than {}", what, MAX_GRANTS)); }
    let mut out: Vec<String> = Vec::new();
    for x in l {
        match x {
            Val::Str(s) if ok(s) && !out.contains(s) => out.push(s.clone()),
            Val::Str(s) if ok(s) => return Err(format!("{} names {} twice", what, s)),
            _ => return Err(format!("{} holds something that isn't {}", what, if what.ends_with("owns") { "a part's name" } else { "/circuit/Module.Function" })),
        }
    }
    Ok(out)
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
        kv(out, "path"); json::string(&o.path.join("/"), out);
        // a drop (an option field emptied, phase O1) carries no value
        if o.op != "drop" { out.push(','); kv(out, "value"); json::write(&o.value, out); }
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

/// One request, one answer. Every request carries `src`; `owns`, the Atlas parts its app owns (`[]` for none); `listed`,
/// the other circuits' shared write functions it may call, as `/circuit/Module.Function` (`[]` for none), each at most
/// 256 and none twice; and `libs`, the other circuits its `using` lines may name (`{"name": {"src", "owns", "listed"}}`,
/// at most 16, each at most 1 MiB; `{}` when it uses none). Requests:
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
    let owns = match grant_list(r.get("owns"), "owns", is_id) { Ok(l) => l, Err(w) => return refused(&w) };
    let listed = match grant_list(r.get("listed"), "listed", is_shared) { Ok(l) => l, Err(w) => return refused(&w) };
    let libs = match r.get("libs") { Some(Val::Rec(l)) => l, _ => return refused("the request has no libs") };
    if libs.len() > module::MAX_LIBS { return refused("the request carries more than 16 libs"); }
    let mut lv: Vec<Lib> = Vec::new();
    for (n, v) in libs.iter() {
        if !is_id(n) { return refused("a lib's name is a letter, then letters, digits and _"); }
        if !matches!(v, Val::Rec(_)) { return refused("a lib is {src, owns, listed}"); }
        let src = match v.get("src") { Some(Val::Str(s)) if s.len() <= MAX_SRC => s.clone(), Some(Val::Str(_)) => return refused("a lib is larger than 1 MiB"), _ => return refused("a lib has no src") };
        let o = match grant_list(v.get("owns"), &format!("lib {}'s owns", n), is_id) { Ok(l) => l, Err(w) => return refused(&w) };
        let l = match grant_list(v.get("listed"), &format!("lib {}'s listed", n), is_shared) { Ok(l) => l, Err(w) => return refused(&w) };
        lv.push(Lib { name: n.clone(), src, owns: o, listed: l });
    }
    let c = load_app(&src, &owns, &listed, &lv);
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
