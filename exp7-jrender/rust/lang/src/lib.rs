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
pub mod plan;
pub mod planning;
pub mod schedule;
pub mod task;
pub mod types;

use eval::{Fail, OutOp, RuleOut};
use json::Val;
use parse::{Decl, Invalid};
use types::Ty;
use std::rc::Rc;

/// Bounds on what one request may carry.
pub const MAX_SRC: usize = 1 << 20;
pub const MAX_REQUEST: usize = 64 << 20;
pub const VERSION: u32 = 15;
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
    for x in l.iter() {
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
/// Resident circuits (runtime upgrade phase 3): `{"op":"open", src, owns, listed, libs}` -> `{"result":"done","invalid","handle"}`
/// loads it once; then, with no src, `{"op":"atlas_open","handle","atlas"}` keeps an Atlas with it,
/// `{"op":"score_open","handle","name","args"[,"atlas"]}` and `{"op":"fire_open","handle","event","args"[,"atlas"]}` answer as
/// score and fire do (against the kept Atlas when the request carries none), `{"op":"score_cols","handle","name","names","rows"[,"atlas"]}`
/// scores once per row from the column buffer (float64s, column after column) into the value buffer
/// (`{"result":"done","rows","failed":[{i,failure}],"failed_tasks":[{i,failure}]}`), and `{"op":"close","handle"}`. A
/// handle that is not open answers `failed` with code `HANDLE`.
/// Resident atlas (follow-up step 1, exp7 1.8.185): `"keep":true` on a `fire_open`, `score_open` or `score_cols` that carries
/// an atlas keeps that atlas afterwards (moved, not copied; nothing is kept when the request is refused or the handle went);
/// `{"op":"atlas_patch","handle","ops":[{op,path[,value]}]}` applies set, delta, add, remove, drop (as Exp7Lang.apply does)
/// and put (the value now at a path, or none for a key that is gone) to the kept atlas, each op that doesn't fit left out
/// alone (`{"result":"done","applied","left":[{i,detail}]}`); `{"op":"atlas_get","handle"}` gives the kept atlas back.
pub fn handle(req: &str) -> String {
    let mut r = match json::parse(req) { Some(v @ Val::Rec(_)) => v, _ => return refused("the request isn't a JSON object") };
    let op = match r.get("op") { Some(Val::Str(s)) => s.clone(), _ => return refused("the request has no op") };
    // host jobs (task::host): the request's answers in, the jobs still wanted out as "needs"
    let host = match r.get("host") { None => None, Some(v @ Val::Rec(_)) => Some(v.clone()), Some(_) => return refused("host is an object of job answers") };
    task::host_begin(host);
    let ans = handle_op(op, &mut r);
    let needs = task::host_end();
    if needs.is_empty() || !ans.ends_with('}') { return ans; }
    let mut out = ans; out.pop(); out.push_str(",\"needs\":");
    json::write(&json::list(needs.into_iter().map(Val::Str).collect()), &mut out); out.push('}');
    out
}
fn handle_op(op: String, r: &mut Val) -> String {
    if let Some(ans) = handle_resident(&op, r) { return ans; }
    let text = |k: &str| match r.get(k) { Some(Val::Str(s)) => Some(s.clone()), _ => None };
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
        "open" => {
            out.push_str("{\"result\":\"done\",\"invalid\":"); invalid_json(&c.invalid, &mut out);
            let h = open(c);
            out.push_str(",\"handle\":"); json::num(h as f64, &mut out); out.push('}');
        }
        "check" => {
            out.push_str("{\"result\":\"done\",\"decls\":[");
            for (i, d) in c.decls.iter().enumerate() {
                if i > 0 { out.push(','); }
                let names = |l: &[String]| json::list(l.iter().map(|p| Val::Str(p.clone())).collect());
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
        _ => return refused("op is check, fire, score, open, atlas_open, atlas_patch, atlas_get, score_open, fire_open, score_cols or close"),
    }
    out
}


// ---------- resident circuits (runtime upgrade phase 3, exp7 1.8.183) ----------
// A circuit parsed, linked and checked once and kept in the module's linear memory under a handle, with an Atlas of its
// own loaded once, so a score or a fire no longer carries and re-checks the whole text (what phase 0 measured as most of
// a Budget save). At most MAX_RESIDENT at once: opening one more closes the one used longest ago, and a request naming a
// handle that is gone is refused (HANDLE), so the host opens it again. Every request still answers alone.

/// Bound on resident circuits.
pub const MAX_RESIDENT: usize = 64;
struct Resident { id: u32, c: Circuit, atlas: Val, used: u64 }
#[derive(Default)]
struct Residents { l: Vec<Resident>, next: u32, clock: u64 }
thread_local! {
    static RES: std::cell::RefCell<Residents> = std::cell::RefCell::new(Residents::default());
    static COLS: std::cell::RefCell<Vec<f64>> = std::cell::RefCell::new(Vec::new());
    static VALS: std::cell::RefCell<Vec<f64>> = std::cell::RefCell::new(Vec::new());
}
/// Keeps a loaded circuit resident; gives its handle (never 0).
pub fn open(c: Circuit) -> u32 {
    RES.with(|r| {
        let mut r = r.borrow_mut();
        if r.l.len() >= MAX_RESIDENT { let (i, _) = r.l.iter().enumerate().min_by_key(|(_, x)| x.used).expect("full"); r.l.remove(i); }
        r.next = r.next.wrapping_add(1).max(1); r.clock += 1;
        let (id, used) = (r.next, r.clock);
        r.l.push(Resident { id, c, atlas: Val::Null, used });
        id
    })
}
/// Lets a resident circuit go; false when the handle is not open.
pub fn close(h: u32) -> bool { RES.with(|r| { let mut r = r.borrow_mut(); let n = r.l.len(); r.l.retain(|x| x.id != h); r.l.len() < n }) }
/// How many circuits are resident.
pub fn resident() -> usize { RES.with(|r| r.borrow().l.len()) }
fn with_resident<T>(h: u32, f: impl FnOnce(&mut Resident) -> T) -> Option<T> {
    RES.with(|r| { let mut r = r.borrow_mut(); r.clock += 1; let t = r.clock; r.l.iter_mut().find(|x| x.id == h).map(|x| { x.used = t; f(x) }) })
}
/// The column buffer for the next score_cols request: n float64s, column after column.
pub fn cols_buffer(n: usize) -> *mut f64 { COLS.with(|c| { let mut c = c.borrow_mut(); c.clear(); c.resize(n, 0.0); c.as_mut_ptr() }) }
/// Writes columns into the column buffer (what the WebAssembly host does through cols_buffer's pointer).
pub fn set_cols(v: &[f64]) { COLS.with(|c| { let mut c = c.borrow_mut(); c.clear(); c.extend_from_slice(v); }) }
/// The last score_cols request's values, one float64 per row (NaN where a row failed).
pub fn vals() -> Vec<f64> { VALS.with(|v| v.borrow().clone()) }
pub fn vals_ptr() -> *const f64 { VALS.with(|v| v.borrow().as_ptr()) }
/// A number a score gave as a float64: an int, a float or a rational; anything else is not a number.
fn as_f64(v: &Val) -> Option<f64> { match v { Val::Int(i) => Some(*i as f64), Val::Float(f) => Some(*f), Val::Rat(n, d) => Some(*n as f64 / *d as f64), _ => None } }
/// Scores function name once per row: names[k] takes cols[k * rows + i]. Gives each row's value (NaN where it failed),
/// the rows that failed with their failure, and the tasks that failed alone with their row.
pub fn score_cols(c: &Circuit, atlas: &Val, name: &str, names: &[String], cols: &[f64], rows: usize) -> (Vec<f64>, Vec<(usize, Fail)>, Vec<(usize, Fail)>) {
    let (mut out, mut bad, mut tasks) = (Vec::with_capacity(rows), Vec::new(), Vec::new());
    for i in 0..rows {
        let mut a = json::Rec::new();
        for (k, n) in names.iter().enumerate() { a.insert(n.clone(), Val::Float(cols[k * rows + i])); }
        match score_tasks(c, name, &Val::Rec(a), atlas) {
            (Ok(v), failed) => {
                match as_f64(&v) { Some(f) => out.push(f), None => { out.push(f64::NAN); bad.push((i, Fail { code: "NUMBER", pos: lex::Pos::default(), detail: format!("{} gave {}, not a number", name, v.kind()), hard: true })); } }
                for f in failed { tasks.push((i, f)); }
            }
            (Err(f), _) => { out.push(f64::NAN); bad.push((i, f)); }
        }
    }
    (out, bad, tasks)
}
fn rows_json(l: &[(usize, Fail)], out: &mut String) {
    out.push('[');
    for (j, (i, f)) in l.iter().enumerate() { if j > 0 { out.push(','); } out.push('{'); kv(out, "i"); json::num(*i as f64, out); out.push(','); kv(out, "failure"); fail_json(f, out); out.push('}'); }
    out.push(']');
}
/// The resident requests (no src): atlas, score, fire, score_cols, close. None for any other op.
fn handle_resident(op: &str, rm: &mut Val) -> Option<String> {
    let ans = handle_resident_ro(op, rm)?;
    keep_atlas(op, rm, &ans);
    Some(ans)
}
fn handle_resident_ro(op: &str, r: &Val) -> Option<String> {
    let h = match op { "atlas_open" | "atlas_patch" | "atlas_get" | "score_open" | "fire_open" | "score_cols" | "close" => match r.get("handle") { Some(Val::Float(f)) if *f >= 1.0 && *f <= u32::MAX as f64 && f.fract() == 0.0 => *f as u32, _ => return Some(refused("the request has no handle")) }, _ => return None };
    let text = |k: &str| match r.get(k) { Some(Val::Str(s)) => Some(s.clone()), _ => None };
    let gone = || { let mut out = String::from("{\"result\":\"failed\",\"failure\":"); fail_json(&Fail { code: "HANDLE", pos: lex::Pos::default(), detail: format!("circuit {} is not resident", h), hard: true }, &mut out); out.push('}'); out };
    let mut out = String::new();
    match op {
        "close" => { if !close(h) { return Some(gone()); } out.push_str("{\"result\":\"done\"}"); }
        "atlas_open" => {
            if r.get("atlas").is_none() { return Some(refused("atlas_open needs an atlas")); }
            // the atlas moves into the resident circuit after the answer (keep_atlas), without a copy
            if with_resident(h, |_| ()).is_none() { return Some(gone()); }
            out.push_str("{\"result\":\"done\"}");
        }
        "atlas_patch" => {
            let ops = match r.get("ops") { Some(Val::List(l)) => l, _ => return Some(refused("atlas_patch needs ops, a list")) };
            if ops.len() > MAX_PATCH { return Some(refused("atlas_patch takes at most 4096 ops")); }
            let left = with_resident(h, |x| patch(&mut x.atlas, ops));
            let left = match left { None => return Some(gone()), Some(l) => l };
            out.push_str("{\"result\":\"done\",\"applied\":"); json::num((ops.len() - left.len()) as f64, &mut out); out.push_str(",\"left\":[");
            for (j, (i, d)) in left.iter().enumerate() {
                if j > 0 { out.push(','); }
                out.push('{'); kv(&mut out, "i"); json::num(*i as f64, &mut out); out.push(','); kv(&mut out, "detail"); json::string(d, &mut out); out.push('}');
            }
            out.push_str("]}");
        }
        "atlas_get" => {
            let s = with_resident(h, |x| json::to_string(&x.atlas));
            match s { None => return Some(gone()), Some(s) => { out.push_str("{\"result\":\"done\",\"atlas\":"); out.push_str(if s.is_empty() { "null" } else { &s }); out.push('}'); } }
        }
        "score_open" => {
            let name = match text("name") { Some(s) => s, None => return Some(refused("score needs a name")) };
            let args = match r.get("args") { Some(a) => a, None => return Some(refused("score needs args")) };
            let ans = with_resident(h, |x| score_tasks(&x.c, &name, args, r.get("atlas").unwrap_or(&x.atlas)));
            match ans {
                None => return Some(gone()),
                Some((Ok(v), failed)) => { out.push_str("{\"result\":\"done\",\"value\":"); json::write(&v, &mut out); out.push_str(",\"failed_tasks\":"); fails_json(&failed, &mut out); out.push('}'); }
                Some((Err(f), _)) => { out.push_str("{\"result\":\"failed\",\"failure\":"); fail_json(&f, &mut out); out.push('}'); }
            }
        }
        "fire_open" => {
            let event = match text("event") { Some(s) => s, None => return Some(refused("fire needs an event")) };
            let args = match r.get("args") { Some(a) => a, None => return Some(refused("fire needs args")) };
            let ans = with_resident(h, |x| { let mut s = String::new(); invalid_json(&x.c.invalid, &mut s); (s, fire(&x.c, &event, args, r.get("atlas").unwrap_or(&x.atlas))) });
            let (inv, rules) = match ans { None => return Some(gone()), Some(a) => a };
            out.push_str("{\"result\":\"done\",\"invalid\":"); out.push_str(&inv); out.push_str(",\"rules\":[");
            for (i, (line, ro)) in rules.iter().enumerate() {
                if i > 0 { out.push(','); }
                out.push('{'); kv(&mut out, "line"); json::num(*line as f64, &mut out); out.push(',');
                match ro {
                    RuleOut::Done(ops, failed) => { out.push_str("\"result\":\"done\",\"ops\":"); ops_json(ops, &mut out); out.push_str(",\"failed_tasks\":"); fails_json(failed, &mut out); }
                    RuleOut::Failed(f) => { out.push_str("\"result\":\"failed\",\"failure\":"); fail_json(f, &mut out); }
                }
                out.push('}');
            }
            out.push_str("]}");
        }
        "score_cols" => {
            let name = match text("name") { Some(s) => s, None => return Some(refused("score_cols needs a name")) };
            let names: Vec<String> = match r.get("names") { Some(Val::List(l)) if l.iter().all(|x| matches!(x, Val::Str(_))) => l.iter().filter_map(|x| match x { Val::Str(s) => Some(s.clone()), _ => None }).collect(), _ => return Some(refused("score_cols needs names, a list of texts")) };
            let rows = match r.get("rows") { Some(Val::Float(f)) if *f >= 0.0 && f.fract() == 0.0 => *f as usize, _ => return Some(refused("score_cols needs rows")) };
            let cols = COLS.with(|c| c.borrow().clone());
            if cols.len() != names.len() * rows { return Some(refused("the column buffer does not hold rows values for each name")); }
            let ans = with_resident(h, |x| score_cols(&x.c, r.get("atlas").unwrap_or(&x.atlas), &name, &names, &cols, rows));
            let (v, bad, tasks) = match ans { None => return Some(gone()), Some(a) => a };
            VALS.with(|x| *x.borrow_mut() = v);
            out.push_str("{\"result\":\"done\",\"rows\":"); json::num(rows as f64, &mut out);
            out.push_str(",\"failed\":"); rows_json(&bad, &mut out); out.push_str(",\"failed_tasks\":"); rows_json(&tasks, &mut out); out.push('}');
        }
        _ => return None,
    }
    Some(out)
}

// ---------- resident atlas: kept, patched, read back (Step 1 of the follow-up, exp7 1.8.185) ----------
// A host keeps its atlas in circuit-wasm once (atlas_open, or "keep":true on a fire_open, score_open or score_cols that carries
// the atlas: the request's own copy moves in, nothing is parsed twice) and then sends only what changed: the circuit's own
// ops (set, delta, add, remove, drop), applied as Exp7Lang.apply applies them to a plain atlas, or put (a path and the value
// that is there now, or no value for a key that is gone), for a host whose store applies ops its own way. Each op that
// doesn't fit is left out alone and listed; the others still apply. atlas_get gives the kept atlas back (tests, checks).

/// Bound on the ops of one atlas_patch.
pub const MAX_PATCH: usize = 4096;

fn keep_atlas(op: &str, rm: &mut Val, ans: &str) {
    let wants = op == "atlas_open" || matches!(rm.get("keep"), Some(Val::Bool(true)));
    // kept unless the request itself was refused (REQUEST) or the handle went (HANDLE): a score that fails still read the atlas
    let refused = ans.starts_with("{\"result\":\"failed\"") && (ans.contains("\"code\":\"REQUEST\"") || ans.contains("\"code\":\"HANDLE\""));
    if !wants || refused { return; }
    let h = match rm.get("handle") { Some(Val::Float(f)) => *f as u32, _ => return };
    let a = match rm { Val::Rec(r) => r.take("atlas"), _ => None };
    if let Some(a) = a { with_resident(h, |x| x.atlas = a); }
}

fn num_of(v: &Val) -> Option<f64> { match v { Val::Int(i) => Some(*i as f64), Val::Float(f) => Some(*f), _ => None } }
/// equal as the host's same() sees two JSON values: records by their keys in any order, lists in order, numbers by value
pub fn same_val(a: &Val, b: &Val) -> bool {
    match (a, b) {
        (Val::Rec(x), Val::Rec(y)) => x.len() == y.len() && x.iter().all(|(k, v)| y.get(k).map_or(false, |w| same_val(v, w))),
        (Val::List(x), Val::List(y)) => x.len() == y.len() && x.iter().zip(y.iter()).all(|(p, q)| same_val(p, q)),
        _ => match (num_of(a), num_of(b)) { (Some(p), Some(q)) => p == q, (None, None) => a == b, _ => false },
    }
}

/// One op on a plain atlas, as Exp7Lang.apply does it; Err(why) when it doesn't fit (left out, the atlas unchanged).
pub fn patch_one(atlas: &mut Val, op: &str, path: &str, value: Option<&Val>) -> Result<(), String> {
    let keys: Vec<&str> = path.split('/').collect();
    let (last, head) = keys.split_last().expect("split gives one");
    let mut at = atlas;
    for (i, k) in head.iter().enumerate() {
        let next = match at {
            Val::Rec(r) => r.get_mut(k),
            Val::List(l) => match json::index_of(k) { Some(j) if j < l.len() => Some(&mut Rc::make_mut(l)[j]), _ => None },
            _ => None,
        };
        at = match next { Some(v @ (Val::Rec(_) | Val::List(_))) => v, _ => return Err(format!("{} left out: {} is no longer there", op, keys[..=i].join("/"))) };
    }
    let (op, value) = match (op, value) { ("put", Some(v)) => ("set", Some(v)), ("put", None) => ("drop", None), o => o };
    match op {
        "set" => {
            let v = match value { Some(v) => v.clone(), None => return Err("set left out: it has no value".into()) };
            match at {
                Val::Rec(r) => { r.insert(last.to_string(), v); Ok(()) }
                Val::List(l) => match json::index_of(last) { Some(j) if j < l.len() => { Rc::make_mut(l)[j] = v; Ok(()) } _ => Err(format!("set left out: {} is past the end of its list", path)) },
                _ => unreachable!(),
            }
        }
        "drop" => match at { Val::Rec(r) => { r.remove(last); Ok(()) } _ => Err(format!("drop left out: {} is in a list", path)) },
        "delta" => {
            let by = match value.and_then(num_of) { Some(n) => n, None => return Err("delta left out: it has no number".into()) };
            let cur = match at { Val::Rec(r) => r.get_mut(last), Val::List(l) => match json::index_of(last) { Some(j) if j < l.len() => Some(&mut Rc::make_mut(l)[j]), _ => None }, _ => None };
            match cur { Some(c) => match num_of(c) { Some(n) => { *c = Val::Float(n + by); Ok(()) } None => Err("delta left out: the value is no longer a number".into()) }, None => Err("delta left out: the value is no longer a number".into()) }
        }
        "add" | "remove" => {
            let v = match value { Some(v) => v, None => return Err(format!("{} left out: it has no value", op)) };
            let cur = match at { Val::Rec(r) => r.get_mut(last), Val::List(l) => match json::index_of(last) { Some(j) if j < l.len() => Some(&mut Rc::make_mut(l)[j]), _ => None }, _ => None };
            let l = match cur { Some(Val::List(l)) => l, _ => return Err(format!("{} left out: the value is no longer a list", op)) };
            let j = l.iter().position(|x| same_val(x, v));
            if op == "add" && j.is_none() { Rc::make_mut(l).push(v.clone()); }
            if op == "remove" { if let Some(j) = j { Rc::make_mut(l).remove(j); } }
            Ok(())
        }
        o => Err(format!("{} is not an op (set, delta, add, remove, drop or put)", o)),
    }
}

/// Applies each op in order; gives the ones left out, each with why.
pub fn patch(atlas: &mut Val, ops: &[Val]) -> Vec<(usize, String)> {
    let mut left = Vec::new();
    for (i, o) in ops.iter().enumerate() {
        let (op, path) = match (o.get("op"), o.get("path")) { (Some(Val::Str(a)), Some(Val::Str(b))) if !b.is_empty() => (a.as_str(), b.as_str()), _ => { left.push((i, "an op is {op, path[, value]}".to_string())); continue; } };
        if let Err(e) = patch_one(atlas, op, path, o.get("value")) { left.push((i, e)); }
    }
    left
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
    /// A buffer of n float64s for the next score_cols request's columns (0 when n is over the bound).
    #[no_mangle]
    pub extern "C" fn circuit_cols(n: u32) -> *mut f64 { if n as usize * 8 > super::MAX_REQUEST { return core::ptr::null_mut(); } super::cols_buffer(n as usize) }
    /// The last score_cols request's values: one float64 per row.
    #[no_mangle]
    pub extern "C" fn circuit_vals() -> *const f64 { super::vals_ptr() }
}
