//! Checker. Runs when a circuit loads, declaration by declaration; a declaration that fails a check is left out and
//! the rest load. It checks, as Verse does:
//!
//! - Effects. Every function says what it may do to the Atlas with exactly one of `<computes>` (it doesn't touch the
//!   Atlas), `<reads>` (it reads `Atlas` paths) or `<transacts>` (it reads them and changes them with `set`), and
//!   `<decides>` when it can fail. A var of the function's own may be changed with `set` whatever its effect. Exp7 has no implied effect: a function with none of the three is left out. A function may only call
//!   functions whose effect is the same as its own or smaller (computes < reads < transacts).
//! - Failure. A step that can fail may only be used inside a failure context, so a failure never travels out of a place
//!   that isn't marked as able to fail. Failure contexts: a `<decides>` function's body, an `if (...)` condition, a
//!   `for (...)` or `first (...)` filter, the operand of `not` and the left side of `or`. Everything nested in a
//!   context is inside it. A function without `<decides>` is not a context: it can't fail on data.
//! - Named parameters (`?N`). Every one is given at every call, once, after the positional arguments; none has a
//!   default value.
//! - Subscriptions (`Event.Subscribe(Handler)`). The handler is a `<transacts>` function in this circuit.
//! - State. `set` changes a name bound with `var`, a part of one, or a place in the Atlas; never a parameter or a name
//!   bound with `:=`. Changing a part (`set X[K] = V`) and anything in the Atlas can fail. `option{}` is a failure
//!   context.
//!
//! Messages say what is wrong and nothing more.

use crate::lex::{Pos, KEYWORDS};
use crate::parse::{Bin, Decl, Expr, Gen, Invalid, IPart, Root, Seg, SetOp, Stmt};

/// Built-in functions: name, number of arguments, whether it can fail (called with brackets). Verse's own names where
/// Verse has the function (`Min`, `Max`, `Abs`, `Floor`, `Ceil`, `Round`, `Int`, `ToString`); Exp7's library
/// functions are named the Verse way (`Clamp01`, `Sum`, `Keys`, `AsNumber`, `AsString`, `AsArray`).
pub const BUILTINS: &[(&str, usize, bool)] = &[
    ("Min", 2, false), ("Max", 2, false), ("Abs", 1, false), ("Clamp01", 1, false), ("Sum", 1, false), ("Keys", 1, false),
    ("ToString", 1, false),
    ("Floor", 1, true), ("Ceil", 1, true), ("Round", 1, true), ("Int", 1, true),
    ("AsNumber", 1, true), ("AsString", 1, true), ("AsArray", 1, true),
];

/// What a function may do to the atlas, smallest first.
#[derive(Clone, Copy, Debug, PartialEq, PartialOrd)]
pub enum Heap { Computes, Reads, Transacts }

impl Heap {
    pub fn name(self) -> &'static str { match self { Heap::Computes => "computes", Heap::Reads => "reads", Heap::Transacts => "transacts" } }
}

/// Effects Verse has that Exp7 doesn't allow.
const REFUSED_EFFECTS: &[&str] = &["writes", "allocates", "suspends", "converges", "predicts"];

/// A function's effects: its heap effect and whether it can fail; or why they are refused.
pub fn effects(name: &str, l: &[(String, Pos)], at: Pos) -> Result<(Heap, bool), (Pos, String)> {
    let mut heap: Option<(Heap, Pos)> = None;
    let mut decides = false;
    for (i, (e, p)) in l.iter().enumerate() {
        if l[..i].iter().any(|(x, _)| x == e) { return Err((*p, format!("<{}> is given twice", e))); }
        let h = match e.as_str() {
            "computes" => Heap::Computes, "reads" => Heap::Reads, "transacts" => Heap::Transacts,
            "decides" => { decides = true; continue; }
            x if REFUSED_EFFECTS.contains(&x) => return Err((*p, format!("<{}> isn't an Exp7 effect", x))),
            x => return Err((*p, format!("there is no effect <{}>", x))),
        };
        if let Some((o, _)) = heap { return Err((*p, format!("{} is <{}> and <{}>", name, o.name(), h.name()))); }
        heap = Some((h, *p));
    }
    match heap { Some((h, _)) => Ok((h, decides)), None => Err((at, format!("{} has no <computes>, <reads> or <transacts>", name))) }
}

#[derive(Clone, Debug)]
pub struct FnSig { pub name: String, pub params: usize, pub named: Vec<String>, pub fails: bool, pub heap: Heap }

pub fn builtin(name: &str) -> Option<(usize, bool)> { BUILTINS.iter().find(|b| b.0 == name).map(|b| (b.1, b.2)) }

fn invalid(d: &Decl, code: &'static str, pos: Pos, detail: String) -> Invalid { Invalid { code, pos, detail, kind: d.kind().into(), name: d.name().into() } }

/// Checks every declaration. Returns the ones that pass, in file order, and adds the rest to `bad`.
pub fn check(decls: Vec<Decl>, bad: &mut Vec<Invalid>) -> Vec<Decl> {
    // 1. names and effects: a function name is used once and never a built-in's; its effects are valid; an event has
    //    each handler once
    let mut sigs: Vec<FnSig> = Vec::new();
    // functions that didn't parse or whose effects are refused: calling one is CALLS_LEFT_OUT
    let mut left: Vec<String> = bad.iter().filter(|b| b.kind == "function" && !b.name.is_empty()).map(|b| b.name.clone()).collect();
    let mut first: Vec<Option<Invalid>> = Vec::new();
    let mut subs: Vec<(&str, &str)> = Vec::new();
    for d in &decls {
        let mut why: Option<Invalid> = None;
        match d {
            Decl::Func { name, params, named, effects: eff, pos, .. } => {
                let all: Vec<&String> = params.iter().chain(named.iter()).collect();
                if builtin(name).is_some() { why = Some(invalid(d, "NAME_TAKEN", *pos, format!("{} is a built-in function's name", name))); }
                else if sigs.iter().any(|s| s.name == *name) { why = Some(invalid(d, "NAME_TAKEN", *pos, format!("{} is declared twice; the first one is kept", name))); }
                else if let Some(p) = all.iter().enumerate().find(|(i, p)| all[..*i].contains(p)).map(|x| x.1) {
                    why = Some(invalid(d, "NAME_TAKEN", *pos, format!("parameter {} is named twice", p)));
                } else {
                    match effects(name, eff, *pos) {
                        Ok((heap, fails)) => sigs.push(FnSig { name: name.clone(), params: params.len(), named: named.clone(), fails, heap }),
                        Err((p, w)) => { why = Some(invalid(d, "EFFECT", p, w)); left.push(name.clone()); }
                    }
                }
            }
            Decl::Subscribe { event, handler, pos, .. } => {
                if subs.contains(&(event.as_str(), handler.as_str())) { why = Some(invalid(d, "NAME_TAKEN", *pos, format!("{} already subscribes to {}", handler, event))); }
                else { subs.push((event, handler)); }
            }
        }
        first.push(why);
    }
    left.retain(|n| !sigs.iter().any(|s| s.name == *n));
    // 2. bodies and handlers. A declaration that calls a function left out is left out as well (fail first: found at
    //    load, not later).
    let mut ok: Vec<bool> = first.iter().map(|n| n.is_none()).collect();
    let mut found: Vec<Option<Invalid>> = first;
    for (i, d) in decls.iter().enumerate() {
        if !ok[i] { continue; }
        if let Some((callee, pos)) = calls_any(d, &left) {
            ok[i] = false;
            found[i] = Some(invalid(d, "CALLS_LEFT_OUT", pos, format!("calls {}, which was left out", callee)));
            continue;
        }
        let mut c = Ck { sigs: &sigs, scope: Vec::new(), err: None, name: d.name(), heap: Heap::Computes };
        c.decl(d);
        if let Some((code, pos, detail)) = c.err { ok[i] = false; found[i] = Some(invalid(d, code, pos, detail)); }
    }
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
            Expr::Num(_) | Expr::Str(_) | Expr::Bool(_) | Expr::Name(..) => None,
        }
    }
    fn ss(l: &[Stmt], g: &[String]) -> Option<(String, Pos)> {
        l.iter().find_map(|s| match s {
            Stmt::Bind(_, x, _, _) | Stmt::Ex(x) => e(x, g),
            Stmt::Set(_, segs, _, v, _) => segs.iter().find_map(|z| if let Seg::Ex(y) = z { e(y, g) } else { None }).or_else(|| e(v, g)),
        })
    }
    match d {
        Decl::Func { body, .. } => e(body, gone),
        Decl::Subscribe { handler, hpos, .. } => if gone.contains(handler) { Some((handler.clone(), *hpos)) } else { None },
    }
}

/// A name in scope: its name and whether it is a var.
struct Ck<'a> { sigs: &'a [FnSig], scope: Vec<(String, bool)>, err: Option<(&'static str, Pos, String)>, name: &'a str, heap: Heap }

impl<'a> Ck<'a> {
    fn fail(&mut self, code: &'static str, pos: Pos, detail: String) { if self.err.is_none() { self.err = Some((code, pos, detail)); } }
    fn outside(&mut self, ctx: bool, pos: Pos, what: &str) {
        if !ctx { self.fail("FAILABLE_OUTSIDE", pos, format!("{} can fail outside a failure context", what)); }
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
    fn has(&self, n: &str) -> Option<bool> { self.scope.iter().rev().find(|s| s.0 == n).map(|s| s.1) }
    fn bind(&mut self, n: &str, var: bool, pos: Pos) {
        if KEYWORDS.contains(&n) { self.fail("NAME_TAKEN", pos, format!("{} is a keyword", n)); }
        else if self.has(n).is_some() { self.fail("NAME_TAKEN", pos, format!("{} is already a name here", n)); }
        else { self.scope.push((n.to_string(), var)); }
    }
    fn decl(&mut self, d: &Decl) {
        match d {
            Decl::Func { name, params, named, body, pos, .. } => {
                let sig = match self.sigs.iter().find(|s| s.name == *name) { Some(s) => s.clone(), None => return };
                self.heap = sig.heap;
                for p in params.iter().chain(named.iter()) { self.bind(p, false, *pos); }
                self.expr(body, sig.fails);
            }
            Decl::Subscribe { handler, hpos, .. } => match self.sigs.iter().find(|s| s.name == *handler) {
                None => self.fail("UNKNOWN_FUNCTION", *hpos, format!("there is no function {}", handler)),
                Some(s) if s.heap != Heap::Transacts => { let w = format!("{} is <{}>, not <transacts>", handler, s.heap.name()); self.fail("EFFECT", *hpos, w); }
                Some(_) => {}
            },
        }
    }
    /// statements in their own scope (bindings end with the block)
    fn stmts(&mut self, l: &[Stmt], ctx: bool) { for s in l { self.stmt(s, ctx); } }
    fn stmt(&mut self, s: &Stmt, ctx: bool) {
        match s {
            Stmt::Bind(n, e, var, pos) => { self.expr(e, ctx); self.bind(n, *var, *pos); }
            Stmt::Ex(e) => self.expr(e, ctx),
            Stmt::Set(root, segs, op, v, pos) => {
                for z in segs { if let Seg::Ex(x) = z { self.expr(x, ctx); } }
                self.expr(v, ctx);
                match root {
                    Root::Atlas => {
                        self.needs(Heap::Transacts, *pos, "changes the Atlas with set");
                        self.outside(ctx, *pos, "set on the Atlas");
                    }
                    Root::Local(n) => match self.has(n) {
                        None => self.fail("UNKNOWN_NAME", *pos, format!("{} isn't a parameter or a name bound with := or var", n)),
                        Some(false) => self.fail("NOT_VAR", *pos, format!("{} isn't a var", n)),
                        Some(true) => {
                            if !segs.is_empty() { self.outside(ctx, *pos, &format!("set on a part of {}", n)); }
                            if *op == SetOp::Div && !matches!(v, Expr::Num(x) if *x != 0.0) { self.outside(ctx, *pos, "dividing (by zero fails)"); }
                        }
                    },
                }
            }
        }
    }
    fn block(&mut self, l: &[Stmt], ctx: bool) { let n = self.scope.len(); self.stmts(l, ctx); self.scope.truncate(n); }
    fn expr(&mut self, e: &Expr, ctx: bool) {
        if self.err.is_some() { return; }
        match e {
            Expr::Num(_) | Expr::Str(_) | Expr::Bool(_) => {}
            Expr::Name(n, pos) => { if self.has(n).is_none() { self.fail("UNKNOWN_NAME", *pos, format!("{} isn't a parameter or a name bound with := or var", n)); } }
            Expr::At(_, segs, pos) => {
                self.needs(Heap::Reads, *pos, "reads the Atlas");
                self.outside(ctx, *pos, "reading the Atlas");
                for s in segs { if let Seg::Ex(x) = s { self.expr(x, ctx); } }
            }
            Expr::Field(a, f, pos) => { self.expr(a, ctx); self.outside(ctx, *pos, &format!("reading .{}", f)); }
            Expr::Index(a, i, pos) => { self.expr(a, ctx); self.expr(i, ctx); self.outside(ctx, *pos, "indexing"); }
            Expr::Query(a, pos) => { self.expr(a, ctx); self.outside(ctx, *pos, "?"); }
            Expr::Neg(a, pos) => { self.not_operand(a, *pos); self.expr(a, ctx) }
            Expr::Bin(op, a, b, pos) => {
                self.not_operand(a, *pos); self.not_operand(b, *pos);
                self.expr(a, ctx); self.expr(b, ctx);
                if *op == Bin::Div && !matches!(**b, Expr::Num(n) if n != 0.0) { self.outside(ctx, *pos, "dividing (by zero fails)"); }
            }
            Expr::Cmp(_, a, b, pos) => { self.not_operand(a, *pos); self.not_operand(b, *pos); self.expr(a, ctx); self.expr(b, ctx); self.outside(ctx, *pos, "a comparison"); }
            Expr::And(a, b) => { self.expr(a, ctx); self.expr(b, ctx); }
            Expr::Or(a, b, _) => { self.expr(a, true); self.expr(b, ctx); }
            Expr::Not(a, pos) => { self.expr(a, true); self.outside(ctx, *pos, "not"); }
            Expr::Call(n, args, named, brackets, pos) => {
                for a in args.iter().chain(named.iter().map(|x| &x.1)) { self.expr(a, ctx); }
                if self.has(n).is_some() {
                    // x[i] on a local is an index; x(0) is a tuple's item
                    if *brackets && args.len() == 1 && named.is_empty() { self.outside(ctx, *pos, "indexing"); return; }
                    if !*brackets && named.is_empty() && matches!(args.as_slice(), [Expr::Num(i)] if *i >= 0.0 && i.fract() == 0.0 && *i < 1e9) { return; }
                    self.fail("NOT_A_FUNCTION", *pos, format!("{} is a value, not a function", n));
                    return;
                }
                let (np, want, fails, heap) = match builtin(n) {
                    Some((p, f)) => (p, Vec::new(), f, Heap::Computes),
                    None => match self.sigs.iter().find(|s| s.name == *n) {
                        Some(s) => (s.params, s.named.clone(), s.fails, s.heap),
                        None => { self.fail("UNKNOWN_FUNCTION", *pos, format!("there is no function {}", n)); return; }
                    },
                };
                if np != args.len() { self.fail("ARITY", *pos, format!("{} takes {} argument(s), given {}", n, np, args.len())); return; }
                for (i, (k, _)) in named.iter().enumerate() {
                    if !want.contains(k) { self.fail("ARITY", *pos, format!("{} has no ?{}", n, k)); return; }
                    if named[..i].iter().any(|x| x.0 == *k) { self.fail("ARITY", *pos, format!("?{} is given twice", k)); return; }
                }
                if let Some(k) = want.iter().find(|k| !named.iter().any(|x| x.0 == **k)) { self.fail("ARITY", *pos, format!("?{} isn't given", k)); return; }
                if fails && !*brackets { self.fail("CALL_BRACKETS", *pos, format!("{} can fail and is called with parentheses", n)); return; }
                if !fails && *brackets { self.fail("CALL_BRACKETS", *pos, format!("{} can't fail and is called with brackets", n)); return; }
                if heap > self.heap { self.needs(heap, *pos, &format!("calls {}, which is <{}>", n, heap.name())); return; }
                if fails { self.outside(ctx, *pos, &format!("calling {}", n)); }
            }
            Expr::List(l) | Expr::Tuple(l, _) => for x in l { self.expr(x, ctx); },
            Expr::Map(kv, _) => for (k, v) in kv { self.expr(k, ctx); self.expr(v, ctx); },
            Expr::TupleGet(a, _, _) => self.expr(a, ctx),
            Expr::Length(a, _) => self.expr(a, ctx),
            Expr::Interp(parts, _) => for p in parts { if let IPart::Ex(x) = p { self.expr(x, ctx); } },
            Expr::If(arms, els, _) => {
                for (c, b) in arms {
                    let n = self.scope.len();
                    self.stmts(c, true);
                    self.block(b, ctx);
                    self.scope.truncate(n);
                }
                if let Some(b) = els { self.block(b, ctx); }
            }
            Expr::For(gen, filters, body, pos) | Expr::First(gen, filters, body, pos) => {
                let first = matches!(e, Expr::First(..));
                if first { self.outside(ctx, *pos, "first (it fails when no item passes)"); }
                let n = self.scope.len();
                match gen {
                    Gen::Each { index, var, list } => {
                        self.expr(list, ctx);
                        if let Some(i) = index { self.bind(i, false, *pos); }
                        self.bind(var, false, *pos);
                    }
                    Gen::Range { var, from, to } => { self.expr(from, ctx); self.expr(to, ctx); self.bind(var, false, *pos); }
                }
                let what = if first { "first" } else { "for" };
                for s in filters { if let Stmt::Set(_, _, _, _, p) = s { self.fail("SET_IN_FILTER", *p, format!("a set in a {} filter", what)); } }
                self.stmts(filters, true);
                self.block(body, ctx);
                self.scope.truncate(n);
            }
            Expr::Block(b) => self.block(b, ctx),
            Expr::Opt(b, _) => self.block(b, true),
        }
    }
}
