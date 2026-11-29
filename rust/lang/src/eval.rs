//! Evaluator. A step either gives a value or fails; failing is a plain value (`Err(Fail)`), never an exception.
//!
//! Two kinds of failure:
//! - a *decision* (soft): data that isn't there, a comparison that is false, a `<decides>` call that fails. A failure
//!   context catches it, rolls back what it did and carries on (an `if` takes its next branch, a `for` skips the item,
//!   `or` tries its right side, a `<decides>` handler proposes nothing).
//! - a *fault* (hard): a value of the wrong kind, an argument not given, a bound reached. No context inside the
//!   declaration catches it; the whole handler or score fails, alone, and nothing it did is kept.
//!
//! Rollback: everything a context writes to the Atlas is held in its journal (`Tx`). Reads see the journal over the
//! atlas snapshot. When a context fails, its journal goes back to how it was when the context began, and every var it
//! changed gets back the value it had then (the undo log), as Verse rolls back a `var`.

use crate::json::{index_of, Val};
use crate::lex::Pos;
use crate::parse::{Bin, Cmp, Decl, Expr, Gen, IPart, Root, Seg, SetOp, Stmt};

/// Bounds: every evaluation is bounded in steps and call depth, so it always ends.
pub const MAX_STEPS: u32 = 200_000;
pub const MAX_DEPTH: u32 = 64;
/// The largest whole number a number holds exactly (2^53 - 1). Floor, Ceil, Round and Int fail beyond it, and a range's
/// ends stay within it.
pub const MAX_WHOLE: f64 = 9_007_199_254_740_991.0;

#[derive(Clone, Debug, PartialEq)]
pub struct Fail { pub code: &'static str, pub pos: Pos, pub detail: String, pub hard: bool }

pub type R<X> = Result<X, Fail>;

fn soft<X>(code: &'static str, pos: Pos, detail: String) -> R<X> { Err(Fail { code, pos, detail, hard: false }) }
fn hard<X>(code: &'static str, pos: Pos, detail: String) -> R<X> { Err(Fail { code, pos, detail, hard: true }) }

#[derive(Clone, Debug, PartialEq)]
pub struct OutOp { pub op: &'static str, pub path: Vec<String>, pub value: Val }

#[derive(Clone, Default)]
struct Tx { writes: Vec<(Vec<String>, Val)>, ops: Vec<OutOp> }

pub struct Ev<'a> {
    decls: &'a [Decl],
    atlas: &'a Val,
    tx: Tx,
    locals: Vec<(String, Val)>,
    /// vars changed inside a failure context: (place in `locals`, value before), so a failed context can put them back
    undo: Vec<(usize, Val)>,
    /// where each open failure context starts in `undo`
    marks: Vec<usize>,
    base: usize,
    steps: u32,
    depth: u32,
}

#[derive(Debug, PartialEq)]
pub enum RuleOut { Done(Vec<OutOp>), Failed(Fail) }

fn walk<'v>(v: &'v Val, path: &[String]) -> Option<&'v Val> {
    let mut cur = v;
    for k in path { cur = cur.get(k)?; }
    if matches!(cur, Val::Null) { None } else { Some(cur) }
}

/// Puts `val` at `rel` inside `root`; the parent must exist. Returns false when it doesn't.
fn put(root: &mut Val, rel: &[String], val: Val) -> bool {
    let (last, head) = match rel.split_last() { Some(x) => x, None => { *root = val; return true; } };
    let mut cur = root;
    for k in head { cur = match cur.get_mut(k) { Some(c) => c, None => return false }; }
    match cur {
        Val::Rec(r) => { r.insert(last.clone(), val); true }
        Val::List(l) => match index_of(last) { Some(i) if i < l.len() => { l[i] = val; true } _ => false },
        _ => false,
    }
}

impl<'a> Ev<'a> {
    pub fn new(decls: &'a [Decl], atlas: &'a Val) -> Self {
        Ev { decls, atlas, tx: Tx::default(), locals: Vec::new(), undo: Vec::new(), marks: Vec::new(), base: 0, steps: 0, depth: 0 }
    }

    fn tick(&mut self, pos: Pos) -> R<()> {
        self.steps += 1;
        if self.steps > MAX_STEPS { return hard("LIMIT", pos, format!("more than {} steps", MAX_STEPS)); }
        Ok(())
    }

    fn local(&self, n: &str) -> Option<&Val> { self.locals[self.base..].iter().rev().find(|(k, _)| k == n).map(|(_, v)| v) }
    fn local_at(&self, n: &str) -> Option<usize> { self.locals[self.base..].iter().rposition(|(k, _)| k == n).map(|i| i + self.base) }

    // ---------- the atlas, seen through the journal ----------
    fn read(&self, path: &[String]) -> Option<Val> {
        for (p, v) in &self.tx.writes {
            if path.starts_with(p) { return walk(v, &path[p.len()..]).cloned(); }
        }
        let mut base = walk(self.atlas, path)?.clone();
        for (p, v) in &self.tx.writes {
            if p.len() > path.len() && p.starts_with(path) { put(&mut base, &p[path.len()..], v.clone()); }
        }
        Some(base)
    }
    fn write(&mut self, path: &[String], val: Val, pos: Pos) -> R<()> {
        let missing = |p: &[String]| format!("{} isn't in the Atlas", shown(p));
        for (p, v) in self.tx.writes.iter_mut() {
            if path.starts_with(p) {
                return if put(v, &path[p.len()..], val) { Ok(()) } else { soft("MISSING", pos, missing(&path[..path.len() - 1])) };
            }
        }
        let parent = &path[..path.len() - 1];
        let ok = match self.read(parent) {
            Some(Val::Rec(_)) => true,
            Some(Val::List(l)) => matches!(index_of(&path[path.len() - 1]), Some(i) if i < l.len()),
            _ => false,
        };
        if !ok { return soft("MISSING", pos, missing(parent)); }
        self.tx.writes.retain(|(p, _)| !p.starts_with(path));
        self.tx.writes.push((path.to_vec(), val));
        Ok(())
    }

    // ---------- statements ----------
    fn block(&mut self, l: &[Stmt]) -> R<Val> {
        let n = self.locals.len();
        let r = self.stmts(l);
        self.locals.truncate(n);
        r
    }
    fn stmts(&mut self, l: &[Stmt]) -> R<Val> {
        let mut last = Val::Unit;
        for s in l { last = self.stmt(s)?; }
        Ok(last)
    }
    fn stmt(&mut self, s: &Stmt) -> R<Val> {
        match s {
            Stmt::Bind(n, e, _, pos) => {
                let v = self.expr(e)?;
                if matches!(v, Val::Unit) { return hard("TYPE", *pos, format!("{} is given nothing", n)); }
                self.locals.push((n.clone(), v)); Ok(Val::Unit)
            }
            Stmt::Ex(e) => self.expr(e),
            Stmt::Set(root, segs, op, v, pos) => { self.set(root, segs, *op, v, *pos)?; Ok(Val::Unit) }
        }
    }
    fn path(&mut self, root: &str, segs: &[Seg]) -> R<Vec<String>> {
        let mut p = vec![root.to_string()];
        for s in segs {
            match s {
                Seg::Lit(k) => p.push(k.clone()),
                Seg::Ex(e) => { let v = self.expr(e)?; p.push(self.seg(&v, pos_of(e))?); }
            }
        }
        Ok(p)
    }
    fn seg(&self, v: &Val, pos: Pos) -> R<String> {
        match v {
            Val::Str(s) if s.is_empty() || s.contains('/') => soft("PATH", pos, format!("{:?} can't be part of an atlas path", s)),
            Val::Str(s) => Ok(s.clone()),
            Val::Num(n) if *n >= 0.0 && n.fract() == 0.0 && *n < 1e9 => Ok(format!("{}", *n as u64)),
            Val::Num(_) => soft("PATH", pos, "a number in a path is a whole number from 0".into()),
            x => hard("TYPE", pos, format!("a path part is text or a number, not {}", x.kind())),
        }
    }
    /// `set Target op Value`: on the Atlas it proposes ops (`set`, `delta`, `add`, `remove`) and writes the journal; on
    /// a var it changes the var.
    fn set(&mut self, root: &Root, segs: &[Seg], op: SetOp, v: &Expr, pos: Pos) -> R<()> {
        match root {
            Root::Atlas => {
                let mut path = Vec::with_capacity(segs.len());
                for s in segs {
                    match s { Seg::Lit(k) => path.push(k.clone()), Seg::Ex(e) => { let x = self.expr(e)?; path.push(self.seg(&x, pos_of(e))?); } }
                }
                let val = self.expr(v)?;
                self.set_atlas(path, op, val, pos)
            }
            Root::Local(n) => {
                let at = match self.local_at(n) { Some(i) => i, None => return hard("UNKNOWN_NAME", pos, format!("{} has no value here", n)) };
                let mut keys = Vec::with_capacity(segs.len());
                for s in segs {
                    match s { Seg::Lit(k) => keys.push((Val::Str(k.clone()), true, pos)), Seg::Ex(e) => keys.push((self.expr(e)?, false, pos_of(e))) }
                }
                let val = self.expr(v)?;
                if matches!(val, Val::Unit) { return hard("TYPE", pos, "set needs a value".into()); }
                let mut cur = self.locals[at].1.clone();
                change(&mut cur, &keys, op, val, pos)?;
                if let Some(&m) = self.marks.last() {
                    if !self.undo[m..].iter().any(|(i, _)| *i == at) { let old = self.locals[at].1.clone(); self.undo.push((at, old)); }
                }
                self.locals[at].1 = cur;
                Ok(())
            }
        }
    }

    fn set_atlas(&mut self, path: Vec<String>, op: SetOp, val: Val, pos: Pos) -> R<()> {
        if let Some(k) = unsaved(&val) { return hard("TYPE", pos, format!("the Atlas can't hold {}", k)); }
        let cur = |s: &Self| match s.read(&path) { Some(v) => Ok(v), None => soft("MISSING", pos, format!("{} isn't in the Atlas", shown(&path))) };
        match op {
            SetOp::Eq => {
                self.write(&path, val.clone(), pos)?;
                self.tx.ops.push(OutOp { op: "set", path, value: val });
            }
            SetOp::Add | SetOp::Sub => match (cur(self)?, val) {
                (Val::Num(a), Val::Num(b)) => {
                    let by = if op == SetOp::Add { b } else { -b };
                    let n = a + by;
                    if !n.is_finite() { return soft("NUMBER", pos, "the result is too large".into()); }
                    self.write(&path, Val::Num(n), pos)?;
                    self.tx.ops.push(OutOp { op: "delta", path, value: Val::Num(by) });
                }
                (Val::List(mut l), Val::List(items)) => {
                    let mut ops = Vec::with_capacity(items.len());
                    for x in items {
                        let at = l.iter().position(|y| *y == x);
                        if op == SetOp::Add {
                            if at.is_some() { return soft("IN_LIST", pos, format!("an item is already in {}", shown(&path))); }
                            l.push(x.clone());
                        } else {
                            match at { Some(i) => { l.remove(i); } None => return soft("MISSING", pos, format!("an item isn't in {}", shown(&path))) }
                        }
                        ops.push(OutOp { op: if op == SetOp::Add { "add" } else { "remove" }, path: path.clone(), value: x });
                    }
                    self.write(&path, Val::List(l), pos)?;
                    self.tx.ops.extend(ops);
                }
                (Val::Str(a), Val::Str(b)) if op == SetOp::Add => {
                    let t = Val::Str(a + &b);
                    self.write(&path, t.clone(), pos)?;
                    self.tx.ops.push(OutOp { op: "set", path, value: t });
                }
                (a, b) => return hard("TYPE", pos, format!("{} can't take {} and {}", op.text(), a.kind(), b.kind())),
            },
            SetOp::Mul | SetOp::Div => {
                let n = arith(if op == SetOp::Mul { Bin::Mul } else { Bin::Div }, cur(self)?, val, pos)?;
                self.write(&path, n.clone(), pos)?;
                self.tx.ops.push(OutOp { op: "set", path, value: n });
            }
        }
        Ok(())
    }

    /// Runs `f` as a failure context: when it fails (soft), the journal and the names go back to where they were.
    fn context<X>(&mut self, f: impl FnOnce(&mut Self) -> R<X>) -> R<X> { self.trial(f, false) }

    /// Runs `f` with rollback: the journal, the names and the vars go back to where they were when it fails (soft), or
    /// always when `always` is set (`not`).
    fn trial<X>(&mut self, f: impl FnOnce(&mut Self) -> R<X>, always: bool) -> R<X> {
        let saved = self.tx.clone();
        let n = self.locals.len();
        let m = self.undo.len();
        self.marks.push(m);
        let r = f(self);
        self.marks.pop();
        let back = match &r { Ok(_) => always, Err(e) => !e.hard };
        if back {
            self.tx = saved;
            self.locals.truncate(n);
            while self.undo.len() > m {
                let (i, v) = self.undo.pop().expect("undo has an entry");
                if i < n { self.locals[i].1 = v; }
            }
        }
        r
    }

    // ---------- expressions ----------
    pub fn expr(&mut self, e: &Expr) -> R<Val> {
        self.tick(pos_of(e))?;
        match e {
            Expr::Num(n) => Ok(Val::Num(*n)),
            Expr::Str(s) => Ok(Val::Str(s.clone())),
            Expr::Bool(b) => Ok(Val::Bool(*b)),
            Expr::Name(n, pos) => match self.local(n) { Some(v) => Ok(v.clone()), None => hard("UNKNOWN_NAME", *pos, format!("{} has no value here", n)) },
            Expr::At(r, s, pos) => {
                let p = self.path(r, s)?;
                match self.read(&p) { Some(v) => Ok(v), None => soft("MISSING", *pos, format!("{} isn't in the Atlas", shown(&p))) }
            }
            Expr::Field(a, f, pos) => { let v = self.expr(a)?; self.member(&v, f, *pos) }
            Expr::Index(a, i, pos) => { let v = self.expr(a)?; let i = self.expr(i)?; self.index(&v, &i, *pos) }
            Expr::Query(a, pos) => match self.expr(a)? {
                Val::Bool(true) => Ok(Val::Bool(true)),
                Val::Bool(false) => soft("FALSE", *pos, "it is false".into()),
                Val::Opt(v) => Ok(*v),
                x => hard("TYPE", *pos, format!("? asks a logic value or an option, not {}", x.kind())),
            },
            Expr::Neg(a, pos) => match self.expr(a)? { Val::Num(n) => Ok(Val::Num(-n)), x => hard("TYPE", *pos, format!("- needs a number, not {}", x.kind())) },
            Expr::Bin(op, a, b, pos) => { let x = self.expr(a)?; let y = self.expr(b)?; arith(*op, x, y, *pos) }
            Expr::Cmp(op, a, b, pos) => { let x = self.expr(a)?; let y = self.expr(b)?; compare(*op, x, y, *pos) }
            Expr::And(a, b) => { self.expr(a)?; self.expr(b) }
            Expr::Or(a, b, _) => match self.context(|s| s.expr(a)) {
                Ok(v) => Ok(v),
                Err(f) if f.hard => Err(f),
                Err(_) => self.expr(b),
            },
            Expr::Not(a, pos) => {
                let r = self.trial(|s| s.expr(a), true);
                match r { Ok(_) => soft("NOT", *pos, "what follows not succeeded".into()), Err(f) if f.hard => Err(f), Err(_) => Ok(Val::Unit) }
            }
            Expr::Call(n, args, named, brackets, pos) => {
                if let Some(v) = self.local(n).cloned() {
                    if *brackets && args.len() == 1 && named.is_empty() { let i = self.expr(&args[0])?; return self.index(&v, &i, *pos); }
                    if let (false, [Expr::Num(i)], true) = (*brackets, args.as_slice(), named.is_empty()) { return item(&v, *i as usize, *pos); }
                    return hard("TYPE", *pos, format!("{} is a value, not a function", n));
                }
                let mut vals = Vec::with_capacity(args.len());
                for a in args { vals.push(self.expr(a)?); }
                let mut nv = Vec::with_capacity(named.len());
                for (k, a) in named { nv.push((k.clone(), self.expr(a)?)); }
                self.call(n, vals, nv, *pos)
            }
            Expr::List(l) => { let mut v = Vec::with_capacity(l.len()); for x in l { v.push(self.expr(x)?); } Ok(Val::List(v)) }
            Expr::Length(a, pos) => match self.expr(a)? {
                Val::List(l) => Ok(Val::Num(l.len() as f64)),
                Val::Rec(r) => Ok(Val::Num(r.len() as f64)),
                Val::Str(t) => Ok(Val::Num(t.chars().count() as f64)),
                x => hard("TYPE", *pos, format!(".Length needs a list, record or text, not {}", x.kind())),
            },
            Expr::Interp(parts, pos) => {
                let mut out = String::new();
                for p in parts {
                    match p {
                        IPart::Lit(t) => out.push_str(t),
                        IPart::Ex(x) => { let v = self.expr(x)?; out.push_str(&to_text(&v, "{} in text", *pos)?); }
                    }
                }
                Ok(Val::Str(out))
            }
            Expr::If(arms, els, _) => {
                for (conds, body) in arms {
                    let n = self.locals.len();
                    match self.context(|s| s.stmts(conds)) {
                        Ok(_) => { let r = self.block(body); self.locals.truncate(n); return r; }
                        Err(f) if f.hard => return Err(f),
                        Err(_) => {}
                    }
                }
                match els { Some(b) => self.block(b), None => Ok(Val::Unit) }
            }
            Expr::For(gen, filters, body, pos) => {
                let items = self.items(gen, "for", *pos)?;
                let mut out = Vec::new();
                for item in items {
                    self.tick(*pos)?;
                    let n = self.locals.len();
                    self.locals.extend(item);
                    match self.context(|s| s.stmts(filters)) {
                        Ok(_) => {
                            let r = self.block(body);
                            self.locals.truncate(n);
                            let v = r?;
                            if v != Val::Unit { out.push(v); }
                        }
                        Err(f) if f.hard => { self.locals.truncate(n); return Err(f); }
                        Err(_) => self.locals.truncate(n),
                    }
                }
                Ok(Val::List(out))
            }
            Expr::First(gen, filters, body, pos) => {
                let items = self.items(gen, "first", *pos)?;
                for item in items {
                    self.tick(*pos)?;
                    let n = self.locals.len();
                    self.locals.extend(item);
                    match self.context(|s| s.stmts(filters)) {
                        Ok(_) => { let r = self.block(body); self.locals.truncate(n); return r; }
                        Err(f) if f.hard => { self.locals.truncate(n); return Err(f); }
                        Err(_) => self.locals.truncate(n),
                    }
                }
                soft("NONE", *pos, "no item passed first's filters".into())
            }
            Expr::Block(b) => self.block(b),
            Expr::Opt(b, pos) => match self.context(|s| s.block(b)) {
                Ok(Val::Unit) => hard("TYPE", *pos, "option{} is given nothing".into()),
                Ok(v) => Ok(Val::Opt(Box::new(v))),
                Err(f) if f.hard => Err(f),
                Err(_) => Ok(Val::Bool(false)),
            },
            Expr::Map(kv, pos) => {
                let mut r = crate::json::Rec::new();
                for (k, x) in kv {
                    let key = match self.expr(k)? { Val::Str(t) => t, y => return hard("TYPE", pos_of(k), format!("a map key is text, not {}", y.kind())) };
                    let v = self.expr(x)?;
                    if matches!(v, Val::Unit) { return hard("TYPE", pos_of(x), format!("the key {:?} is given nothing", key)); }
                    if r.get(&key).is_some() { return hard("KEY_TWICE", *pos, format!("the key {:?} is given twice", key)); }
                    r.insert(key, v);
                }
                Ok(Val::Rec(r))
            }
            Expr::Tuple(l, pos) => {
                let mut v = Vec::with_capacity(l.len());
                for x in l {
                    let y = self.expr(x)?;
                    if matches!(y, Val::Unit) { return hard("TYPE", *pos, "a tuple item is given nothing".into()); }
                    v.push(y);
                }
                Ok(Val::Tuple(v))
            }
            Expr::TupleGet(a, i, pos) => { let v = self.expr(a)?; item(&v, *i, *pos) }
        }
    }

    /// The names each pass of a `for` or `first` binds, in order.
    fn items(&mut self, g: &Gen, what: &str, pos: Pos) -> R<Vec<Vec<(String, Val)>>> {
        match g {
            Gen::Each { index, var, list } => {
                let pairs: Vec<(Val, Val)> = match self.expr(list)? {
                    Val::List(l) => l.into_iter().enumerate().map(|(i, x)| (Val::Num(i as f64), x)).collect(),
                    // a map (a record) goes key by key, in its order
                    Val::Rec(r) => r.iter().filter(|(_, x)| !matches!(x, Val::Null)).map(|(k, x)| (Val::Str(k.clone()), x.clone())).collect(),
                    x => return hard("TYPE", pos, format!("{} goes through a list or a map, not {}", what, x.kind())),
                };
                Ok(pairs.into_iter().map(|(i, x)| {
                    let mut b = Vec::with_capacity(2);
                    if let Some(n) = index { b.push((n.clone(), i)); }
                    b.push((var.clone(), x));
                    b
                }).collect())
            }
            Gen::Range { var, from, to } => {
                let a = self.expr(from)?; let b = self.expr(to)?;
                let (a, b) = match (&a, &b) {
                    (Val::Num(a), Val::Num(b)) if a.fract() == 0.0 && b.fract() == 0.0 && a.abs() <= MAX_WHOLE && b.abs() <= MAX_WHOLE => (*a, *b),
                    _ => return hard("TYPE", pos, format!("a range runs between whole numbers, not {} and {}", show_kind(&a), show_kind(&b))),
                };
                if b < a { return Ok(Vec::new()); }
                if b - a + 1.0 > MAX_STEPS as f64 { return hard("LIMIT", pos, format!("a range of more than {} numbers", MAX_STEPS)); }
                let mut v = Vec::new();
                let mut x = a;
                while x <= b { v.push(vec![(var.clone(), Val::Num(x))]); x += 1.0; }
                Ok(v)
            }
        }
    }

    fn member(&self, v: &Val, f: &str, pos: Pos) -> R<Val> {
        match v {
            Val::Rec(_) => match v.get(f) { Some(Val::Null) | None => soft("MISSING", pos, format!("it has no {}", f)), Some(x) => Ok(x.clone()) },
            x => hard("TYPE", pos, format!(".{} reads a record, not {}", f, x.kind())),
        }
    }
    fn index(&self, v: &Val, i: &Val, pos: Pos) -> R<Val> {
        let got = match (v, i) {
            (Val::List(l), Val::Num(n)) => if *n >= 0.0 && n.fract() == 0.0 { l.get(*n as usize) } else { None },
            (Val::Rec(_), Val::Str(k)) => v.get(k),
            (Val::List(_), x) | (Val::Rec(_), x) => return hard("TYPE", pos, format!("{} can't index {}", x.kind(), v.kind())),
            (x, _) => return hard("TYPE", pos, format!("{} can't be indexed", x.kind())),
        };
        match got { Some(Val::Null) | None => soft("MISSING", pos, "no entry there".into()), Some(x) => Ok(x.clone()) }
    }

    fn call(&mut self, name: &str, args: Vec<Val>, named: Vec<(String, Val)>, pos: Pos) -> R<Val> {
        if crate::check::builtin(name).is_some() {
            if !named.is_empty() { return hard("ARITY", pos, format!("{} has no named parameters", name)); }
            return builtin(name, args, pos);
        }
        let (params, want, body) = match self.decls.iter().find(|d| matches!(d, Decl::Func { name: n, .. } if n == name)) {
            Some(Decl::Func { params, named, body, .. }) => (params, named, body),
            _ => return hard("UNKNOWN_FUNCTION", pos, format!("there is no function {}", name)),
        };
        if params.len() != args.len() { return hard("ARITY", pos, format!("{} takes {} argument(s)", name, params.len())); }
        if want.len() != named.len() || want.iter().any(|k| !named.iter().any(|x| x.0 == *k)) {
            return hard("ARITY", pos, format!("{} takes the named arguments {}", name, want.iter().map(|k| format!("?{}", k)).collect::<Vec<_>>().join(", ")));
        }
        if self.depth >= MAX_DEPTH { return hard("LIMIT", pos, format!("calls nested more than {} deep", MAX_DEPTH)); }
        self.depth += 1;
        let (base, n) = (self.base, self.locals.len());
        self.base = n;
        for (p, a) in params.iter().zip(args) { self.locals.push((p.clone(), a)); }
        self.locals.extend(named);
        let r = self.expr(body);
        self.locals.truncate(n); self.base = base; self.depth -= 1;
        r
    }

    // ---------- running a declaration ----------
    /// Binds a function's parameters, positional and named, by name from the request's arguments record.
    fn bind_args(&mut self, params: &[String], args: &Val, pos: Pos) -> R<()> {
        if !matches!(args, Val::Rec(_)) { return hard("ARG_MISSING", pos, "the arguments are a record".into()); }
        for p in params {
            match args.get(p) {
                Some(Val::Null) | None => return hard("ARG_MISSING", pos, format!("no value given for {}", p)),
                Some(v) => self.locals.push((p.clone(), v.clone())),
            }
        }
        Ok(())
    }

    /// The function `name`, with its parameters (positional, then named) and body.
    fn func(&self, name: &str) -> Option<(Vec<String>, &'a Expr, Pos)> {
        self.decls.iter().find_map(|d| match d {
            Decl::Func { name: n, params, named, body, pos, .. } if n == name => Some((params.iter().chain(named.iter()).cloned().collect(), body, *pos)),
            _ => None,
        })
    }

    /// One subscription's handler, as its own failure context: it does everything or nothing.
    pub fn handler(mut self, name: &str, args: &Val, at: Pos) -> RuleOut {
        let (params, body, _) = match self.func(name) { Some(x) => x, None => return RuleOut::Failed(Fail { code: "UNKNOWN_FUNCTION", pos: at, detail: format!("there is no function {}", name), hard: true }) };
        if let Err(f) = self.bind_args(&params, args, at) { return RuleOut::Failed(f); }
        match self.expr(body) {
            Ok(_) => RuleOut::Done(self.tx.ops),
            Err(f) => RuleOut::Failed(f),
        }
    }

    /// One function run as a score: it gives its value or fails.
    pub fn score(mut self, name: &str, args: &Val) -> R<Val> {
        let (params, body, pos) = match self.func(name) { Some(x) => x, None => return hard("UNKNOWN_SCORE", Pos::default(), format!("there is no function {}", name)) };
        self.bind_args(&params, args, pos)?;
        match self.expr(body)? {
            Val::Unit => hard("TYPE", pos, format!("{} gives no value", name)),
            v => match unsaved(&v) { Some(k) => hard("TYPE", pos, format!("{} gives {}, which a score can't give", name, k)), None => Ok(v) },
        }
    }
}

pub fn pos_of(e: &Expr) -> Pos {
    match e {
        Expr::Name(_, p) | Expr::At(_, _, p) | Expr::Field(_, _, p) | Expr::Index(_, _, p) | Expr::Query(_, p) | Expr::Neg(_, p)
        | Expr::Bin(_, _, _, p) | Expr::Cmp(_, _, _, p) | Expr::Or(_, _, p) | Expr::Not(_, p) | Expr::Call(_, _, _, _, p) | Expr::If(_, _, p)
        | Expr::For(_, _, _, p) | Expr::First(_, _, _, p) | Expr::Length(_, p) | Expr::Interp(_, p)
        | Expr::Opt(_, p) | Expr::Map(_, p) | Expr::Tuple(_, p) | Expr::TupleGet(_, _, p) => *p,
        Expr::And(a, _) => pos_of(a),
        Expr::List(l) => l.first().map(pos_of).unwrap_or_default(),
        Expr::Block(_) | Expr::Num(_) | Expr::Str(_) | Expr::Bool(_) => Pos::default(),
    }
}

/// An Atlas path as it is written: `Atlas.a.b.c`.
fn shown(p: &[String]) -> String { format!("Atlas.{}", p.join(".")) }

/// The first value inside `v` that the Atlas can't hold, if any: an option, a tuple or nothing.
pub fn unsaved(v: &Val) -> Option<&'static str> {
    match v {
        Val::Opt(_) => Some("an option"),
        Val::Tuple(_) => Some("a tuple"),
        Val::Unit => Some("nothing"),
        Val::List(l) => l.iter().find_map(unsaved),
        Val::Rec(r) => r.iter().find_map(|(_, x)| unsaved(x)),
        _ => None,
    }
}

/// A tuple's item.
fn item(v: &Val, i: usize, pos: Pos) -> R<Val> {
    match v {
        Val::Tuple(t) => match t.get(i) { Some(x) => Ok(x.clone()), None => hard("TYPE", pos, format!("the tuple has {} items", t.len())) },
        x => hard("TYPE", pos, format!("({}) reads a tuple, not {}", i, x.kind())),
    }
}

/// Changes the part of a var's value at `keys` (`.field` is true for a field, false for `[index]`) with `op`.
fn change(cur: &mut Val, keys: &[(Val, bool, Pos)], op: SetOp, val: Val, pos: Pos) -> R<()> {
    let ((k, field, kp), head) = match keys.split_last() {
        None => { let n = combine(cur.clone(), op, val, pos)?; *cur = n; return Ok(()); }
        Some(x) => x,
    };
    let mut at = cur;
    for (k, f, p) in head { at = step(at, k, *f, *p)?; }
    match (&mut *at, k) {
        (Val::Rec(r), Val::Str(key)) => {
            let n = if op == SetOp::Eq { val } else {
                match r.get(key) { Some(Val::Null) | None => return soft("MISSING", *kp, format!("it has no {}", key)), Some(x) => combine(x.clone(), op, val, pos)? }
            };
            r.insert(key.clone(), n);
            Ok(())
        }
        (Val::List(l), Val::Num(n)) if !*field => {
            let x = if *n >= 0.0 && n.fract() == 0.0 { l.get_mut(*n as usize) } else { None };
            match x { Some(x) => { let n = combine(x.clone(), op, val, pos)?; *x = n; Ok(()) } None => soft("MISSING", *kp, "no entry there".into()) }
        }
        (x, k) => hard("TYPE", *kp, format!("{} can't be changed at {}", x.kind(), k.kind())),
    }
}

fn step<'v>(v: &'v mut Val, k: &Val, field: bool, pos: Pos) -> R<&'v mut Val> {
    let kind = v.kind();
    let got = match (v, k) {
        (Val::Rec(r), Val::Str(key)) => r.get_mut(key),
        (Val::List(l), Val::Num(n)) if !field => if *n >= 0.0 && n.fract() == 0.0 { l.get_mut(*n as usize) } else { None },
        (_, k) => return hard("TYPE", pos, format!("{} can't be changed at {}", kind, k.kind())),
    };
    match got { Some(Val::Null) | None => soft("MISSING", pos, "no entry there".into()), Some(x) => Ok(x) }
}

/// The value `set` gives: the new value for `=`, or the old one combined with it.
fn combine(old: Val, op: SetOp, val: Val, pos: Pos) -> R<Val> {
    match op {
        SetOp::Eq => Ok(val),
        SetOp::Add => arith(Bin::Add, old, val, pos),
        SetOp::Sub => arith(Bin::Sub, old, val, pos),
        SetOp::Mul => arith(Bin::Mul, old, val, pos),
        SetOp::Div => arith(Bin::Div, old, val, pos),
    }
}

fn arith(op: Bin, x: Val, y: Val, pos: Pos) -> R<Val> {
    let r = match (op, &x, &y) {
        (Bin::Add, Val::Str(a), Val::Str(b)) => return Ok(Val::Str(format!("{}{}", a, b))),
        (Bin::Add, Val::List(a), Val::List(b)) => { let mut l = a.clone(); l.extend(b.iter().cloned()); return Ok(Val::List(l)); }
        (Bin::Add, Val::Num(a), Val::Num(b)) => a + b,
        (Bin::Sub, Val::Num(a), Val::Num(b)) => a - b,
        (Bin::Mul, Val::Num(a), Val::Num(b)) => a * b,
        (Bin::Div, Val::Num(_), Val::Num(b)) if *b == 0.0 => return soft("DIV_ZERO", pos, "dividing by zero".into()),
        (Bin::Div, Val::Num(a), Val::Num(b)) => a / b,
        _ => {
            let o = match op { Bin::Add => "+", Bin::Sub => "-", Bin::Mul => "*", Bin::Div => "/" };
            return hard("TYPE", pos, format!("{} can't take {} and {}", o, x.kind(), y.kind()));
        }
    };
    if r.is_finite() { Ok(Val::Num(r)) } else { soft("NUMBER", pos, "the result is too large".into()) }
}

/// A comparison succeeds with its left value, or fails.
fn compare(op: Cmp, x: Val, y: Val, pos: Pos) -> R<Val> {
    let holds = match op {
        Cmp::Eq | Cmp::Ne => {
            if matches!(x, Val::Unit) || matches!(y, Val::Unit) { return hard("TYPE", pos, "a comparison needs two values".into()); }
            (x == y) == (op == Cmp::Eq)
        }
        _ => {
            let o = match (&x, &y) {
                (Val::Num(a), Val::Num(b)) => a.partial_cmp(b),
                (Val::Str(a), Val::Str(b)) => Some(a.cmp(b)),
                _ => return hard("TYPE", pos, format!("can't order {} and {}", x.kind(), y.kind())),
            };
            match o {
                Some(o) => match op { Cmp::Lt => o.is_lt(), Cmp::Le => o.is_le(), Cmp::Gt => o.is_gt(), _ => o.is_ge() },
                None => false,
            }
        }
    };
    if holds { Ok(x) } else { soft("FALSE", pos, "the comparison is false".into()) }
}

fn num1(name: &str, v: &Val, pos: Pos) -> R<f64> {
    match v { Val::Num(n) => Ok(*n), x => hard("TYPE", pos, format!("{} needs a number, not {}", name, x.kind())) }
}

fn show_kind(v: &Val) -> String { if let Val::Num(_) = v { "a number with a fraction or out of range".into() } else { v.kind().to_string() } }

/// Text for a value put into text: a number or text, as Verse's ToString takes (not a logic value, list or record).
fn to_text(v: &Val, what: &str, pos: Pos) -> R<String> {
    match v {
        Val::Str(s) => Ok(s.clone()),
        Val::Num(x) => { let mut s = String::new(); crate::json::num(*x, &mut s); Ok(s) }
        x => hard("TYPE", pos, format!("{} takes a number or text, not {}", what, x.kind())),
    }
}

/// A whole number from Floor, Ceil, Round or Int: fails when it is too large to hold exactly.
fn whole(r: f64, pos: Pos) -> R<Val> {
    if r.abs() > MAX_WHOLE { return soft("NUMBER", pos, "too large to be a whole number exactly".into()); }
    Ok(Val::Num(if r == 0.0 { 0.0 } else { r }))
}

fn builtin(name: &str, a: Vec<Val>, pos: Pos) -> R<Val> {
    let n = |i: usize| num1(name, &a[i], pos);
    match name {
        "Min" => Ok(Val::Num(n(0)?.min(n(1)?))),
        "Max" => Ok(Val::Num(n(0)?.max(n(1)?))),
        "Abs" => Ok(Val::Num(n(0)?.abs())),
        "Clamp01" => Ok(Val::Num(n(0)?.clamp(0.0, 1.0))),
        "Floor" => whole(n(0)?.floor(), pos),
        "Ceil" => whole(n(0)?.ceil(), pos),
        "Round" => whole(n(0)?.round_ties_even(), pos),
        "Int" => whole(n(0)?.trunc(), pos),
        "Keys" => match &a[0] { Val::Rec(r) => Ok(Val::List(r.iter().map(|(k, _)| Val::Str(k.clone())).collect())), x => hard("TYPE", pos, format!("Keys needs a record, not {}", x.kind())) },
        "Sum" => match &a[0] {
            Val::List(l) => {
                let mut t = 0.0;
                for x in l { t += num1("Sum", x, pos)?; }
                if t.is_finite() { Ok(Val::Num(t)) } else { soft("NUMBER", pos, "the result is too large".into()) }
            }
            x => hard("TYPE", pos, format!("Sum needs a list, not {}", x.kind())),
        },
        "ToString" => Ok(Val::Str(to_text(&a[0], "ToString", pos)?)),
        "AsNumber" => match &a[0] { Val::Num(x) => Ok(Val::Num(*x)), x => soft("NOT_NUMBER", pos, format!("it is {}", x.kind())) },
        "AsString" => match &a[0] { Val::Str(x) => Ok(Val::Str(x.clone())), x => soft("NOT_TEXT", pos, format!("it is {}", x.kind())) },
        "AsArray" => match &a[0] { Val::List(x) => Ok(Val::List(x.clone())), x => soft("NOT_LIST", pos, format!("it is {}", x.kind())) },
        _ => hard("UNKNOWN_FUNCTION", pos, name.to_string()),
    }
}
