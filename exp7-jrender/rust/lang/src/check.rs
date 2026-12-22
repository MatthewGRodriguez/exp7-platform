//! Checker. Runs when a circuit loads, declaration by declaration; a declaration that fails a check is left out and
//! the rest load. It checks, as Verse does:
//!
//! - Types. Every value has a type known at load (see `types`): parameters and results are declared, a name bound with
//!   `:=` takes its value's type, and every step is checked against the types it is given. `int` and `float` are kept
//!   apart (`1` is an int, `1.0` a float); only `*` mixes them, giving a float. Dividing two ints gives a rational and
//!   can fail. A struct is built with every field given; an enum's values are `name.Value`. The Atlas has the shape of
//!   the struct named `atlas`.
//! - Effects. Every function says what it may do to the Atlas with exactly one of `<computes>` (it doesn't touch the
//!   Atlas), `<reads>` (it reads `Atlas` paths) or `<transacts>` (it reads them and changes them with `set`), and
//!   `<decides>` when it can fail. A var of the function's own may be changed with `set` whatever its effect. Exp7 has
//!   no implied effect: a function with none of the three is left out. A function may only call functions whose effect
//!   is the same as its own or smaller (computes < reads < transacts).
//! - Failure. A step that can fail may only be used inside a failure context, so a failure never travels out of a place
//!   that isn't marked as able to fail. Failure contexts: a `<decides>` function's body, an `if (...)` condition, a
//!   `for (...)` or `first (...)` filter, the operand of `not`, the left side of `or` and `option{}`. Everything nested
//!   in a context is inside it. A function without `<decides>` is not a context: it can't fail on data.
//! - Named parameters (`?N:t`). Every one is given at every call, once, after the positional arguments; none has a
//!   default value.
//! - Subscriptions (`Event.Subscribe(Handler)`). The handler is a `<transacts>` function in this circuit whose
//!   parameters a request can give (JSON: no option, tuple or rational).
//! - State. `set` changes a name bound with `var`, a part of one, or a place in the Atlas; never a parameter or a name
//!   bound with `:=`. Changing a part at an index (`set X[K] = V`) and anything in the Atlas can fail.
//! - Control flow. `break` is inside a loop and `return` inside a function, and neither leaves a failure context (a
//!   condition, `option`, `or`, `not`) or a `defer`; `break` doesn't leave a `for` or `first` either. Nothing follows a
//!   `break` or `return` in its block. Every `loop` has a `break` or a `return` in it, and more than `break`; one with
//!   no `break` of its own never ends where it stands, so it fits wherever a value is wanted. A `defer` holds at least
//!   one statement and nothing in it can fail. A `case` matches an int, a string, a logic value or an enum, each
//!   pattern once, `_` last and only when the other patterns leave a value unmatched; a `case` that doesn't match every
//!   value can fail.
//!
//! - Concurrency (phase V6). A function marked `<suspends>` (never with `<decides>`) may suspend: `Sleep(Seconds)`, a call
//!   to a `<suspends>` function, `T.Await()`, `sync`, `race`, `rush` and `branch`; no other function may. It suspends
//!   only where a whole value stands (a statement, a value bound, returned or given to a var with `set`, an arm, or the
//!   bodies of the `if`, `for`, `loop`, `case` and block standing there), never inside a larger expression, a failure
//!   context or a defer. `sync`, `race` and `rush` have two arms or more, each an expression that suspends; a `branch`
//!   holds something that suspends. Neither `break` nor `return` leaves an arm or a branch, and `set` there changes no
//!   name from outside it. `spawn{ F(X) }` is one call to a `<suspends>` function, from any function but never in a
//!   failure context or a defer; it gives `task(t)`, and `T.Await()` gives the `t`.
//!
//! Messages say what is wrong and nothing more.

use crate::lex::{Pos, KEYWORDS};
use crate::parse::{Bin, Cmp, Conc, Decl, Expr, Gen, Invalid, IPart, Pat, Root, Seg, SetOp, Stmt};
use crate::types::{fits, join, settle, Ty, Types, TYPE_NAMES};

/// Built-in functions: name, number of arguments, whether it can fail (called with brackets). Verse's own names where
/// Verse has the function (`Min`, `Max`, `Abs`, `Floor`, `Ceil`, `Round`, `Int`, `ToString`); Exp7's library
/// functions are named the Verse way (`Clamp01`, `Sum`, `Keys`, and from language 15 the calendar's `Day`, `DayText`,
/// `Weekday`, `MonthDay` and `MonthLength`, and from Exp7 1.8.217 the planners `RunPlan` and `FindSchedule`, see `planning`).
pub const BUILTINS: &[(&str, usize, bool)] = &[
    ("Min", 2, false), ("Max", 2, false), ("Abs", 1, false), ("Clamp01", 1, false), ("Sum", 1, false), ("Keys", 1, false),
    ("ToString", 1, false), ("Sleep", 1, false), ("HostFloats", 1, false), ("HostInts", 1, false),
    ("Weekday", 1, false), ("MonthDay", 1, false), ("MonthLength", 1, false),
    ("Floor", 1, true), ("Ceil", 1, true), ("Round", 1, true), ("Int", 1, true),
    ("Day", 1, true), ("DayText", 1, true),
    ("RunPlan", 3, true), ("FindSchedule", 4, true),
    // Bitwise and bit-vector operations on 64-bit ints (runtime upgrade phase 1, for combinational-logic circuits). Verse
    // has none, so they are Exp7 library functions named the Verse way. A shift by a count outside 0 to 63 fails, so the
    // shifts are called with brackets.
    ("BitAnd", 2, false), ("BitOr", 2, false), ("BitXor", 2, false), ("BitNot", 1, false), ("PopCount", 1, false),
    ("ShiftLeft", 2, true), ("ShiftRight", 2, true), ("ShiftRightLogical", 2, true),
];

/// A built-in's result for arguments of these types, or what is wrong.
pub fn builtin_ty(name: &str, a: &[Ty], types: &Types) -> Result<Ty, String> {
    let num = |t: &Ty| matches!(t, Ty::Int | Ty::Float | Ty::Empty);
    let bad = || Err(format!("{} can't take {}", name, a.iter().map(|t| t.show()).collect::<Vec<_>>().join(" and ")));
    match name {
        "Min" | "Max" => match join(&a[0], &a[1]) { Some(t @ (Ty::Int | Ty::Float)) => Ok(t), _ => bad() },
        "Abs" => if num(&a[0]) { Ok(a[0].clone()) } else { bad() },
        "Clamp01" => if fits(&a[0], &Ty::Float) { Ok(Ty::Float) } else { bad() },
        "Sum" => match &a[0] {
            Ty::List(x) if fits(x, &Ty::Int) => Ok(Ty::Int),
            Ty::List(x) if fits(x, &Ty::Float) => Ok(Ty::Float),
            _ => bad(),
        },
        "Keys" => if matches!(a[0], Ty::Map(_) | Ty::Empty) { Ok(Ty::List(Box::new(Ty::Str))) } else { bad() },
        "ToString" => if matches!(a[0], Ty::Int | Ty::Float | Ty::Str | Ty::Empty) { Ok(Ty::Str) } else { bad() },
        "Floor" | "Ceil" => if matches!(a[0], Ty::Float | Ty::Rat | Ty::Empty) { Ok(Ty::Int) } else { bad() },
        "Round" | "Int" => if fits(&a[0], &Ty::Float) { Ok(Ty::Int) } else { bad() },
        "Sleep" => if fits(&a[0], &Ty::Float) { Ok(Ty::Void) } else { bad() },
        "Day" => if fits(&a[0], &Ty::Str) { Ok(Ty::Int) } else { bad() },
        "DayText" => if fits(&a[0], &Ty::Int) { Ok(Ty::Str) } else { bad() },
        "Weekday" | "MonthDay" | "MonthLength" => if fits(&a[0], &Ty::Int) { Ok(Ty::Int) } else { bad() },
        // host jobs (1.8.185, follow-up step 2): what the page answers for the job named, awaited like Sleep (see task::host)
        "HostFloats" => if fits(&a[0], &Ty::Str) { Ok(Ty::List(Box::new(Ty::Float))) } else { bad() },
        "HostInts" => if fits(&a[0], &Ty::Str) { Ok(Ty::List(Box::new(Ty::Int))) } else { bad() },
        "BitAnd" | "BitOr" | "BitXor" | "ShiftLeft" | "ShiftRight" | "ShiftRightLogical" =>
            if fits(&a[0], &Ty::Int) && fits(&a[1], &Ty::Int) { Ok(Ty::Int) } else { bad() },
        "RunPlan" | "FindSchedule" => crate::planning::ty(name, a, types),
        "BitNot" | "PopCount" => if fits(&a[0], &Ty::Int) { Ok(Ty::Int) } else { bad() },
        _ => bad(),
    }
}

/// What `a op b` gives, or None.
pub fn arith_ty(op: Bin, a: &Ty, b: &Ty) -> Option<Ty> {
    let (a, b) = match (a, b) { (Ty::Empty, x) | (x, Ty::Empty) => (x, x), _ => (a, b) };
    match (op, a, b) {
        (Bin::Add, Ty::Str, Ty::Str) => Some(Ty::Str),
        (Bin::Add, Ty::List(_), Ty::List(_)) => join(a, b),
        (Bin::Add | Bin::Sub | Bin::Mul, Ty::Int, Ty::Int) => Some(Ty::Int),
        (Bin::Add | Bin::Sub | Bin::Mul | Bin::Div, Ty::Float, Ty::Float) => Some(Ty::Float),
        (Bin::Mul, Ty::Int, Ty::Float) | (Bin::Mul, Ty::Float, Ty::Int) => Some(Ty::Float),
        (Bin::Div, Ty::Int, Ty::Int) => Some(Ty::Rat),
        _ => None,
    }
}

fn op_text(op: Bin) -> &'static str { match op { Bin::Add => "+", Bin::Sub => "-", Bin::Mul => "*", Bin::Div => "/" } }

/// Dividing by this can fail: any int, and a float other than a nonzero float written in the code.
fn div_fails(b: &Expr) -> bool { !matches!(b, Expr::Float(x) if *x != 0.0) }

/// What a function may do to the atlas, smallest first.
#[derive(Clone, Copy, Debug, PartialEq, PartialOrd)]
pub enum Heap { Computes, Reads, Transacts }

impl Heap {
    pub fn name(self) -> &'static str { match self { Heap::Computes => "computes", Heap::Reads => "reads", Heap::Transacts => "transacts" } }
}

/// Effects Verse has that Exp7 doesn't allow.
const REFUSED_EFFECTS: &[&str] = &["writes", "allocates", "converges", "predicts"];

/// Whether a function's effects (already checked with `effects`) include `<suspends>`.
pub fn suspends(l: &[(String, Pos)]) -> bool { l.iter().any(|e| e.0 == "suspends") }

/// A function's effects: its heap effect and whether it can fail; or why they are refused. `<suspends>` (see
/// `suspends`) never goes with `<decides>`, as in Verse.
pub fn effects(name: &str, l: &[(String, Pos)], at: Pos) -> Result<(Heap, bool), (Pos, String)> {
    let mut heap: Option<(Heap, Pos)> = None;
    let mut decides = false;
    for (i, (e, p)) in l.iter().enumerate() {
        if l[..i].iter().any(|(x, _)| x == e) { return Err((*p, format!("<{}> is given twice", e))); }
        let h = match e.as_str() {
            "computes" => Heap::Computes, "reads" => Heap::Reads, "transacts" => Heap::Transacts,
            "decides" => { decides = true; continue; }
            "suspends" => continue,
            x if REFUSED_EFFECTS.contains(&x) => return Err((*p, format!("<{}> isn't an Exp7 effect", x))),
            x => return Err((*p, format!("there is no effect <{}>", x))),
        };
        if let Some((o, _)) = heap { return Err((*p, format!("{} is <{}> and <{}>", name, o.name(), h.name()))); }
        heap = Some((h, *p));
    }
    if decides && suspends(l) { return Err((at, format!("{} is <suspends> and <decides>", name))); }
    match heap { Some((h, _)) => Ok((h, decides)), None => Err((at, format!("{} has no <computes>, <reads> or <transacts>", name))) }
}

#[derive(Clone, Debug)]
pub struct FnSig { pub name: String, pub params: Vec<Ty>, pub named: Vec<(String, Ty)>, pub result: Ty, pub fails: bool, pub heap: Heap, pub suspends: bool }

pub fn builtin(name: &str) -> Option<(usize, bool)> { BUILTINS.iter().find(|b| b.0 == name).map(|b| (b.1, b.2)) }

fn invalid(d: &Decl, code: &'static str, pos: Pos, detail: String) -> Invalid { Invalid { code, pos, detail, kind: d.kind().into(), name: d.name().into() } }

type Why = (&'static str, String);

/// A type written in the circuit is one it can use: its structs and enums are declared (and not left out), and `void`
/// is only a function's result.
fn ty_ok(t: &Ty, types: &Types, left: &[String], result: bool) -> Result<(), Why> {
    match t {
        Ty::Void if result => Ok(()),
        Ty::Void => Err(("TYPE", "void is only a function's result".into())),
        Ty::List(x) | Ty::Map(x) | Ty::Opt(x) => ty_ok(x, types, left, false),
        Ty::Tuple(l) => l.iter().try_for_each(|x| ty_ok(x, types, left, false)),
        Ty::Named(n) if types.fields(n).is_some() || types.values(n).is_some() => Ok(()),
        Ty::Named(n) if left.contains(n) => Err(("USES_LEFT_OUT", format!("uses {}, which was left out", n))),
        Ty::Named(n) => Err(("UNKNOWN_TYPE", format!("there is no type {}", n))),
        _ => Ok(()),
    }
}

/// The struct names a type holds directly (not through a list, a map or an option, which may be empty).
fn holds(t: &Ty, out: &mut Vec<String>) {
    match t {
        Ty::Named(n) => out.push(n.clone()),
        // an option may be empty, so a struct holds itself through one (language 13), as through a list or map
        Ty::Opt(_) => {}
        Ty::Tuple(l) => for x in l { holds(x, out); },
        _ => {}
    }
}

/// What each circuit may change and call (phase A1, apps in the atlas): the Atlas parts it owns, and the other circuits'
/// shared write functions (`/circuit/M.F`, `<transacts>`) it lists. Nothing is implied: a circuit given no parts owns
/// none, and one that lists nothing calls no other circuit's write function.
#[derive(Clone, Debug, Default)]
pub struct Grants {
    /// this circuit's
    pub owns: Vec<String>,
    pub listed: Vec<String>,
    /// each other circuit the request carries: name, the parts it owns, the write functions it lists
    pub libs: Vec<(String, Vec<String>, Vec<String>)>,
}

impl Grants {
    /// The circuit a final name was written in: "" for this circuit, `lib` for `/lib/M.F`.
    pub fn unit(name: &str) -> &str { name.strip_prefix('/').and_then(|r| r.split_once('/')).map_or("", |x| x.0) }
    fn of(&self, unit: &str) -> Option<(&[String], &[String])> {
        if unit.is_empty() { return Some((&self.owns, &self.listed)); }
        self.libs.iter().find(|l| l.0 == unit).map(|l| (l.1.as_slice(), l.2.as_slice()))
    }
    /// Whether the circuit `unit` owns Atlas part `part`.
    pub fn owns(&self, unit: &str, part: &str) -> bool { self.of(unit).map_or(false, |g| g.0.iter().any(|p| p == part)) }
    /// Whether the circuit `unit` lists the shared write function `f`.
    pub fn lists(&self, unit: &str, f: &str) -> bool { self.of(unit).map_or(false, |g| g.1.iter().any(|x| x == f)) }
}

/// Checks every declaration. Returns the ones that pass, in file order, and adds the rest to `bad`.
pub fn check(mut decls: Vec<Decl>, bad: &mut Vec<Invalid>, grants: &Grants) -> Vec<Decl> {
    let mut first: Vec<Option<Invalid>> = vec![None; decls.len()];
    // names of declarations that didn't parse or are left out here: using one is CALLS_LEFT_OUT or USES_LEFT_OUT
    let mut left: Vec<String> = bad.iter().filter(|b| b.kind == "function" && !b.name.is_empty()).map(|b| b.name.clone()).collect();
    let mut left_types: Vec<String> = bad.iter().filter(|b| (b.kind == "struct" || b.kind == "enum") && !b.name.is_empty()).map(|b| b.name.clone()).collect();

    // 1. types: a struct's or enum's name is used once and isn't a built-in type, keyword, built-in function or
    //    function; its fields or values are named once; its fields' types are known; a struct doesn't hold itself; the
    //    atlas struct holds only what JSON can carry
    let mut types = Types::default();
    let mut tdecl: Vec<(usize, String)> = Vec::new();
    for (i, d) in decls.iter().enumerate() {
        let (name, pos, members): (&String, Pos, Vec<&String>) = match d {
            Decl::Struct { name, fields, pos } => (name, *pos, fields.iter().map(|f| &f.0).collect()),
            Decl::Enum { name, values, pos } => (name, *pos, values.iter().map(|v| &v.0).collect()),
            _ => continue,
        };
        // a function declared earlier in the file keeps the name
        let fn_before = decls[..i].iter().any(|x| matches!(x, Decl::Func { .. }) && x.name() == name);
        let taken = TYPE_NAMES.contains(&name.as_str()) || KEYWORDS.contains(&name.as_str()) || builtin(name).is_some() || fn_before;
        let why = if taken { Some(format!("{} is already a name", name)) }
            else if tdecl.iter().any(|t| t.1 == *name) { Some(format!("{} is declared twice; the first one is kept", name)) }
            else if let Some(m) = members.iter().enumerate().find(|(j, m)| members[..*j].contains(m)).map(|x| x.1) { Some(format!("{} is named twice", m)) }
            // a struct's field may be a word the language keeps (`.then`, language 13), since it is only read after a dot
            // or before := in its struct; an enum's value may not
            else if let Some(m) = members.iter().find(|m| matches!(d, Decl::Enum { .. }) && KEYWORDS.contains(&m.as_str())) { Some(format!("{} is a keyword", m)) }
            else if matches!(d, Decl::Enum { .. }) && members.is_empty() { Some(format!("{} has no values", name)) }
            else { None };
        match why {
            Some(w) => { first[i] = Some(invalid(d, "NAME_TAKEN", pos, w)); if !tdecl.iter().any(|t| t.1 == *name) { left_types.push(name.clone()); } }
            None => {
                tdecl.push((i, name.clone()));
                match d {
                    Decl::Struct { fields, .. } => types.structs.push((name.clone(), fields.iter().map(|f| (f.0.clone(), f.1.clone())).collect())),
                    Decl::Enum { values, .. } => types.enums.push((name.clone(), values.iter().map(|v| v.0.clone()).collect())),
                    _ => {}
                }
            }
        }
    }
    // a struct whose fields use a type that isn't there, or that holds itself, is left out, and so is every struct that
    // uses one left out (until nothing changes)
    loop {
        let mut out: Option<(usize, Why, Pos)> = None;
        for (i, name) in &tdecl {
            if let Decl::Struct { fields, pos, .. } = &decls[*i] {
                if types.fields(name).is_none() { continue; }
                for (f, t, p) in fields {
                    if let Err(w) = ty_ok(t, &types, &left_types, false) { out = Some((*i, w, *p)); break; }
                    // holds itself: a struct reached from its own fields without a list, map or option in between
                    let mut seen: Vec<String> = Vec::new();
                    let mut todo = Vec::new();
                    holds(t, &mut todo);
                    let mut cycle = false;
                    while let Some(n) = todo.pop() {
                        if n == *name { cycle = true; break; }
                        if seen.contains(&n) { continue; }
                        if let Some(fs) = types.fields(&n) { for (_, x) in fs { holds(x, &mut todo); } }
                        seen.push(n);
                    }
                    if cycle { out = Some((*i, ("TYPE", format!("{} holds itself through {}", name, f)), *p)); break; }
                }
                if out.is_none() && name == "atlas" {
                    if let Some(k) = types.unsaved(&Ty::Named(name.clone()), 0) { out = Some((*i, ("TYPE", format!("the Atlas can't hold {}", k)), *pos)); }
                }
            }
            if out.is_some() { break; }
        }
        match out {
            Some((i, (code, w), p)) => {
                let name = decls[i].name().to_string();
                first[i] = Some(invalid(&decls[i], code, p, w));
                types.structs.retain(|s| s.0 != name);
                left_types.push(name);
            }
            None => break,
        }
    }

    // 2. functions and subscriptions: a function name is used once and never a built-in's or a type's; its parameters
    //    are named once; its types are known; its effects are valid; an event has each handler once
    let mut sigs: Vec<FnSig> = Vec::new();
    let mut subs: Vec<(&str, &str)> = Vec::new();
    for (i, d) in decls.iter().enumerate() {
        let mut why: Option<Invalid> = None;
        match d {
            Decl::Func { name, params, named, effects: eff, result, pos, .. } => {
                let all: Vec<&String> = params.iter().chain(named.iter()).map(|p| &p.0).collect();
                let tys = params.iter().chain(named.iter()).map(|p| ty_ok(&p.1, &types, &left_types, false)).chain(std::iter::once(ty_ok(result, &types, &left_types, true)));
                if builtin(name).is_some() { why = Some(invalid(d, "NAME_TAKEN", *pos, format!("{} is a built-in function's name", name))); }
                else if sigs.iter().any(|s| s.name == *name) { why = Some(invalid(d, "NAME_TAKEN", *pos, format!("{} is declared twice; the first one is kept", name))); }
                else if decls[..i].iter().any(|x| matches!(x, Decl::Struct { .. } | Decl::Enum { .. }) && x.name() == name) {
                    why = Some(invalid(d, "NAME_TAKEN", *pos, format!("{} is already a name", name)));
                }
                else if let Some(p) = all.iter().enumerate().find(|(i, p)| all[..*i].contains(p)).map(|x| x.1) {
                    why = Some(invalid(d, "NAME_TAKEN", *pos, format!("parameter {} is named twice", p)));
                } else if let Some(Err((code, w))) = tys.into_iter().find(|r| r.is_err()) {
                    why = Some(invalid(d, code, *pos, w)); left.push(name.clone());
                } else {
                    match effects(name, eff, *pos) {
                        Ok((heap, fails)) => sigs.push(FnSig {
                            name: name.clone(), params: params.iter().map(|p| p.1.clone()).collect(), named: named.clone(), result: result.clone(), fails, heap,
                            suspends: suspends(eff),
                        }),
                        Err((p, w)) => { why = Some(invalid(d, "EFFECT", p, w)); left.push(name.clone()); }
                    }
                }
            }
            Decl::Subscribe { event, handler, pos, .. } => {
                if subs.contains(&(event.as_str(), handler.as_str())) { why = Some(invalid(d, "NAME_TAKEN", *pos, format!("{} already subscribes to {}", handler, event))); }
                else { subs.push((event, handler)); }
            }
            Decl::Struct { .. } | Decl::Enum { .. } => continue,
        }
        first[i] = why;
    }
    left.retain(|n| !sigs.iter().any(|s| s.name == *n));
    // 3. bodies and handlers. A declaration that calls a function left out is left out as well (fail first: found at
    //    load, not later).
    let mut ok: Vec<bool> = first.iter().map(|n| n.is_none()).collect();
    let mut found: Vec<Option<Invalid>> = first;
    let mut sums: Vec<Vec<Pos>> = vec![Vec::new(); decls.len()];
    for (i, d) in decls.iter().enumerate() {
        if !ok[i] || matches!(d, Decl::Struct { .. } | Decl::Enum { .. }) { continue; }
        if let Some((callee, pos)) = calls_any(d, &left) {
            ok[i] = false;
            found[i] = Some(invalid(d, "CALLS_LEFT_OUT", pos, format!("calls {}, which was left out", callee)));
            continue;
        }
        let mut c = Ck {
            here: Pos::default(), sigs: &sigs, types: &types, left_types: &left_types, scope: Vec::new(), err: None, name: d.name(), heap: Heap::Computes,
            result: Ty::Void, loops: 0, loop_wall: "", jump_wall: "", in_defer: false, breaks: Vec::new(), returns: 0,
            suspends: false, spawning: false, arm_floor: 0, arm_what: "", grants, float_sums: Vec::new(),
        };
        c.decl(d);
        if let Some((code, pos, detail)) = c.err { ok[i] = false; found[i] = Some(invalid(d, code, pos, detail)); }
        sums[i] = c.float_sums;
    }
    for (d, at) in decls.iter_mut().zip(sums.iter()) { if !at.is_empty() { float_sums(d, at); } }
    loop {
        let is_fn = |d: &Decl| matches!(d, Decl::Func { .. });
        let kept: Vec<&str> = decls.iter().zip(ok.iter()).filter(|(d, k)| **k && is_fn(d)).map(|(d, _)| d.name()).collect();
        let gone: Vec<String> = decls.iter().zip(ok.iter()).filter(|(d, k)| !**k && is_fn(d) && !kept.contains(&d.name())).map(|(d, _)| d.name().to_string()).collect();
        let mut changed = false;
        for (i, d) in decls.iter().enumerate() {
            if !ok[i] { continue; }
            if let Some((callee, pos)) = calls_any(d, &gone) {
                ok[i] = false; changed = true;
                found[i] = Some(invalid(d, "CALLS_LEFT_OUT", pos, format!("calls {}, which was left out", callee)));
            }
        }
        if !changed { break; }
    }
    let mut keep = Vec::new();
    for ((d, k), f) in decls.into_iter().zip(ok.into_iter()).zip(found.into_iter()) {
        if k { keep.push(d); } else if let Some(f) = f { bad.push(f); }
    }
    bad.sort_by_key(|b| (b.pos.line, b.pos.col));
    keep
}

/// The name a `Sum` of a list of floats runs as. The checker knows the list's type; the evaluator only sees its values,
/// and an empty list has none, so without this its sum would be the int `0`, which a float can't be compared or added
/// with. No circuit can write the name (`#` isn't in a name).
pub const SUM_FLOAT: &str = "Sum#float";

/// Renames the `Sum` calls at `at` in `d` to `SUM_FLOAT`.
fn float_sums(d: &mut Decl, at: &[Pos]) {
    fn e(x: &mut Expr, at: &[Pos]) {
        match x {
            Expr::Call(n, a, k, _, p) => {
                if n == "Sum" && at.contains(p) { *n = SUM_FLOAT.into(); }
                for y in a.iter_mut() { e(y, at); }
                for (_, y) in k.iter_mut() { e(y, at); }
            }
            Expr::At(_, s, _) => { for z in s.iter_mut() { if let Seg::Ex(y) = z { e(y, at); } } }
            Expr::Field(a, _, _) | Expr::Query(a, _) | Expr::Neg(a, _) | Expr::Not(a, _) | Expr::Length(a, _) | Expr::TupleGet(a, _, _) | Expr::Await(a, _) => e(a, at),
            Expr::Index(a, b, _) | Expr::Bin(_, a, b, _) | Expr::Cmp(_, a, b, _) | Expr::And(a, b) | Expr::Or(a, b, _) => { e(a, at); e(b, at); }
            Expr::List(l) | Expr::Tuple(l, _) => { for y in l.iter_mut() { e(y, at); } }
            Expr::Interp(parts, _) => { for q in parts.iter_mut() { if let IPart::Ex(y) = q { e(y, at); } } }
            Expr::If(arms, els, _) => {
                for (c, b) in arms.iter_mut() { ss(c, at); ss(b, at); }
                if let Some(b) = els { ss(b, at); }
            }
            Expr::For(g, f, b, _) | Expr::First(g, f, b, _) => {
                match g { Gen::Each { list, .. } => e(list, at), Gen::Range { from, to, .. } => { e(from, at); e(to, at); } }
                ss(f, at); ss(b, at);
            }
            Expr::Block(b) | Expr::Opt(b, _) | Expr::Loop(b, _) | Expr::Spawn(b, _) | Expr::Conc(_, b, _) | Expr::Branch(b, _) => ss(b, at),
            Expr::Map(kv, _) => { for (k, v) in kv.iter_mut() { e(k, at); e(v, at); } }
            Expr::Construct(_, f, _) => { for (_, y, _) in f.iter_mut() { e(y, at); } }
            Expr::Case(a, arms, _) => { e(a, at); for (_, _, y) in arms.iter_mut() { e(y, at); } }
            Expr::Int(_) | Expr::Float(_) | Expr::Str(_) | Expr::Bool(_) | Expr::Name(..) => {}
        }
    }
    fn ss(l: &mut [Stmt], at: &[Pos]) {
        for s in l {
            match s {
                Stmt::Bind(_, _, x, _, _) | Stmt::Ex(x) | Stmt::Return(Some(x), _) => e(x, at),
                Stmt::Set(_, segs, _, v, _) => { for z in segs.iter_mut() { if let Seg::Ex(y) = z { e(y, at); } } e(v, at); }
                Stmt::Defer(b, _) => ss(b, at),
                Stmt::Break(_) | Stmt::Return(None, _) => {}
            }
        }
    }
    if let Decl::Func { body, .. } = d { e(body, at); }
}

/// Where a `break` or `return` is, for a report about what follows it.
fn stmt_pos(s: &Stmt) -> Pos {
    match s { Stmt::Break(p) | Stmt::Return(_, p) => *p, _ => Pos::default() }
}

fn calls_any(d: &Decl, gone: &[String]) -> Option<(String, Pos)> {
    fn e(x: &Expr, g: &[String]) -> Option<(String, Pos)> {
        match x {
            Expr::Call(n, a, k, _, p) => { if g.contains(n) { return Some((n.clone(), *p)); } a.iter().chain(k.iter().map(|x| &x.1)).find_map(|y| e(y, g)) }
            Expr::At(_, s, _) => s.iter().find_map(|z| if let Seg::Ex(y) = z { e(y, g) } else { None }),
            Expr::Field(a, _, _) | Expr::Query(a, _) | Expr::Neg(a, _) | Expr::Not(a, _) => e(a, g),
            Expr::Index(a, b, _) | Expr::Bin(_, a, b, _) | Expr::Cmp(_, a, b, _) | Expr::And(a, b) | Expr::Or(a, b, _) => e(a, g).or_else(|| e(b, g)),
            Expr::List(l) => l.iter().find_map(|y| e(y, g)),
            Expr::Length(a, _) => e(a, g),
            Expr::Interp(parts, _) => parts.iter().find_map(|p| if let IPart::Ex(y) = p { e(y, g) } else { None }),
            Expr::If(arms, els, _) => arms.iter().find_map(|(c, b)| ss(c, g).or_else(|| ss(b, g))).or_else(|| els.as_ref().and_then(|b| ss(b, g))),
            Expr::For(gen, f, b, _) | Expr::First(gen, f, b, _) => {
                let from = match gen { Gen::Each { list, .. } => e(list, g), Gen::Range { from, to, .. } => e(from, g).or_else(|| e(to, g)) };
                from.or_else(|| ss(f, g)).or_else(|| ss(b, g))
            }
            Expr::Block(b) | Expr::Opt(b, _) => ss(b, g),
            Expr::Map(kv, _) => kv.iter().find_map(|(k, v)| e(k, g).or_else(|| e(v, g))),
            Expr::Tuple(l, _) => l.iter().find_map(|y| e(y, g)),
            Expr::TupleGet(a, _, _) => e(a, g),
            Expr::Construct(_, f, _) => f.iter().find_map(|(_, y, _)| e(y, g)),
            Expr::Case(x, arms, _) => e(x, g).or_else(|| arms.iter().find_map(|(_, _, y)| e(y, g))),
            Expr::Loop(b, _) | Expr::Spawn(b, _) | Expr::Conc(_, b, _) | Expr::Branch(b, _) => ss(b, g),
            Expr::Await(a, _) => e(a, g),
            Expr::Int(_) | Expr::Float(_) | Expr::Str(_) | Expr::Bool(_) | Expr::Name(..) => None,
        }
    }
    fn ss(l: &[Stmt], g: &[String]) -> Option<(String, Pos)> {
        l.iter().find_map(|s| match s {
            Stmt::Bind(_, _, x, _, _) | Stmt::Ex(x) => e(x, g),
            Stmt::Set(_, segs, _, v, _) => segs.iter().find_map(|z| if let Seg::Ex(y) = z { e(y, g) } else { None }).or_else(|| e(v, g)),
            Stmt::Return(Some(x), _) => e(x, g),
            Stmt::Defer(b, _) => ss(b, g),
            Stmt::Break(_) | Stmt::Return(None, _) => None,
        })
    }
    match d {
        Decl::Func { body, .. } => e(body, gone),
        Decl::Subscribe { handler, hpos, .. } => if gone.contains(handler) { Some((handler.clone(), *hpos)) } else { None },
        Decl::Struct { .. } | Decl::Enum { .. } => None,
    }
}

/// A name in scope: its name, whether it is a var, and its type.
struct Ck<'a> {
    /// the place of the last expression looked at that has one
    here: Pos,
    sigs: &'a [FnSig],
    types: &'a Types,
    left_types: &'a [String],
    scope: Vec<(String, bool, Ty)>,
    err: Option<(&'static str, Pos, String)>,
    name: &'a str,
    heap: Heap,
    /// the function's result, which `return` gives
    result: Ty,
    /// loops a `break` here may end; what stops it reaching one further out ("" for the function's edge)
    loops: u32,
    loop_wall: &'static str,
    /// what a `return` here may not leave ("" when it may return)
    jump_wall: &'static str,
    in_defer: bool,
    /// the `break`s found for each open loop, and the `return`s found so far
    breaks: Vec<u32>,
    returns: u32,
    /// the function is `<suspends>`
    suspends: bool,
    /// the call being checked is the one a `spawn` starts (it may be `<suspends>` in any function)
    spawning: bool,
    /// names below this place in `scope` are outside the arm or branch being checked (`arm_what`), and `set` can't change
    /// them
    arm_floor: usize,
    arm_what: &'static str,
    /// the parts each circuit owns and the write functions it lists
    grants: &'a Grants,
    /// where `Sum` adds a list of floats: its sum is a float even when the list is empty (see `float_sums`)
    float_sums: Vec<Pos>,
}

impl<'a> Ck<'a> {
    /// The circuit this declaration was written in, as a phrase.
    fn whose(&self) -> String { match Grants::unit(self.name) { "" => "this circuit".into(), u => format!("circuit {}", u) } }
    /// A literal carries no place of its own; its fault is placed at the nearest expression that does.
    fn fail(&mut self, code: &'static str, pos: Pos, detail: String) {
        let pos = if pos.line == 0 { self.here } else { pos };
        if self.err.is_none() { self.err = Some((code, pos, detail)); }
    }
    fn outside(&mut self, ctx: bool, pos: Pos, what: &str) {
        if !ctx && self.in_defer { self.fail("DEFER", pos, format!("{} can fail inside a defer", what)); }
        if !ctx { self.fail("FAILABLE_OUTSIDE", pos, format!("{} can fail outside a failure context", what)); }
    }
    /// Checks `f` where neither `break` nor `return` may leave (`what` names the place).
    fn closed<X>(&mut self, what: &'static str, f: impl FnOnce(&mut Self) -> X) -> X {
        let saved = (self.loops, self.loop_wall, self.jump_wall);
        self.loops = 0; self.loop_wall = what; self.jump_wall = what;
        let r = f(self);
        (self.loops, self.loop_wall, self.jump_wall) = saved;
        r
    }
    /// A condition's statements: no defer among them, and nothing leaves them.
    fn conditions(&mut self, l: &[Stmt]) {
        if let Some(Stmt::Defer(_, p)) = l.iter().find(|s| matches!(s, Stmt::Defer(..))) { self.fail("DEFER", *p, "a defer in a condition".into()); }
        self.closed("a condition", |c| { c.stmts(l, true); });
    }
    /// A step that needs `need`: refused when this function's effect is smaller.
    fn needs(&mut self, need: Heap, pos: Pos, what: &str) {
        if self.heap < need { let w = format!("{} is <{}> and {}", self.name, self.heap.name(), what); self.fail("EFFECT", pos, w); }
    }
    /// `not` binds tighter than comparisons and arithmetic (as in Verse), so `not A = B` is `(not A) = B`: refused at load.
    fn not_operand(&mut self, e: &Expr, pos: Pos) {
        if let Expr::Not(..) = e {
            self.fail("NOT_OPERAND", pos, "the value of not is used in a comparison or arithmetic".into());
        }
    }
    fn ty_wrong(&mut self, pos: Pos, detail: String) -> Ty { self.fail("TYPE", pos, detail); Ty::Empty }
    fn has(&self, n: &str) -> Option<(bool, Ty)> { self.scope.iter().rev().find(|s| s.0 == n).map(|s| (s.1, s.2.clone())) }
    fn bind(&mut self, n: &str, var: bool, t: Ty, pos: Pos) {
        if KEYWORDS.contains(&n) { self.fail("NAME_TAKEN", pos, format!("{} is a keyword", n)); }
        else if self.has(n).is_some() { self.fail("NAME_TAKEN", pos, format!("{} is already a name here", n)); }
        else { self.scope.push((n.to_string(), var, t)); }
    }
    fn known(&mut self, t: &Ty, pos: Pos) {
        if let Err((code, w)) = ty_ok(t, self.types, self.left_types, false) { self.fail(code, pos, w); }
    }
    /// `e` gives a value that fits `t`.
    fn want(&mut self, e: &Expr, t: &Ty, ctx: bool, pos: Pos, what: &str) {
        let a = self.expr(e, ctx);
        if self.err.is_none() && !fits(&a, t) { self.fail("TYPE", pos, format!("{} is {}, not {}", what, t.show(), a.show())); }
    }
    fn decl(&mut self, d: &Decl) {
        match d {
            Decl::Func { name, params, named, body, pos, .. } => {
                let sig = match self.sigs.iter().find(|s| s.name == *name) { Some(s) => s.clone(), None => return };
                self.heap = sig.heap;
                self.result = sig.result.clone();
                self.suspends = sig.suspends;
                for (p, t) in params.iter().chain(named.iter()) { self.bind(p, false, t.clone(), *pos); }
                if sig.result == Ty::Void { self.expr(body, sig.fails); }
                else { self.want(body, &sig.result, sig.fails, *pos, &format!("{}'s result", name)); }
                if sig.suspends { self.spots(body, true, sig.fails, false); }
            }
            Decl::Subscribe { handler, hpos, .. } => match self.sigs.iter().find(|s| s.name == *handler) {
                None => self.fail("UNKNOWN_FUNCTION", *hpos, format!("there is no function {}", handler)),
                Some(s) if s.heap != Heap::Transacts => { let w = format!("{} is <{}>, not <transacts>", handler, s.heap.name()); self.fail("EFFECT", *hpos, w); }
                Some(s) => {
                    if let Some(k) = s.params.iter().chain(s.named.iter().map(|x| &x.1)).find_map(|t| self.types.unsaved(t, 0)) {
                        self.fail("TYPE", *hpos, format!("{} takes {}, which a request can't give", handler, k));
                    }
                }
            },
            Decl::Struct { .. } | Decl::Enum { .. } => {}
        }
    }
    /// statements in their own scope (bindings end with the block); the value of the last one
    fn stmts(&mut self, l: &[Stmt], ctx: bool) -> Ty {
        let mut t = Ty::Void;
        for (k, s) in l.iter().enumerate() {
            if k > 0 && matches!(l[k - 1], Stmt::Break(_) | Stmt::Return(..)) {
                let w = format!("a statement after {}", if matches!(l[k - 1], Stmt::Break(_)) { "break" } else { "return" });
                self.fail("UNREACHABLE", stmt_pos(&l[k - 1]), w);
            }
            t = self.stmt(s, ctx);
        }
        t
    }
    /// The type at a part of `t` (`.field` on a struct, `[K]` on a list or map); `index` tells whether any part was
    /// an index.
    fn part(&mut self, t: Ty, s: &Seg, ctx: bool, pos: Pos) -> Ty {
        match (&t, s) {
            (Ty::Named(n), Seg::Lit(k)) if self.types.fields(n).is_some() => match self.types.field(n, k) {
                Some(x) => x.clone(),
                None => { self.fail("UNKNOWN_FIELD", pos, format!("{} has no field {}", n, k)); Ty::Empty }
            },
            (Ty::Map(x), Seg::Ex(e)) => { self.want(e, &Ty::Str, ctx, pos, "a map's key"); (**x).clone() }
            (Ty::List(x), Seg::Ex(e)) => { self.want(e, &Ty::Int, ctx, pos, "a list's index"); (**x).clone() }
            (Ty::Empty, Seg::Ex(e)) => { self.expr(e, ctx); Ty::Empty }
            (Ty::Empty, Seg::Lit(_)) => Ty::Empty,
            // `?` in a set place goes into the option, which must be full (language 13)
            (Ty::Opt(x), Seg::Opt) => (**x).clone(),
            (Ty::Empty, Seg::Opt) => Ty::Empty,
            (_, Seg::Opt) => self.ty_wrong(pos, format!("? goes into an option, not {}", t.show())),
            (_, Seg::Lit(k)) => self.ty_wrong(pos, format!(".{} reads a struct, not {}", k, t.show())),
            (_, Seg::Ex(e)) => { self.expr(e, ctx); self.ty_wrong(pos, format!("{} can't be indexed", t.show())) }
        }
    }
    /// The type of the place in the Atlas at `segs` (the first is the root key).
    fn atlas(&mut self, segs: &[Seg], ctx: bool, pos: Pos) -> Ty {
        if self.types.fields("atlas").is_none() {
            let w = if self.left_types.iter().any(|t| t == "atlas") { "uses atlas, which was left out" } else { "the circuit declares no atlas struct" };
            self.fail(if w.starts_with("uses") { "USES_LEFT_OUT" } else { "NO_ATLAS" }, pos, w.into());
            return Ty::Empty;
        }
        let mut t = Ty::Named("atlas".into());
        for s in segs { t = self.part(t, s, ctx, pos); }
        t
    }
    fn stmt(&mut self, s: &Stmt, ctx: bool) -> Ty {
        match s {
            Stmt::Bind(n, ty, e, var, pos) => {
                match ty {
                    Some(t) => { self.known(t, *pos); self.want(e, t, ctx, *pos, n); self.bind(n, *var, t.clone(), *pos); }
                    None => {
                        let t = self.expr(e, ctx);
                        if t == Ty::Void { self.fail("TYPE", *pos, format!("{} is given nothing", n)); }
                        self.bind(n, *var, settle(t), *pos);
                    }
                }
                Ty::Void
            }
            Stmt::Ex(e) => self.expr(e, ctx),
            Stmt::Set(root, segs, op, v, pos) => {
                let indexed = segs.iter().any(|z| matches!(z, Seg::Ex(_) | Seg::Opt));
                let target = match root {
                    Root::Atlas => {
                        self.needs(Heap::Transacts, *pos, "changes the Atlas with set");
                        // one owner per part of the Atlas: a circuit changes only the parts its app owns
                        if let Some(Seg::Lit(part)) = segs.first() {
                            if !self.grants.owns(Grants::unit(self.name), part) {
                                let w = format!("changes Atlas.{}, which {} doesn't own", part, self.whose());
                                self.fail("OWNER", *pos, w);
                            }
                        }
                        self.outside(ctx, *pos, "set on the Atlas");
                        self.atlas(segs, ctx, *pos)
                    }
                    Root::Local(n) => match self.has(n) {
                        None => { self.fail("UNKNOWN_NAME", *pos, format!("{} isn't a parameter or a name bound with :=, : or var", n)); return Ty::Void; }
                        Some((false, _)) => { self.fail("NOT_VAR", *pos, format!("{} isn't a var", n)); return Ty::Void; }
                        Some(_) if self.scope.iter().rposition(|x| x.0 == *n).map_or(false, |i| i < self.arm_floor) => {
                            let w = format!("set on {}, which is outside {}", n, self.arm_what);
                            self.fail("ARM_SET", *pos, w);
                            return Ty::Void;
                        }
                        Some((true, t)) => {
                            if indexed { self.outside(ctx, *pos, &format!("set on a part of {}", n)); }
                            if *op == SetOp::Div && div_fails(v) { self.outside(ctx, *pos, "dividing (by zero fails)"); }
                            let mut t = t;
                            for z in segs { t = self.part(t, z, ctx, *pos); }
                            t
                        }
                    },
                };
                let val = self.expr(v, ctx);
                if self.err.is_some() { return Ty::Void; }
                let atlas = matches!(root, Root::Atlas);
                let ok = match op {
                    SetOp::Eq => fits(&val, &target),
                    // on the Atlas, -= takes items out of a list
                    SetOp::Sub if atlas && matches!(target, Ty::List(_)) => fits(&val, &target),
                    // on the Atlas, -= takes entries out of a map by their keys (language 14)
                    SetOp::Sub if atlas && matches!(target, Ty::Map(_)) => fits(&val, &Ty::List(Box::new(Ty::Str))),
                    _ => {
                        let b = match op { SetOp::Add => Bin::Add, SetOp::Sub => Bin::Sub, SetOp::Mul => Bin::Mul, _ => Bin::Div };
                        matches!(arith_ty(b, &target, &val), Some(r) if fits(&r, &target))
                    }
                };
                if !ok { self.fail("TYPE", *pos, format!("set {} can't take {} and {}", op.text(), target.show(), val.show())); }
                if target == Ty::Void { self.fail("TYPE", *pos, "set needs a place that holds a value".into()); }
                Ty::Void
            }
            Stmt::Break(pos) => {
                if self.loops > 0 { if let Some(b) = self.breaks.last_mut() { *b += 1; } }
                else if self.loop_wall.is_empty() { self.fail("BREAK", *pos, "break is outside a loop".into()); }
                else { let w = format!("break can't leave {}", self.loop_wall); self.fail("BREAK", *pos, w); }
                Ty::Empty
            }
            Stmt::Return(e, pos) => {
                if !self.jump_wall.is_empty() { let w = format!("return can't leave {}", self.jump_wall); self.fail("RETURN", *pos, w); return Ty::Empty; }
                self.returns += 1;
                let r = self.result.clone();
                match (e, r == Ty::Void) {
                    (Some(x), false) => self.want(x, &r, ctx, *pos, &format!("{}'s result", self.name)),
                    (None, true) => {}
                    (Some(_), true) => { let w = format!("{} gives nothing, and return gives a value", self.name); self.fail("RETURN", *pos, w); }
                    (None, false) => { let w = format!("{} gives {}, and return gives nothing", self.name, r.show()); self.fail("RETURN", *pos, w); }
                }
                Ty::Empty
            }
            Stmt::Defer(b, pos) => {
                if b.is_empty() { self.fail("DEFER", *pos, "an empty defer".into()); }
                let saved = self.in_defer;
                self.in_defer = true;
                self.closed("a defer", |c| { c.block(b, false); });
                self.in_defer = saved;
                Ty::Void
            }
        }
    }
    fn block(&mut self, l: &[Stmt], ctx: bool) -> Ty { let n = self.scope.len(); let t = self.stmts(l, ctx); self.scope.truncate(n); t }
    fn expr(&mut self, e: &Expr, ctx: bool) -> Ty {
        if self.err.is_some() { return Ty::Empty; }
        let p = crate::eval::pos_of(e);
        if p.line != 0 { self.here = p; }
        match e {
            Expr::Int(_) => Ty::Int,
            Expr::Float(_) => Ty::Float,
            Expr::Str(_) => Ty::Str,
            Expr::Bool(true) => Ty::Logic,
            Expr::Bool(false) => Ty::False,
            Expr::Name(n, pos) => match self.has(n) {
                Some((_, t)) => t,
                None => { self.fail("UNKNOWN_NAME", *pos, format!("{} isn't a parameter or a name bound with :=, : or var", n)); Ty::Empty }
            },
            Expr::At(r, segs, pos) => {
                self.needs(Heap::Reads, *pos, "reads the Atlas");
                self.outside(ctx, *pos, "reading the Atlas");
                let mut all = vec![Seg::Lit(r.clone())];
                all.extend(segs.iter().cloned());
                self.atlas(&all, ctx, *pos)
            }
            Expr::Field(a, f, pos) => {
                if let Expr::Name(n, _) = &**a {
                    if self.has(n).is_none() {
                        if let Some(vals) = self.types.values(n) {
                            if vals.contains(f) { return Ty::Named(n.clone()); }
                            self.fail("UNKNOWN_FIELD", *pos, format!("{} has no value {}", n, f));
                            return Ty::Empty;
                        }
                    }
                }
                let t = self.expr(a, ctx);
                self.part(t, &Seg::Lit(f.clone()), ctx, *pos)
            }
            Expr::Index(a, i, pos) => {
                let t = self.expr(a, ctx);
                self.outside(ctx, *pos, "indexing");
                self.part(t, &Seg::Ex((**i).clone()), ctx, *pos)
            }
            Expr::Query(a, pos) => {
                let t = self.expr(a, ctx);
                self.outside(ctx, *pos, "?");
                match t {
                    Ty::Logic | Ty::False => Ty::Logic,
                    Ty::Opt(x) => *x,
                    Ty::Empty => Ty::Empty,
                    x => self.ty_wrong(*pos, format!("? asks a logic value or an option, not {}", x.show())),
                }
            }
            Expr::Neg(a, pos) => {
                self.not_operand(a, *pos);
                match self.expr(a, ctx) {
                    t @ (Ty::Int | Ty::Float | Ty::Empty) => t,
                    x => self.ty_wrong(*pos, format!("- takes an int or a float, not {}", x.show())),
                }
            }
            Expr::Bin(op, a, b, pos) => {
                self.not_operand(a, *pos); self.not_operand(b, *pos);
                let x = self.expr(a, ctx); let y = self.expr(b, ctx);
                if self.err.is_some() { return Ty::Empty; }
                let r = match arith_ty(*op, &x, &y) { Some(r) => r, None => return self.ty_wrong(*pos, format!("{} can't take {} and {}", op_text(*op), x.show(), y.show())) };
                if *op == Bin::Div && div_fails(b) { self.outside(ctx, *pos, "dividing (by zero fails)"); }
                r
            }
            Expr::Cmp(op, a, b, pos) => {
                self.not_operand(a, *pos); self.not_operand(b, *pos);
                let x = self.expr(a, ctx); let y = self.expr(b, ctx);
                self.outside(ctx, *pos, "a comparison");
                if self.err.is_some() { return Ty::Empty; }
                let ok = match op {
                    Cmp::Eq | Cmp::Ne => matches!(join(&x, &y), Some(t) if t != Ty::Void),
                    _ => matches!(join(&x, &y), Some(Ty::Int | Ty::Float | Ty::Empty)),
                };
                if !ok { return self.ty_wrong(*pos, format!("can't compare {} and {}", x.show(), y.show())); }
                settle(x)
            }
            Expr::And(a, b) => { self.expr(a, ctx); self.expr(b, ctx) }
            Expr::Or(a, b, _) => { let x = self.closed("or", |c| c.expr(a, true)); let y = self.expr(b, ctx); join(&x, &y).unwrap_or(Ty::Void) }
            Expr::Not(a, pos) => { self.closed("not", |c| { c.expr(a, true); }); self.outside(ctx, *pos, "not"); Ty::Void }
            Expr::Call(n, args, named, brackets, pos) => self.call(n, args, named, *brackets, *pos, ctx),
            Expr::List(l) => {
                let mut t = Ty::Empty;
                for x in l {
                    let y = self.expr(x, ctx);
                    if self.err.is_some() { return Ty::Empty; }
                    if y == Ty::Void { return self.ty_wrong(crate::eval::pos_of(x), "an array item is given nothing".into()); }
                    t = match join(&t, &y) { Some(j) => j, None => return self.ty_wrong(crate::eval::pos_of(x), format!("an array holds {} and {}", t.show(), y.show())) };
                }
                Ty::List(Box::new(settle(t)))
            }
            Expr::Tuple(l, pos) => {
                let mut v = Vec::with_capacity(l.len());
                for x in l {
                    let y = self.expr(x, ctx);
                    if y == Ty::Void { return self.ty_wrong(*pos, "a tuple item is given nothing".into()); }
                    v.push(settle(y));
                }
                Ty::Tuple(v)
            }
            Expr::Map(kv, pos) => {
                let mut t = Ty::Empty;
                for (k, v) in kv {
                    self.want(k, &Ty::Str, ctx, crate::eval::pos_of(k), "a map's key");
                    let y = self.expr(v, ctx);
                    if self.err.is_some() { return Ty::Empty; }
                    if y == Ty::Void { return self.ty_wrong(*pos, "a map value is given nothing".into()); }
                    t = match join(&t, &y) { Some(j) => j, None => return self.ty_wrong(*pos, format!("a map holds {} and {}", t.show(), y.show())) };
                }
                Ty::Map(Box::new(settle(t)))
            }
            Expr::TupleGet(a, i, pos) => { let t = self.expr(a, ctx); self.tuple_item(t, *i, *pos) }
            Expr::Length(a, pos) => match self.expr(a, ctx) {
                Ty::List(_) | Ty::Map(_) | Ty::Str | Ty::Empty => Ty::Int,
                x => self.ty_wrong(*pos, format!(".Length takes a list, a map or a string, not {}", x.show())),
            },
            Expr::Interp(parts, pos) => {
                for p in parts {
                    if let IPart::Ex(x) = p {
                        let t = self.expr(x, ctx);
                        if !matches!(t, Ty::Int | Ty::Float | Ty::Str | Ty::Empty) { return self.ty_wrong(*pos, format!("{{}} in text takes an int, a float or a string, not {}", t.show())); }
                    }
                }
                Ty::Str
            }
            Expr::If(arms, els, _) => {
                let mut ts = Vec::new();
                for (c, b) in arms {
                    let n = self.scope.len();
                    self.conditions(c);
                    ts.push(self.block(b, ctx));
                    self.scope.truncate(n);
                }
                match els {
                    Some(b) => {
                        ts.push(self.block(b, ctx));
                        let mut t = ts[0].clone();
                        for x in &ts[1..] { t = match join(&t, x) { Some(j) => j, None => return Ty::Void }; }
                        t
                    }
                    None => Ty::Void,
                }
            }
            Expr::For(gen, filters, body, pos) | Expr::First(gen, filters, body, pos) => {
                let first = matches!(e, Expr::First(..));
                if first { self.outside(ctx, *pos, "first (it fails when no item passes)"); }
                let n = self.scope.len();
                match gen {
                    Gen::Each { index, var, list } => {
                        let (it, xt) = match self.expr(list, ctx) {
                            Ty::List(x) => (Ty::Int, *x),
                            Ty::Map(x) => (Ty::Str, *x),
                            Ty::Empty => (Ty::Empty, Ty::Empty),
                            x => { let w = format!("{} goes through a list or a map, not {}", if first { "first" } else { "for" }, x.show()); self.ty_wrong(*pos, w); (Ty::Empty, Ty::Empty) }
                        };
                        if let Some(i) = index { self.bind(i, false, it, *pos); }
                        self.bind(var, false, xt, *pos);
                    }
                    Gen::Range { var, from, to } => {
                        self.want(from, &Ty::Int, ctx, *pos, "a range's start");
                        self.want(to, &Ty::Int, ctx, *pos, "a range's end");
                        self.bind(var, false, Ty::Int, *pos);
                    }
                }
                let what = if first { "first" } else { "for" };
                for s in filters { if let Stmt::Set(_, _, _, _, p) = s { self.fail("SET_IN_FILTER", *p, format!("a set in a {} filter", what)); } }
                self.conditions(filters);
                // a break inside the body can't end a loop outside the for; a return may leave it
                let saved = (self.loops, self.loop_wall);
                self.loops = 0;
                self.loop_wall = if first { "a first" } else { "a for" };
                let t = self.block(body, ctx);
                (self.loops, self.loop_wall) = saved;
                self.scope.truncate(n);
                if first { t } else if t == Ty::Void { Ty::Void } else { Ty::List(Box::new(settle(t))) }
            }
            Expr::Block(b) => self.block(b, ctx),
            Expr::Opt(b, pos) => {
                let t = self.closed("an option", |c| c.block(b, true));
                if t == Ty::Void { return self.ty_wrong(*pos, "option{} is given nothing".into()); }
                Ty::Opt(Box::new(settle(t)))
            }
            Expr::Loop(body, pos) => {
                if body.iter().all(|s| matches!(s, Stmt::Break(_))) { self.fail("NO_EXIT", *pos, "a loop with nothing in it but break".into()); return Ty::Void; }
                self.breaks.push(0);
                let r0 = self.returns;
                let saved = (self.loops, self.loop_wall);
                self.loops += 1;
                self.block(body, ctx);
                (self.loops, self.loop_wall) = saved;
                let b = self.breaks.pop().unwrap_or(0);
                if b == 0 && self.returns == r0 { self.fail("NO_EXIT", *pos, "a loop with no break or return".into()); }
                // a loop that only a return ends never gives a value where it stands
                if b == 0 { Ty::Empty } else { Ty::Void }
            }
            Expr::Case(x, arms, pos) => self.case(x, arms, *pos, ctx),
            Expr::Spawn(b, pos) => self.spawn(b, *pos, ctx),
            Expr::Await(x, pos) => {
                self.async_step(*pos, "uses Await");
                match self.expr(x, ctx) {
                    Ty::Task(t) => *t,
                    Ty::Empty => Ty::Empty,
                    y => self.ty_wrong(*pos, format!("Await waits for a task, not {}", y.show())),
                }
            }
            Expr::Conc(k, arms, pos) => self.conc(*k, arms, *pos, ctx),
            Expr::Branch(b, pos) => {
                self.async_step(*pos, "uses branch");
                if !b.iter().any(|s| suspends_in_s(s, &|n| self.sigs.iter().any(|x| x.name == n && x.suspends))) { self.fail("ARMS", *pos, "a branch with nothing that suspends".into()); return Ty::Void; }
                self.arm("a branch", |c| { c.block(b, ctx); });
                Ty::Void
            }
            Expr::Construct(n, fields, pos) => {
                let want: Vec<(String, Ty)> = match self.types.fields(n) {
                    Some(f) => f.to_vec(),
                    None => {
                        let (code, w) = match ty_ok(&Ty::Named(n.clone()), self.types, self.left_types, false) { Err(x) => x, Ok(_) => ("TYPE", format!("{} is an enum, not a struct", n)) };
                        self.fail(code, *pos, w);
                        return Ty::Empty;
                    }
                };
                for (i, (f, x, p)) in fields.iter().enumerate() {
                    match want.iter().find(|w| w.0 == *f) {
                        None => { self.fail("UNKNOWN_FIELD", *p, format!("{} has no field {}", n, f)); return Ty::Empty; }
                        Some((_, t)) => {
                            if fields[..i].iter().any(|y| y.0 == *f) { self.fail("FIELDS", *p, format!("{} is given twice", f)); return Ty::Empty; }
                            self.want(x, t, ctx, *p, f);
                        }
                    }
                }
                if let Some((f, _)) = want.iter().find(|w| !fields.iter().any(|y| y.0 == w.0)) { self.fail("FIELDS", *pos, format!("{} isn't given", f)); }
                Ty::Named(n.clone())
            }
        }
    }
    /// `case (X) { P => A, ... }`: X is an int, a string, a logic value or an enum; each pattern is of X's type and given
    /// once; `_` is last and only where a value is left unmatched; a case that doesn't match every value can fail.
    fn case(&mut self, x: &Expr, arms: &[(Pat, Pos, Expr)], pos: Pos, ctx: bool) -> Ty {
        let t = settle(self.expr(x, ctx));
        if self.err.is_some() { return Ty::Empty; }
        let values: Option<Vec<String>> = match &t {
            Ty::Named(n) => match self.types.values(n) { Some(v) => Some(v.to_vec()), None => return self.case_wrong(pos, &t) },
            Ty::Int | Ty::Str | Ty::Logic => None,
            _ => return self.case_wrong(pos, &t),
        };
        if arms.is_empty() { self.fail("CASE", pos, "a case with no arms".into()); return Ty::Empty; }
        for (k, (p, at, _)) in arms.iter().enumerate() {
            let fits = match (p, &t) {
                (Pat::Any, _) => true,
                (Pat::Int(_), Ty::Int) | (Pat::Str(_), Ty::Str) | (Pat::Bool(_), Ty::Logic) => true,
                (Pat::Enum(e, v), Ty::Named(n)) => {
                    if e != n { false }
                    else if !values.as_ref().map_or(false, |l| l.contains(v)) { self.fail("UNKNOWN_FIELD", *at, format!("{} has no value {}", n, v)); return Ty::Empty; }
                    else { true }
                }
                _ => false,
            };
            if !fits { self.fail("CASE", *at, format!("a pattern that isn't {}", t.show())); return Ty::Empty; }
            if arms[..k].iter().any(|a| a.0 == *p) { self.fail("CASE", *at, "a pattern given twice".into()); return Ty::Empty; }
            if matches!(p, Pat::Any) && k + 1 < arms.len() { self.fail("CASE", *at, "_ isn't the last pattern".into()); return Ty::Empty; }
        }
        let has = |p: Pat| arms.iter().any(|a| a.0 == p);
        let all = match (&t, &values) {
            (_, Some(vals)) => vals.iter().all(|v| arms.iter().any(|a| matches!(&a.0, Pat::Enum(_, x) if x == v))),
            (Ty::Logic, _) => has(Pat::Bool(true)) && has(Pat::Bool(false)),
            _ => false,
        };
        let any = has(Pat::Any);
        if any && all { let at = arms.last().map_or(pos, |a| a.1); self.fail("CASE", at, "_ is never reached".into()); return Ty::Empty; }
        if !any && !all { self.outside(ctx, pos, "case (it fails when no pattern matches)"); }
        let mut out: Option<Ty> = None;
        for (_, _, e) in arms {
            let n = self.scope.len();
            let y = self.expr(e, ctx);
            self.scope.truncate(n);
            out = Some(match out { None => y, Some(o) => match join(&o, &y) { Some(j) => j, None => return Ty::Void } });
        }
        out.unwrap_or(Ty::Void)
    }
    /// A step only a `<suspends>` function may take (`what` says which).
    fn async_step(&mut self, pos: Pos, what: &str) {
        if !self.suspends { let w = format!("{} isn't <suspends> and {}", self.name, what); self.fail("EFFECT", pos, w); }
    }
    /// Checks `f` as the inside of an arm or a branch (`what`): `break` and `return` can't leave it, and `set` can't change
    /// a name from outside it.
    fn arm<X>(&mut self, what: &'static str, f: impl FnOnce(&mut Self) -> X) -> X {
        let saved = (self.arm_floor, self.arm_what);
        self.arm_floor = self.scope.len(); self.arm_what = what;
        let r = self.closed(what, f);
        (self.arm_floor, self.arm_what) = saved;
        r
    }
    /// `spawn{ F(X) }`: one call to a `<suspends>` function, outside every failure context and defer; gives `task(t)`.
    fn spawn(&mut self, b: &[Stmt], pos: Pos, ctx: bool) -> Ty {
        if ctx { self.fail("SPAWN", pos, "spawn inside a failure context".into()); return Ty::Empty; }
        if self.in_defer { self.fail("SPAWN", pos, "spawn inside a defer".into()); return Ty::Empty; }
        match b {
            [Stmt::Ex(Expr::Call(n, a, k, false, p))] if self.has(n).is_none() && self.sigs.iter().any(|s| s.name == *n && s.suspends) => {
                self.spawning = true;
                let t = self.call(n, a, k, false, *p, ctx);
                Ty::Task(Box::new(t))
            }
            _ => { self.fail("SPAWN", pos, "spawn takes one call to a <suspends> function".into()); Ty::Empty }
        }
    }
    /// `sync`, `race` or `rush`: two arms or more, each an expression that suspends. `sync` gives a tuple of its arms'
    /// values; `race` and `rush` give the value of the arm that ends first. Either gives nothing when an arm does.
    fn conc(&mut self, k: Conc, arms: &[Stmt], pos: Pos, ctx: bool) -> Ty {
        self.async_step(pos, &format!("uses {}", k.name()));
        if arms.len() < 2 { self.fail("ARMS", pos, format!("{} has fewer than two arms", k.name())); return Ty::Empty; }
        let what: &'static str = match k { Conc::Sync => "an arm of sync", Conc::Race => "an arm of race", Conc::Rush => "an arm of rush" };
        let mut ts = Vec::with_capacity(arms.len());
        for s in arms {
            let e = match s {
                Stmt::Ex(e) => e,
                _ => { self.fail("ARMS", pos, format!("{} is a statement, not an expression", what)); return Ty::Empty; }
            };
            if !self.susp(e) {
                let p = crate::eval::pos_of(e);
                self.fail("ARMS", if p.line == 0 { pos } else { p }, format!("{} that doesn't suspend", what));
                return Ty::Empty;
            }
            ts.push(self.arm(what, |c| c.expr(e, ctx)));
        }
        if self.err.is_some() || ts.iter().any(|t| *t == Ty::Void) { return Ty::Void; }
        match k {
            Conc::Sync => Ty::Tuple(ts.into_iter().map(settle).collect()),
            Conc::Race | Conc::Rush => {
                let mut t = ts[0].clone();
                for x in &ts[1..] {
                    t = match join(&t, x) { Some(j) => j, None => return self.ty_wrong(pos, format!("{}'s arms give {} and {}", k.name(), t.show(), x.show())) };
                }
                settle(t)
            }
        }
    }
    /// What a suspending step is called in a message, or None when `e` isn't one: `Sleep`, a call to a `<suspends>`
    /// function, `Await`, `sync`, `race`, `rush` or `branch`. (`spawn` isn't: it starts its task and goes on.)
    fn suspending(&self, e: &Expr) -> Option<String> {
        match e {
            Expr::Call(n, ..) if n == "Sleep" || crate::task::is_host(n) => Some(n.clone()),
            Expr::Call(n, ..) if self.sigs.iter().any(|s| s.name == *n && s.suspends) => Some(format!("calling {}", n)),
            Expr::Await(..) => Some("Await".into()),
            Expr::Conc(k, ..) => Some(k.name().into()),
            Expr::Branch(..) => Some("branch".into()),
            _ => None,
        }
    }
    fn susp(&self, e: &Expr) -> bool { suspends_in(e, &|n| self.sigs.iter().any(|s| s.name == n && s.suspends)) }
    /// Where a `<suspends>` function may suspend: never in a failure context or a defer, and only where a whole value
    /// stands (`ok`): a statement, the value bound or returned, the value `set` gives a var, an arm, or the bodies of the
    /// `if`, `for`, `loop`, `case` and block standing there. Never inside a larger expression.
    fn spots(&mut self, e: &Expr, ok: bool, ctx: bool, def: bool) {
        if self.err.is_some() { return; }
        if let Some(w) = self.suspending(e) {
            let p = crate::eval::pos_of(e);
            if ctx { self.fail("SUSPENDS", p, format!("{} suspends inside a failure context", w)); }
            else if def { self.fail("SUSPENDS", p, format!("{} suspends inside a defer", w)); }
            else if !ok { self.fail("SUSPENDS", p, format!("{} suspends inside a larger expression", w)); }
        }
        let no = |c: &mut Self, x: &Expr| c.spots(x, false, ctx, def);
        match e {
            Expr::Call(_, a, k, _, _) => { for x in a { no(self, x); } for (_, x) in k { no(self, x); } }
            Expr::Await(a, _) | Expr::Field(a, _, _) | Expr::Query(a, _) | Expr::Neg(a, _) | Expr::Length(a, _) | Expr::TupleGet(a, _, _) => no(self, a),
            Expr::Conc(_, arms, _) => self.spots_ss(arms, true, ctx, def),
            Expr::Branch(b, _) => self.spots_ss(b, true, ctx, def),
            // the call a spawn starts is its task's, not a step here; its arguments are
            Expr::Spawn(b, _) => for s in b {
                match s { Stmt::Ex(Expr::Call(_, a, k, _, _)) => { for x in a { no(self, x); } for (_, x) in k { no(self, x); } } _ => self.spots_ss(std::slice::from_ref(s), false, ctx, def) }
            },
            Expr::If(arms, els, _) => {
                for (c, b) in arms { self.spots_ss(c, false, true, def); self.spots_ss(b, ok, ctx, def); }
                if let Some(b) = els { self.spots_ss(b, ok, ctx, def); }
            }
            Expr::For(g, f, b, _) | Expr::First(g, f, b, _) => {
                match g { Gen::Each { list, .. } => no(self, list), Gen::Range { from, to, .. } => { no(self, from); no(self, to); } }
                self.spots_ss(f, false, true, def);
                self.spots_ss(b, ok && matches!(e, Expr::For(..)), ctx, def);
            }
            Expr::Loop(b, _) | Expr::Block(b) => self.spots_ss(b, ok, ctx, def),
            Expr::Case(x, arms, _) => { no(self, x); for (_, _, y) in arms { self.spots(y, ok, ctx, def); } }
            Expr::Opt(b, _) => self.spots_ss(b, false, true, def),
            Expr::Or(a, b, _) => { self.spots(a, false, true, def); no(self, b); }
            Expr::Not(a, _) => self.spots(a, false, true, def),
            Expr::At(_, s, _) => for z in s { if let Seg::Ex(y) = z { no(self, y); } },
            Expr::Index(a, b, _) | Expr::Bin(_, a, b, _) | Expr::Cmp(_, a, b, _) | Expr::And(a, b) => { no(self, a); no(self, b); }
            Expr::List(l) | Expr::Tuple(l, _) => for x in l { no(self, x); },
            Expr::Interp(parts, _) => for p in parts { if let IPart::Ex(y) = p { no(self, y); } },
            Expr::Map(kv, _) => for (k, v) in kv { no(self, k); no(self, v); },
            Expr::Construct(_, f, _) => for (_, y, _) in f { no(self, y); },
            Expr::Int(_) | Expr::Float(_) | Expr::Str(_) | Expr::Bool(_) | Expr::Name(..) => {}
        }
    }
    fn spots_ss(&mut self, l: &[Stmt], ok: bool, ctx: bool, def: bool) {
        for s in l {
            match s {
                Stmt::Bind(_, _, x, _, _) | Stmt::Ex(x) | Stmt::Return(Some(x), _) => self.spots(x, ok, ctx, def),
                Stmt::Set(root, segs, _, v, _) => {
                    for z in segs { if let Seg::Ex(y) = z { self.spots(y, false, ctx, def); } }
                    let var = matches!(root, Root::Local(_)) && segs.iter().all(|z| matches!(z, Seg::Lit(_)));
                    self.spots(v, ok && var, ctx, def);
                }
                Stmt::Defer(b, _) => self.spots_ss(b, false, ctx, true),
                Stmt::Break(_) | Stmt::Return(None, _) => {}
            }
        }
    }
    fn case_wrong(&mut self, pos: Pos, t: &Ty) -> Ty { self.ty_wrong(pos, format!("case matches an int, a string, a logic value or an enum, not {}", t.show())) }
    fn tuple_item(&mut self, t: Ty, i: usize, pos: Pos) -> Ty {
        match t {
            Ty::Tuple(l) => match l.get(i) { Some(x) => x.clone(), None => self.ty_wrong(pos, format!("the tuple has {} items", l.len())) },
            Ty::Empty => Ty::Empty,
            x => self.ty_wrong(pos, format!("({}) reads a tuple, not {}", i, x.show())),
        }
    }
    fn call(&mut self, n: &str, args: &[Expr], named: &[(String, Expr)], brackets: bool, pos: Pos, ctx: bool) -> Ty {
        let spawning = std::mem::replace(&mut self.spawning, false);
        if let Some((_, t)) = self.has(n) {
            // x[i] on a local is an index; x(0) is a tuple's item
            if brackets && args.len() == 1 && named.is_empty() {
                self.outside(ctx, pos, "indexing");
                return self.part(t, &Seg::Ex(args[0].clone()), ctx, pos);
            }
            if let (false, [Expr::Int(i)], true) = (brackets, args, named.is_empty()) {
                if (0..1_000_000_000).contains(i) { return self.tuple_item(t, *i as usize, pos); }
            }
            self.fail("NOT_A_FUNCTION", pos, format!("{} is a value, not a function", n));
            return Ty::Empty;
        }
        if let Some((np, fails)) = builtin(n) {
            if n == "Sleep" || crate::task::is_host(n) { self.async_step(pos, &format!("calls {}", n)); }
            if np != args.len() { self.fail("ARITY", pos, format!("{} takes {} argument(s), given {}", n, np, args.len())); return Ty::Empty; }
            if let Some((k, _)) = named.first() { self.fail("ARITY", pos, format!("{} has no ?{}", n, k)); return Ty::Empty; }
            let tys: Vec<Ty> = args.iter().map(|a| self.expr(a, ctx)).collect();
            if self.err.is_some() { return Ty::Empty; }
            if fails && !brackets { self.fail("CALL_BRACKETS", pos, format!("{} can fail and is called with parentheses", n)); return Ty::Empty; }
            if !fails && brackets { self.fail("CALL_BRACKETS", pos, format!("{} can't fail and is called with brackets", n)); return Ty::Empty; }
            if fails { self.outside(ctx, pos, &format!("calling {}", n)); }
            return match builtin_ty(n, &tys, self.types) {
                Ok(t) => { if n == "Sum" && t == Ty::Float { self.float_sums.push(pos); } t }
                Err(w) => self.ty_wrong(pos, w),
            };
        }
        let s = match self.sigs.iter().find(|s| s.name == *n) {
            Some(s) => s.clone(),
            None => {
                self.fail("UNKNOWN_FUNCTION", pos, format!("there is no function {}", n));
                return Ty::Empty;
            }
        };
        if s.params.len() != args.len() { self.fail("ARITY", pos, format!("{} takes {} argument(s), given {}", n, s.params.len(), args.len())); return Ty::Empty; }
        for (i, (k, _)) in named.iter().enumerate() {
            if !s.named.iter().any(|x| x.0 == *k) { self.fail("ARITY", pos, format!("{} has no ?{}", n, k)); return Ty::Empty; }
            if named[..i].iter().any(|x| x.0 == *k) { self.fail("ARITY", pos, format!("?{} is given twice", k)); return Ty::Empty; }
        }
        if let Some((k, _)) = s.named.iter().find(|k| !named.iter().any(|x| x.0 == k.0)) { self.fail("ARITY", pos, format!("?{} isn't given", k)); return Ty::Empty; }
        for (i, (a, t)) in args.iter().zip(s.params.iter()).enumerate() { self.want(a, t, ctx, pos, &format!("{}'s argument {}", n, i + 1)); }
        for (k, a) in named { let t = s.named.iter().find(|x| x.0 == *k).map(|x| x.1.clone()).unwrap_or(Ty::Empty); self.want(a, &t, ctx, pos, &format!("{}'s ?{}", n, k)); }
        if s.fails && !brackets { self.fail("CALL_BRACKETS", pos, format!("{} can fail and is called with parentheses", n)); return Ty::Empty; }
        if !s.fails && brackets { self.fail("CALL_BRACKETS", pos, format!("{} can't fail and is called with brackets", n)); return Ty::Empty; }
        if s.heap > self.heap { self.needs(s.heap, pos, &format!("calls {}, which is <{}>", n, s.heap.name())); return Ty::Empty; }
        // another circuit's shared write function is called only when the caller's app lists it
        let unit = Grants::unit(self.name);
        if s.heap == Heap::Transacts && Grants::unit(n) != unit && !self.grants.lists(unit, n) {
            let w = format!("calls {}, a shared write function {} doesn't list", n, self.whose());
            self.fail("UNLISTED", pos, w);
            return Ty::Empty;
        }
        if s.suspends && !spawning { self.async_step(pos, &format!("calls {}, which is <suspends>", n)); }
        if s.fails { self.outside(ctx, pos, &format!("calling {}", n)); }
        s.result
    }
}

/// A step that suspends on its own: `Sleep`, a call to a `<suspends>` function (`is`), `Await`, `sync`, `race`, `rush`
/// or `branch`. (`spawn` isn't: it starts its task and goes on.)
pub fn suspending_step(e: &Expr, is: &dyn Fn(&str) -> bool) -> bool {
    match e {
        Expr::Call(n, ..) => n == "Sleep" || crate::task::is_host(n) || is(n),
        Expr::Await(..) | Expr::Conc(..) | Expr::Branch(..) => true,
        _ => false,
    }
}

/// `e` holds a step that suspends (not counting what a `spawn` runs); `is` tells the `<suspends>` functions.
pub fn suspends_in(e: &Expr, is: &dyn Fn(&str) -> bool) -> bool {
    if suspending_step(e, is) { return true; }
    let ss = |l: &[Stmt]| l.iter().any(|s| suspends_in_s(s, is));
    let x = |y: &Expr| suspends_in(y, is);
    match e {
        Expr::Spawn(..) => false,
        Expr::Call(_, a, k, _, _) => a.iter().chain(k.iter().map(|z| &z.1)).any(x),
        Expr::At(_, s, _) => s.iter().any(|z| matches!(z, Seg::Ex(y) if x(y))),
        Expr::Field(a, _, _) | Expr::Query(a, _) | Expr::Neg(a, _) | Expr::Not(a, _) | Expr::Length(a, _) | Expr::TupleGet(a, _, _) | Expr::Await(a, _) => x(a),
        Expr::Index(a, b, _) | Expr::Bin(_, a, b, _) | Expr::Cmp(_, a, b, _) | Expr::And(a, b) | Expr::Or(a, b, _) => x(a) || x(b),
        Expr::List(l) | Expr::Tuple(l, _) => l.iter().any(x),
        Expr::Interp(parts, _) => parts.iter().any(|p| matches!(p, IPart::Ex(y) if x(y))),
        Expr::If(arms, els, _) => arms.iter().any(|(c, b)| ss(c) || ss(b)) || els.as_ref().map_or(false, |b| ss(b)),
        Expr::For(g, f, b, _) | Expr::First(g, f, b, _) => {
            let from = match g { Gen::Each { list, .. } => x(list), Gen::Range { from, to, .. } => x(from) || x(to) };
            from || ss(f) || ss(b)
        }
        Expr::Block(b) | Expr::Opt(b, _) | Expr::Loop(b, _) | Expr::Conc(_, b, _) | Expr::Branch(b, _) => ss(b),
        Expr::Map(kv, _) => kv.iter().any(|(k, v)| x(k) || x(v)),
        Expr::Construct(_, f, _) => f.iter().any(|(_, y, _)| x(y)),
        Expr::Case(c, arms, _) => x(c) || arms.iter().any(|(_, _, y)| x(y)),
        Expr::Int(_) | Expr::Float(_) | Expr::Str(_) | Expr::Bool(_) | Expr::Name(..) => false,
    }
}

/// A statement holds a step that suspends.
pub fn suspends_in_s(s: &Stmt, is: &dyn Fn(&str) -> bool) -> bool {
    match s {
        Stmt::Bind(_, _, x, _, _) | Stmt::Ex(x) | Stmt::Return(Some(x), _) => suspends_in(x, is),
        Stmt::Set(_, segs, _, v, _) => segs.iter().any(|z| matches!(z, Seg::Ex(y) if suspends_in(y, is))) || suspends_in(v, is),
        Stmt::Defer(b, _) => b.iter().any(|x| suspends_in_s(x, is)),
        Stmt::Break(_) | Stmt::Return(None, _) => false,
    }
}
