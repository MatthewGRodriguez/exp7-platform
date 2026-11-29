//! Checker. Runs when a circuit loads, declaration by declaration; a declaration that fails a check is left out and
//! the rest load. The central check is Verse's: a step that can fail may only be used inside a failure context, so a
//! failure never travels out of a place that isn't marked as able to fail.
//!
//! Failure contexts: a rule's `when` and body, a score's body, a `<decides>` function's body, an `if (...)` condition,
//! a `for (...)` filter, the operand of `not` and the left side of `or`. Everything nested in a context is inside it.
//! A plain `fn` (no `<decides>`) is not a context: it can't fail on data, so its callers rely on its value.

use crate::lex::{Pos, KEYWORDS};
use crate::parse::{Bin, Decl, Expr, Gen, Invalid, IPart, Seg, Stmt};

/// Built-in functions: name, number of arguments, whether it can fail (called with brackets). Verse's own names where
/// Verse has the function (`Min`, `Max`, `Abs`, `Floor`, `Ceil`, `Round`, `Int`, `ToString`); Exp7's library
/// functions are named the Verse way (`Clamp01`, `Sum`, `Keys`, `AsNumber`, `AsString`, `AsArray`).
pub const BUILTINS: &[(&str, usize, bool)] = &[
    ("Min", 2, false), ("Max", 2, false), ("Abs", 1, false), ("Clamp01", 1, false), ("Sum", 1, false), ("Keys", 1, false),
    ("ToString", 1, false),
    ("Floor", 1, true), ("Ceil", 1, true), ("Round", 1, true), ("Int", 1, true),
    ("AsNumber", 1, true), ("AsString", 1, true), ("AsArray", 1, true),
];

/// The v1 names, which are gone (no second spelling): only used to say what replaced them.
const OLD_NAMES: &[(&str, &str)] = &[
    ("min", "Min(A, B)"), ("max", "Max(A, B)"), ("abs", "Abs(X)"), ("clamp01", "Clamp01(X)"), ("sum", "Sum(L)"), ("keys", "Keys(R)"),
    ("floor", "Floor[X]"), ("ceil", "Ceil[X]"), ("round", "Round[X]"), ("int", "Int[X]"), ("len", "X.Length"), ("text", "ToString(X)"),
    ("num", "AsNumber[X]"), ("str", "AsString[X]"), ("list", "AsArray[X]"), ("last", "L[L.Length - 1]"),
];

#[derive(Clone, Debug)]
pub struct FnSig { pub name: String, pub params: usize, pub fails: bool }

pub fn builtin(name: &str) -> Option<(usize, bool)> { BUILTINS.iter().find(|b| b.0 == name).map(|b| (b.1, b.2)) }

/// Checks every declaration. Returns the ones that pass, in file order, and adds the rest to `bad`.
pub fn check(decls: Vec<Decl>, bad: &mut Vec<Invalid>) -> Vec<Decl> {
    // 1. names: a function or score name is used once, and never a built-in's or a keyword's
    let mut sigs: Vec<FnSig> = Vec::new();
    let mut named: Vec<Option<Invalid>> = Vec::new();
    for d in &decls {
        let mut why: Option<String> = None;
        if let Decl::Score { name, params, .. } | Decl::Fn { name, params, .. } = d {
            if builtin(name).is_some() { why = Some(format!("{} is a built-in function's name", name)); }
            else if sigs.iter().any(|s| s.name == *name) { why = Some(format!("{} is declared twice; the first one is kept", name)); }
            else { sigs.push(FnSig { name: name.clone(), params: params.len(), fails: matches!(d, Decl::Score { .. } | Decl::Fn { decides: true, .. }) }); }
        }
        if why.is_none() {
            let ps = match d { Decl::Score { params, .. } | Decl::Fn { params, .. } | Decl::Rule { params, .. } => params };
            for (i, p) in ps.iter().enumerate() { if ps[..i].contains(p) { why = Some(format!("parameter {} is named twice", p)); break; } }
        }
        named.push(why.map(|w| Invalid { code: "NAME_TAKEN", pos: d.pos(), detail: w, kind: d.kind().into(), name: d.name().into() }));
    }
    // 2. bodies. A declaration that calls a function left out is left out as well (fail first: found at load, not later).
    let mut ok: Vec<bool> = named.iter().map(|n| n.is_none()).collect();
    let mut found: Vec<Option<Invalid>> = named;
    // a declaration that didn't parse is left out too: calling it is CALLS_LEFT_OUT, not an unknown function
    let unparsed: Vec<String> = bad.iter().filter(|b| (b.kind == "score" || b.kind == "fn") && !b.name.is_empty() && !sigs.iter().any(|s| s.name == b.name))
        .map(|b| b.name.clone()).collect();
    for (i, d) in decls.iter().enumerate() {
        if !ok[i] { continue; }
        if let Some((callee, pos)) = calls_any(d, &unparsed) {
            ok[i] = false;
            found[i] = Some(Invalid { code: "CALLS_LEFT_OUT", pos, detail: format!("calls {}, which was left out", callee), kind: d.kind().into(), name: d.name().into() });
            continue;
        }
        let mut c = Ck { sigs: &sigs, scope: Vec::new(), err: None };
        c.decl(d);
        if let Some((code, pos, detail)) = c.err { ok[i] = false; found[i] = Some(Invalid { code, pos, detail, kind: d.kind().into(), name: d.name().into() }); }
    }
    loop {
        let kept: Vec<&str> = decls.iter().zip(ok.iter()).filter(|(d, k)| **k && !matches!(d, Decl::Rule { .. })).map(|(d, _)| d.name()).collect();
        let gone: Vec<String> = decls.iter().zip(ok.iter()).filter(|(d, k)| !**k && !matches!(d, Decl::Rule { .. }) && !kept.contains(&d.name())).map(|(d, _)| d.name().to_string()).collect();
        let mut changed = false;
        for (i, d) in decls.iter().enumerate() {
            if !ok[i] { continue; }
            if let Some((callee, pos)) = calls_any(d, &gone) {
                ok[i] = false; changed = true;
                found[i] = Some(Invalid { code: "CALLS_LEFT_OUT", pos, detail: format!("calls {}, which was left out", callee), kind: d.kind().into(), name: d.name().into() });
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
            Expr::Call(n, a, _, p) => { if g.contains(n) { return Some((n.clone(), *p)); } a.iter().find_map(|y| e(y, g)) }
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
            Expr::Block(b) => ss(b, g),
            Expr::Num(_) | Expr::Str(_) | Expr::Bool(_) | Expr::Name(..) => None,
        }
    }
    fn ss(l: &[Stmt], g: &[String]) -> Option<(String, Pos)> {
        l.iter().find_map(|s| match s { Stmt::Bind(_, x, _) | Stmt::Ex(x) => e(x, g), Stmt::Op(_, t, _, v, _) => e(t, g).or_else(|| e(v, g)) })
    }
    match d {
        Decl::Score { body, .. } | Decl::Fn { body, .. } => e(body, gone),
        Decl::Rule { when, body, .. } => ss(when, gone).or_else(|| ss(body, gone)),
    }
}

struct Ck<'a> { sigs: &'a [FnSig], scope: Vec<String>, err: Option<(&'static str, Pos, String)> }

impl<'a> Ck<'a> {
    fn fail(&mut self, code: &'static str, pos: Pos, detail: String) { if self.err.is_none() { self.err = Some((code, pos, detail)); } }
    fn outside(&mut self, ctx: bool, pos: Pos, what: &str) {
        if !ctx { self.fail("FAILABLE_OUTSIDE", pos, format!("{} can fail, so it belongs inside a failure context (if, for, when, a rule, a score or a <decides> function)", what)); }
    }
    /// `not` binds tighter than comparisons and arithmetic (as in Verse), so `not A = B` is `(not A) = B`: refused at load.
    fn not_operand(&mut self, e: &Expr, pos: Pos) {
        if let Expr::Not(..) = e {
            self.fail("NOT_OPERAND", pos, "not binds tighter than comparisons and arithmetic, so its value is used here; write not (A = B)".into());
        }
    }
    fn bind(&mut self, n: &str, pos: Pos) {
        if KEYWORDS.contains(&n) { self.fail("NAME_TAKEN", pos, format!("{} is a keyword", n)); }
        else if self.scope.iter().any(|s| s == n) { self.fail("NAME_TAKEN", pos, format!("{} is already a name here", n)); }
        else { self.scope.push(n.to_string()); }
    }
    fn decl(&mut self, d: &Decl) {
        match d {
            Decl::Score { params, body, .. } => { for p in params { self.bind(p, d.pos()); } self.expr(body, true, false); }
            Decl::Fn { params, body, decides, .. } => { for p in params { self.bind(p, d.pos()); } self.expr(body, *decides, false); }
            Decl::Rule { params, when, body, .. } => {
                for p in params { self.bind(p, d.pos()); }
                for s in when { if let Stmt::Op(_, _, _, _, pos) = s { self.fail("OP_IN_WHEN", *pos, "when only decides whether the rule runs; ops go in its body".into()); } }
                self.stmts(when, true, true);
                let n = self.scope.len(); self.stmts(body, true, true); self.scope.truncate(n);
            }
        }
    }
    /// statements in their own scope (bindings end with the block)
    fn stmts(&mut self, l: &[Stmt], ctx: bool, ops: bool) { for s in l { self.stmt(s, ctx, ops); } }
    fn stmt(&mut self, s: &Stmt, ctx: bool, ops: bool) {
        match s {
            Stmt::Bind(n, e, pos) => { self.expr(e, ctx, ops); self.bind(n, *pos); }
            Stmt::Ex(e) => self.expr(e, ctx, ops),
            Stmt::Op(k, t, _, v, pos) => {
                if !ops { self.fail("OP_OUTSIDE", *pos, format!("{} writes the atlas, which only a rule (on ...) may do", k.name())); }
                self.outside(ctx, *pos, k.name());
                self.expr(t, true, ops); self.expr(v, ctx, ops);
            }
        }
    }
    fn block(&mut self, l: &[Stmt], ctx: bool, ops: bool) { let n = self.scope.len(); self.stmts(l, ctx, ops); self.scope.truncate(n); }
    fn expr(&mut self, e: &Expr, ctx: bool, ops: bool) {
        if self.err.is_some() { return; }
        match e {
            Expr::Num(_) | Expr::Str(_) | Expr::Bool(_) => {}
            Expr::Name(n, pos) => { if !self.scope.iter().any(|s| s == n) { self.fail("UNKNOWN_NAME", *pos, format!("{} isn't a parameter or a name bound with :=", n)); } }
            Expr::At(_, segs, pos) => {
                self.outside(ctx, *pos, "reading the atlas (@)");
                for s in segs { if let Seg::Ex(x) = s { self.expr(x, ctx, ops); } }
            }
            Expr::Field(a, f, pos) => { self.expr(a, ctx, ops); self.outside(ctx, *pos, &format!("reading .{}", f)); }
            Expr::Index(a, i, pos) => { self.expr(a, ctx, ops); self.expr(i, ctx, ops); self.outside(ctx, *pos, "indexing"); }
            Expr::Query(a, pos) => { self.expr(a, ctx, ops); self.outside(ctx, *pos, "?"); }
            Expr::Neg(a, pos) => { self.not_operand(a, *pos); self.expr(a, ctx, ops) }
            Expr::Bin(op, a, b, pos) => {
                self.not_operand(a, *pos); self.not_operand(b, *pos);
                self.expr(a, ctx, ops); self.expr(b, ctx, ops);
                if *op == Bin::Div && !matches!(**b, Expr::Num(n) if n != 0.0) { self.outside(ctx, *pos, "dividing (by zero fails)"); }
            }
            Expr::Cmp(_, a, b, pos) => { self.not_operand(a, *pos); self.not_operand(b, *pos); self.expr(a, ctx, ops); self.expr(b, ctx, ops); self.outside(ctx, *pos, "a comparison"); }
            Expr::And(a, b) => { self.expr(a, ctx, ops); self.expr(b, ctx, ops); }
            Expr::Or(a, b, _) => { self.expr(a, true, ops); self.expr(b, ctx, ops); }
            Expr::Not(a, pos) => { self.expr(a, true, ops); self.outside(ctx, *pos, "not"); }
            Expr::Call(n, args, brackets, pos) => {
                for a in args { self.expr(a, ctx, ops); }
                if self.scope.iter().any(|s| s == n) {
                    // x[i] on a local is an index
                    if !*brackets || args.len() != 1 { self.fail("NOT_A_FUNCTION", *pos, format!("{} is a value, not a function", n)); return; }
                    self.outside(ctx, *pos, "indexing");
                    return;
                }
                let sig = match builtin(n) { Some((p, f)) => Some((p, f)), None => self.sigs.iter().find(|s| s.name == *n).map(|s| (s.params, s.fails)) };
                let (np, fails) = match sig {
                    Some(x) => x,
                    None => {
                        let detail = match OLD_NAMES.iter().find(|o| o.0 == n) {
                            Some((_, now)) => format!("there is no function {}; it is written {} now", n, now),
                            None => format!("there is no function {}", n),
                        };
                        self.fail("UNKNOWN_FUNCTION", *pos, detail); return;
                    }
                };
                if np != args.len() { self.fail("ARITY", *pos, format!("{} takes {} argument(s), given {}", n, np, args.len())); return; }
                if fails && !*brackets { self.fail("CALL_BRACKETS", *pos, format!("{} can fail, so it is called with brackets: {}[...]", n, n)); return; }
                if !fails && *brackets { self.fail("CALL_BRACKETS", *pos, format!("{} can't fail, so it is called with parentheses: {}(...)", n, n)); return; }
                if fails { self.outside(ctx, *pos, &format!("calling {}", n)); }
            }
            Expr::List(l) => for x in l { self.expr(x, ctx, ops); },
            Expr::Length(a, _) => self.expr(a, ctx, ops),
            Expr::Interp(parts, _) => for p in parts { if let IPart::Ex(x) = p { self.expr(x, ctx, ops); } },
            Expr::If(arms, els, _) => {
                for (c, b) in arms {
                    let n = self.scope.len();
                    self.stmts(c, true, ops);
                    self.block(b, ctx, ops);
                    self.scope.truncate(n);
                }
                if let Some(b) = els { self.block(b, ctx, ops); }
            }
            Expr::For(gen, filters, body, pos) | Expr::First(gen, filters, body, pos) => {
                let first = matches!(e, Expr::First(..));
                if first { self.outside(ctx, *pos, "first (it fails when no item passes)"); }
                let n = self.scope.len();
                match gen {
                    Gen::Each { index, var, list } => {
                        self.expr(list, ctx, ops);
                        if let Some(i) = index { self.bind(i, *pos); }
                        self.bind(var, *pos);
                    }
                    Gen::Range { var, from, to } => { self.expr(from, ctx, ops); self.expr(to, ctx, ops); self.bind(var, *pos); }
                }
                let what = if first { "first" } else { "for" };
                for s in filters { if let Stmt::Op(_, _, _, _, p) = s { self.fail("OP_IN_FILTER", *p, format!("a {} filter only picks items; ops go in its body", what)); } }
                self.stmts(filters, true, ops);
                self.block(body, ctx, ops);
                self.scope.truncate(n);
            }
            Expr::Block(b) => self.block(b, ctx, ops),
        }
    }
}
