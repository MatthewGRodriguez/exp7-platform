//! Evaluator. A step either gives a value or fails; failing is a plain value (`Err(Fail)`), never an exception.
//!
//! Two kinds of failure:
//! - a *decision* (soft): data that isn't there, a comparison that is false, a `<decides>` call that fails. A failure
//!   context catches it, rolls back what it did and carries on (an `if` takes its next branch, a `for` skips the item,
//!   `or` tries its right side, a `<decides>` handler proposes nothing).
//! - a *fault* (hard): an argument not given or not of its type, a bound reached (an int past 64 bits, a number
//!   written out past 2^53, too many steps). No context inside the declaration catches it; the whole handler or score
//!   fails, alone, and nothing it did is kept. The checker has already refused every step whose types don't fit, so a
//!   fault for a value of the wrong kind can't happen in a circuit that loaded; those faults stay as the last line.
//!
//! Leaving early: `break` and `return` travel up as a `Fail` whose code is `BREAK` or `RETURN` (see `is_jump`). They are
//! marked hard, so no failure context catches them or rolls anything back: leaving early is success. The loop catches
//! its `break`, and the call catches its `return` and gives the value held in `ret`. The checker keeps both out of
//! every failure context inside a function, so neither ever crosses one.
//!
//! `defer`: a block keeps the defers it has passed and runs them, last first, when it ends, whether at its end or by
//! `break` or `return`; when it fails, they never run (a failure undoes everything, the defers with it).
//!
//! Rollback: everything a context writes to the Atlas is held in its journal (`Tx`). Reads see the journal over the
//! atlas snapshot. When a context fails, its journal goes back to how it was when the context began, and every var it
//! changed gets back the value it had then, as Verse rolls back a `var`. Both work by an undo log (the journal's since
//! Exp7 1.8.217): each change notes what it replaced, and only a context that fails pays for going back. Before, every
//! context copied the whole journal, so a handler with many changes slowed down with each one.
//!
//! Tasks (phase V6): the steps that suspend run in `task`, which keeps one frame of names per task and hands this
//! evaluator the frame of the task running now; `spawn` only starts a task here. Cancelling travels up as `CANCEL`, a
//! jump like `return`, so the defers on its way run.

use crate::json::{index_of, Val};
use crate::lex::Pos;
use crate::parse::{Bin, Cmp, Decl, Expr, Gen, IPart, Pat, Root, Seg, SetOp, Stmt};
use crate::task::MAX_TASKS;
use crate::types::{Ty, Types};
use std::collections::HashMap;
use std::rc::Rc;

/// Bounds: every evaluation is bounded in steps and call depth, so it always ends.
pub const MAX_STEPS: u32 = 200_000;
pub const MAX_DEPTH: u32 = 64;
/// The largest whole number JSON readers hold exactly (2^53 - 1): an int read from JSON or written out stays within it.
pub const MAX_WHOLE: f64 = 9_007_199_254_740_991.0;
pub const MAX_OUT: i64 = 9_007_199_254_740_991;

#[derive(Clone, Debug, PartialEq)]
pub struct Fail { pub code: &'static str, pub pos: Pos, pub detail: String, pub hard: bool }

pub type R<X> = Result<X, Fail>;

pub(crate) fn soft<X>(code: &'static str, pos: Pos, detail: String) -> R<X> { Err(Fail { code, pos, detail, hard: false }) }
pub(crate) fn hard<X>(code: &'static str, pos: Pos, detail: String) -> R<X> { Err(Fail { code, pos, detail, hard: true }) }

/// A `break` or `return` on its way up, or a task being cancelled (`CANCEL`, see `task`): not a failure.
pub fn is_jump(f: &Fail) -> bool { f.code == "BREAK" || f.code == "RETURN" || f.code == "CANCEL" }

#[derive(Clone, Debug, PartialEq)]
pub struct OutOp { pub op: &'static str, pub path: Vec<String>, pub value: Val }

/// How to take back one change to the journal's `writes` (see `Tx::back_to`).
enum Back {
    /// a write was put at the end
    Pop,
    /// writes inside the place written were taken out: each with where it was, first to last
    Out(Vec<(usize, (Vec<String>, Val))>),
    /// a value inside the write at this index changed at this path: what was there, or nothing (a key that was new)
    In(usize, Vec<String>, Option<Val>),
    /// every write was replaced by one (a top-level field dropped)
    All(Vec<(Vec<String>, Val)>),
}

#[derive(Default)]
struct Spot { at: Option<usize>, inside: usize }

#[derive(Default)]
pub(crate) struct Tx {
    pub(crate) writes: Vec<(Vec<String>, Val)>,
    pub(crate) ops: Vec<OutOp>,
    /// for each op, the task that made it and where, so a task that fails can be rolled back (see `task`)
    pub(crate) by: Vec<(u32, Pos)>,
    /// what each change to `writes` replaced, oldest first, kept while a failure context is open
    log: Vec<Back>,
    /// for each path written, and each place one lies in: the write exactly there, and how many lie inside it. So a read
    /// finds the write it lies in, or that there is none, without going through them all.
    spots: HashMap<Vec<String>, Spot>,
}

impl Tx {
    /// The write that `path` is, or lies in.
    fn over(&self, path: &[String]) -> Option<usize> {
        if self.writes.is_empty() { return None; }
        (0..=path.len()).find_map(|n| self.spots.get(&path[..n]).and_then(|s| s.at))
    }
    /// Whether a write lies inside `path`.
    fn within(&self, path: &[String]) -> bool { self.spots.get(path).is_some_and(|s| s.inside > 0) }
    fn mark(&mut self, i: usize) {
        let p = &self.writes[i].0;
        for n in 0..p.len() { self.spots.entry(p[..n].to_vec()).or_default().inside += 1; }
        self.spots.entry(p.clone()).or_default().at = Some(i);
    }
    fn push(&mut self, path: Vec<String>, v: Val) { self.writes.push((path, v)); self.mark(self.writes.len() - 1); }
    fn pop(&mut self) {
        let p = match self.writes.pop() { Some((p, _)) => p, None => return };
        for n in 0..=p.len() {
            let empty = match self.spots.get_mut(&p[..n]) {
                Some(s) => { if n == p.len() { s.at = None; } else { s.inside -= 1; } s.at.is_none() && s.inside == 0 }
                None => false,
            };
            if empty { self.spots.remove(&p[..n]); }
        }
    }
    /// Every write replaced: the index is made again.
    fn replace(&mut self, w: Vec<(Vec<String>, Val)>) -> Vec<(Vec<String>, Val)> {
        let old = std::mem::replace(&mut self.writes, w);
        self.spots.clear();
        for i in 0..self.writes.len() { self.mark(i); }
        old
    }
    /// Takes back every change to `writes` made since the log was `n` long, the last first.
    fn back_to(&mut self, n: usize) {
        while self.log.len() > n {
            match self.log.pop() {
                Some(Back::Pop) => self.pop(),
                Some(Back::Out(l)) => { let mut w = std::mem::take(&mut self.writes); for (i, x) in l { w.insert(i, x); } self.replace(w); }
                Some(Back::In(i, rel, old)) => { take_back(&mut self.writes[i].1, &rel, old); }
                Some(Back::All(w)) => { self.replace(w); }
                None => {}
            }
        }
    }
}

/// What a task runs (see `task`): an arm of `sync`, `race` or `rush`, a `branch`'s body, or the call a `spawn` starts.
pub(crate) enum Start<'a> { Arm(&'a Expr), Body(&'a [Stmt]), Call(String, Vec<Val>, Vec<(String, Val)>, Pos) }

/// What a change to a var replaced, so a failure context that fails can put it back (see `Ev::trial`).
#[derive(Clone, Debug)]
pub(crate) enum Old {
    /// the value that was there
    Was(Val),
    /// nothing: the key was new to its map
    New,
    /// a list or a text was added to at its end; it was this long (items, or bytes of text)
    Len(usize),
}

/// One change to a var inside a failure context: its place in `locals`, the keys of the part changed (`Unit` for `?`),
/// and what the change replaced. Only the part changed is kept, never a copy of the whole var (Exp7 1.8.244: before, the
/// first change in each context copied the whole var, so a loop of `if (set L[I] += 1) {}` copied L on every pass).
#[derive(Clone, Debug)]
pub(crate) struct Undo { at: usize, keys: Vec<Val>, old: Old }

/// What is a task's own while it runs: its names, its calls and what they started. The evaluator holds the frame of the
/// task running now; the others wait in theirs (`swap_frame`).
#[derive(Clone, Default)]
pub(crate) struct Frame {
    locals: Vec<(String, Val)>,
    undo: Vec<Undo>,
    marks: Vec<usize>,
    base: usize,
    depth: u32,
    ret: Option<Val>,
    owned: Vec<Vec<u32>>,
}

pub struct Ev<'a> {
    pub(crate) decls: &'a [Decl],
    types: Types,
    atlas: &'a Val,
    pub(crate) tx: Tx,
    pub(crate) locals: Vec<(String, Val)>,
    /// each change to a var inside a failure context, with what it replaced, so a failed context can put them back
    undo: Vec<Undo>,
    /// where each open failure context starts in `undo`
    marks: Vec<usize>,
    base: usize,
    steps: u32,
    depth: u32,
    /// the value a `return` on its way up gives
    pub(crate) ret: Option<Val>,
    /// for each call open in the running task (and the task itself), the tasks it started that end when it ends: its
    /// `branch`es and what its `rush`es left running
    pub(crate) owned: Vec<Vec<u32>>,
    /// tasks started and not yet handed to the scheduler: number, what it runs, its frame
    pub(crate) starts: Vec<(u32, Start<'a>, Frame)>,
    /// the number the next task gets (the run's main task is 0)
    pub(crate) next_task: u32,
    /// the task running now
    pub(crate) task: u32,
}

#[derive(Debug, PartialEq)]
/// A handler's outcome: its ops and the tasks that failed alone (see `task`), or its failure.
pub enum RuleOut { Done(Vec<OutOp>, Vec<Fail>), Failed(Fail) }

fn walk<'v>(v: &'v Val, path: &[String]) -> Option<&'v Val> {
    let mut cur = v;
    for k in path { cur = cur.get(k)?; }
    if matches!(cur, Val::Null) { None } else { Some(cur) }
}

/// What is at `rel` inside `v`, a null included.
fn at<'v>(v: &'v Val, rel: &[String]) -> Option<&'v Val> {
    let mut cur = v;
    for k in rel { cur = cur.get(k)?; }
    Some(cur)
}

/// Puts `val` at `rel` inside `root`; the parent must exist. Returns false when it doesn't.
fn put(root: &mut Val, rel: &[String], val: Val) -> bool {
    let (last, head) = match rel.split_last() { Some(x) => x, None => { *root = val; return true; } };
    let mut cur = root;
    for k in head { cur = match cur.get_mut(k) { Some(c) => c, None => return false }; }
    match cur {
        Val::Rec(r) => { r.insert(last.clone(), val); true }
        Val::List(l) => match index_of(last) { Some(i) if i < l.len() => { Rc::make_mut(l)[i] = val; true } _ => false },
        _ => false,
    }
}

/// Undoes a `put` at `rel` inside `root`: the old value goes back, or the key that was new goes.
fn take_back(root: &mut Val, rel: &[String], old: Option<Val>) {
    match old {
        Some(v) => { put(root, rel, v); }
        None => if let Some((last, head)) = rel.split_last() {
            let mut cur = root;
            for k in head { cur = match cur.get_mut(k) { Some(c) => c, None => return }; }
            if let Val::Rec(r) = cur { r.remove(last); }
        },
    }
}

impl<'a> Ev<'a> {
    pub fn new(decls: &'a [Decl], atlas: &'a Val) -> Self {
        Ev { decls, types: types_of(decls), atlas, tx: Tx::default(), locals: Vec::new(), undo: Vec::new(), marks: Vec::new(), base: 0, steps: 0, depth: 0, ret: None,
            owned: Vec::new(), starts: Vec::new(), next_task: 1, task: 0 }
    }

    // ---------- tasks ----------
    /// Puts `f` in place of the running task's frame, and the running task's frame in `f`.
    pub(crate) fn swap_frame(&mut self, f: &mut Frame) {
        std::mem::swap(&mut self.locals, &mut f.locals);
        std::mem::swap(&mut self.undo, &mut f.undo);
        std::mem::swap(&mut self.marks, &mut f.marks);
        std::mem::swap(&mut self.base, &mut f.base);
        std::mem::swap(&mut self.depth, &mut f.depth);
        std::mem::swap(&mut self.ret, &mut f.ret);
        std::mem::swap(&mut self.owned, &mut f.owned);
    }
    /// A frame for an arm or a branch: the names it can see, as they are now.
    pub(crate) fn snapshot(&self) -> Frame {
        Frame { locals: self.locals[self.base..].to_vec(), depth: self.depth, ..Frame::default() }
    }
    /// Starts a task (it runs when the scheduler next gets its turn); its number, or a fault past the bound on tasks.
    pub(crate) fn new_task(&mut self, s: Start<'a>, f: Frame, pos: Pos) -> R<u32> {
        if self.next_task >= MAX_TASKS { return hard("LIMIT", pos, format!("more than {} tasks", MAX_TASKS)); }
        let id = self.next_task;
        self.next_task += 1;
        self.starts.push((id, s, f));
        Ok(id)
    }

    /// The place in the Atlas at `path`, read as its declared type: MISSING when it isn't there, SHAPE when it doesn't
    /// fit its type.
    pub(crate) fn read_typed(&self, path: &[String], pos: Pos) -> R<Val> {
        let t = match self.types.path_ty(path) { Some(t) => t, None => return hard("TYPE", pos, format!("{} has no type", shown(path))) };
        // an option field whose record is there and whose key isn't: the empty option (a null is there, and doesn't fit)
        if let (Ty::Opt(_), Some((k, parent))) = (&t, path.split_last()) {
            if self.peek(parent, |v| matches!(v, Some(Val::Rec(r)) if r.get(k).is_none())) { return Ok(Val::Bool(false)); }
        }
        // read as its type where it lies, with no copy of the JSON first
        self.peek(path, |raw| match raw {
            None => soft("MISSING", pos, format!("{} isn't in the Atlas", shown(path))),
            Some(raw) => match self.types.from_json(raw, &t, 0) { Some(v) => Ok(v), None => soft("SHAPE", pos, format!("{} isn't {}", shown(path), t.show())) },
        })
    }

    pub(crate) fn tick(&mut self, pos: Pos) -> R<()> {
        self.steps += 1;
        if self.steps > MAX_STEPS { return hard("LIMIT", pos, format!("more than {} steps", MAX_STEPS)); }
        Ok(())
    }

    fn local(&self, n: &str) -> Option<&Val> { self.locals[self.base..].iter().rev().find(|(k, _)| k == n).map(|(_, v)| v) }
    fn local_at(&self, n: &str) -> Option<usize> { self.locals[self.base..].iter().rposition(|(k, _)| k == n).map(|i| i + self.base) }

    // ---------- the atlas, seen through the journal ----------
    fn read(&self, path: &[String]) -> Option<Val> {
        if let Some(i) = self.tx.over(path) { let (p, v) = &self.tx.writes[i]; return walk(v, &path[p.len()..]).cloned(); }
        let mut base = walk(self.atlas, path)?.clone();
        if !self.tx.within(path) { return Some(base); }
        for (p, v) in &self.tx.writes {
            if p.len() > path.len() && p.starts_with(path) { put(&mut base, &p[path.len()..], v.clone()); }
        }
        Some(base)
    }
    /// What `read` would give, lent to `f` instead of cloned when no staged write lies inside it (Step 1, exp7 1.8.185:
    /// a set on Atlas.items/K no longer copies all of Atlas.items to see that it is a record).
    fn peek<T>(&self, path: &[String], f: impl FnOnce(Option<&Val>) -> T) -> T {
        if let Some(i) = self.tx.over(path) { let (p, v) = &self.tx.writes[i]; return f(walk(v, &path[p.len()..])); }
        if self.tx.within(path) { let v = self.read(path); return f(v.as_ref()); }
        f(walk(self.atlas, path))
    }
    fn write(&mut self, path: &[String], val: Val, pos: Pos) -> R<()> {
        let missing = |p: &[String]| format!("{} isn't in the Atlas", shown(p));
        let noted = !self.marks.is_empty();
        if let Some(i) = self.tx.over(path) {
            let (p, v) = &mut self.tx.writes[i];
            let rel = &path[p.len()..];
            let old = if noted { at(v, rel).cloned() } else { None };
            if !put(v, rel, val) { return soft("MISSING", pos, missing(&path[..path.len() - 1])); }
            if noted { self.tx.log.push(Back::In(i, rel.to_vec(), old)); }
            return Ok(());
        }
        let parent = &path[..path.len() - 1];
        let last = &path[path.len() - 1];
        // no write holds the parent (it would hold `path` too), and one inside it changes neither what it is nor how long
        // a list is, so the Atlas as it was says it
        let ok = match walk(self.atlas, parent) {
            Some(Val::Rec(_)) => true,
            Some(Val::List(l)) => matches!(index_of(last), Some(i) if i < l.len()),
            _ => false,
        };
        if !ok { return soft("MISSING", pos, missing(parent)); }
        if self.tx.within(path) {
            let mut out = Vec::new();
            let mut kept = Vec::with_capacity(self.tx.writes.len());
            for (i, w) in std::mem::take(&mut self.tx.writes).into_iter().enumerate() { if w.0.starts_with(path) { out.push((i, w)); } else { kept.push(w); } }
            self.tx.replace(kept);
            if noted { self.tx.log.push(Back::Out(out)); }
        }
        self.tx.push(path.to_vec(), val);
        if noted { self.tx.log.push(Back::Pop); }
        Ok(())
    }

    // ---------- statements ----------
    pub(crate) fn block(&mut self, l: &[Stmt]) -> R<Val> {
        let n = self.locals.len();
        let r = self.stmts(l);
        self.locals.truncate(n);
        r
    }
    pub(crate) fn stmts(&mut self, l: &[Stmt]) -> R<Val> {
        let mut last = Val::Unit;
        let mut defers: Vec<&[Stmt]> = Vec::new();
        let mut r = Ok(());
        for s in l {
            if let Stmt::Defer(b, _) = s { defers.push(b); last = Val::Unit; continue; }
            match self.stmt(s) { Ok(v) => last = v, Err(f) => { r = Err(f); break; } }
        }
        if defers.is_empty() { return r.map(|_| last); }
        match r {
            Err(f) if !is_jump(&f) => Err(f),
            r => {
                // a return on its way up keeps its value while the defers run
                let ret = self.ret.take();
                for d in defers.iter().rev() { self.block(d)?; }
                self.ret = ret;
                r.map(|_| last)
            }
        }
    }
    pub(crate) fn stmt(&mut self, s: &Stmt) -> R<Val> {
        match s {
            Stmt::Bind(n, _, e, _, pos) => {
                let v = self.expr(e)?;
                if matches!(v, Val::Unit) { return hard("TYPE", *pos, format!("{} is given nothing", n)); }
                self.locals.push((n.clone(), v)); Ok(Val::Unit)
            }
            Stmt::Ex(e) => self.expr(e),
            Stmt::Set(root, segs, op, v, pos) => { self.set(root, segs, *op, v, *pos)?; Ok(Val::Unit) }
            Stmt::Break(pos) => hard("BREAK", *pos, "break".into()),
            Stmt::Return(e, pos) => {
                let v = match e { Some(e) => self.expr(e)?, None => Val::Unit };
                self.ret = Some(v);
                hard("RETURN", *pos, "return".into())
            }
            // a block runs its defers itself (see stmts)
            Stmt::Defer(..) => Ok(Val::Unit),
        }
    }
    fn path(&mut self, root: &str, segs: &[Seg]) -> R<Vec<String>> {
        let mut p = vec![root.to_string()];
        for s in segs {
            match s {
                Seg::Lit(k) => p.push(k.clone()),
                Seg::Ex(e) => { let v = self.expr(e)?; p.push(self.seg(&v, pos_of(e))?); }
                // saved, a full option is its value: `?` adds no key
                Seg::Opt => {}
            }
        }
        Ok(p)
    }
    fn seg(&self, v: &Val, pos: Pos) -> R<String> {
        match v {
            Val::Str(s) if s.is_empty() || s.contains('/') => soft("PATH", pos, format!("{:?} can't be part of an atlas path", s)),
            Val::Str(s) => Ok(s.clone()),
            Val::Int(n) if (0..1_000_000_000).contains(n) => Ok(n.to_string()),
            Val::Int(_) => soft("PATH", pos, "an index in a path is an int from 0".into()),
            x => hard("TYPE", pos, format!("a path part is a string or an int, not {}", x.kind())),
        }
    }
    /// `set Target op Value`: on the Atlas it proposes ops (`set`, `delta`, `add`, `remove`) and writes the journal; on
    /// a var it changes the var.
    fn set(&mut self, root: &Root, segs: &[Seg], op: SetOp, v: &Expr, pos: Pos) -> R<()> {
        match root {
            Root::Atlas => {
                let mut path = Vec::with_capacity(segs.len());
                for s in segs {
                    match s {
                        Seg::Lit(k) => path.push(k.clone()),
                        Seg::Ex(e) => { let x = self.expr(e)?; path.push(self.seg(&x, pos_of(e))?); }
                        // `?` (language 13): the option there must be full; saved, it is its value, so no key is added
                        Seg::Opt => if self.peek(&path, |v| matches!(v, None | Some(Val::Null))) { return soft("MISSING", pos, format!("{} is empty", shown(&path))); },
                    }
                }
                let val = self.expr(v)?;
                self.set_atlas(path, op, val, pos)
            }
            Root::Local(n) => {
                // `set X = X op R`: worked out in X where it lies
                if let (true, SetOp::Eq, Expr::Bin(b, x, r, bpos)) = (segs.is_empty(), op, v) {
                    if matches!(&**x, Expr::Name(m, _) if m == n) && pure(r) { return self.set_self(n, *b, pos_of(x), r, *bpos); }
                }
                let keys = self.keys(segs, pos)?;
                let val = self.expr(v)?;
                self.set_local(n, &keys, op, val, pos)
            }
        }
    }
    /// The keys of a part of a var: `.field` (true) or `[index]` (false), each with where it is written; `?` is `Unit`.
    pub(crate) fn keys(&mut self, segs: &[Seg], pos: Pos) -> R<Vec<(Val, bool, Pos)>> {
        let mut keys = Vec::with_capacity(segs.len());
        for s in segs {
            match s {
                Seg::Lit(k) => keys.push((Val::Str(k.clone()), true, pos)),
                Seg::Ex(e) => keys.push((self.expr(e)?, false, pos_of(e))),
                // `?`: into the option (language 13)
                Seg::Opt => keys.push((Val::Unit, true, pos)),
            }
        }
        Ok(keys)
    }
    /// `set` on the var `n` (at `keys`, a part of it) with a value already worked out.
    pub(crate) fn set_local(&mut self, n: &str, keys: &[(Val, bool, Pos)], op: SetOp, val: Val, pos: Pos) -> R<()> {
        let at = match self.local_at(n) { Some(i) => i, None => return hard("UNKNOWN_NAME", pos, format!("{} has no value here", n)) };
        if matches!(val, Val::Unit) { return hard("TYPE", pos, "set needs a value".into()); }
        // `change` works its value out before it writes it, so a change that fails has changed nothing
        let old = change(&mut self.locals[at].1, keys, op, val, pos)?;
        if !self.marks.is_empty() { self.undo.push(Undo { at, keys: keys.iter().map(|k| k.0.clone()).collect(), old }); }
        Ok(())
    }
    /// `set X = X op R` when R holds no statement: as `expr` and `set_local` would do it, counting the same steps and
    /// failing the same way, but worked out in X where it lies, so adding to a list or a text adds to it instead of
    /// copying it first (Exp7 1.8.244: before, a loop of `set L = L + array{I}` took time in the square of its length).
    /// R can't change a var (see `pure`), so X after R is worked out is X as it was before.
    fn set_self(&mut self, n: &str, op: Bin, npos: Pos, r: &Expr, bpos: Pos) -> R<()> {
        self.tick(bpos)?;
        self.tick(npos)?;
        if self.local_at(n).is_none() { return hard("UNKNOWN_NAME", npos, format!("{} has no value here", n)); }
        let y = self.expr(r)?;
        let at = match self.local_at(n) { Some(i) => i, None => return hard("UNKNOWN_NAME", npos, format!("{} has no value here", n)) };
        let old = arith_in(op, &mut self.locals[at].1, y, bpos)?;
        if !self.marks.is_empty() { self.undo.push(Undo { at, keys: Vec::new(), old }); }
        Ok(())
    }

    fn set_atlas(&mut self, path: Vec<String>, op: SetOp, val: Val, pos: Pos) -> R<()> {
        self.guard(&path, op, pos)?;
        // the value as JSON carries it: option fields become their values, or no key (phase O1)
        let ty = self.types.path_ty(&path);
        if let (Some(Ty::Opt(inner)), SetOp::Eq) = (&ty, op) {
            return match val {
                Val::Bool(false) => { self.drop_key(&path, pos)?; self.op(OutOp { op: "drop", path, value: Val::Unit }, pos); Ok(()) }
                Val::Opt(x) => {
                    let v = self.types.saved(&x, inner, 0).unwrap_or(*x);
                    out_check(&v, pos)?;
                    self.write(&path, v.clone(), pos)?;
                    self.op(OutOp { op: "set", path, value: v }, pos);
                    Ok(())
                }
                x => hard("TYPE", pos, format!("{} takes an option, not {}", shown(&path), x.kind())),
            };
        }
        // -= on a map takes entries out by their keys (language 14): each must be there (MISSING) and read as the map's
        // type (SHAPE), so the circuit drops only what it can read; each goes out as a drop op
        if let (Some(Ty::Map(inner)), SetOp::Sub) = (&ty, op) {
            let keys = match val { Val::List(l) => l, x => return hard("TYPE", pos, format!("-= on {} takes a list of keys, not {}", shown(&path), x.kind())) };
            for k in Rc::unwrap_or_clone(keys) {
                let k = match k { Val::Str(k) => k, x => return hard("TYPE", pos, format!("a key of {} is text, not {}", shown(&path), x.kind())) };
                let mut at = path.clone();
                at.push(k);
                match self.read(&at) {
                    None | Some(Val::Null) => return soft("MISSING", pos, format!("{} isn't in the Atlas", shown(&at))),
                    Some(raw) => if self.types.from_json(&raw, inner, 0).is_none() {
                        return hard("SHAPE", pos, format!("{} holds what isn't {}; -= doesn't take it out", shown(&at), inner.show()));
                    },
                }
                self.drop_key(&at, pos)?;
                self.op(OutOp { op: "drop", path: at, value: Val::Unit }, pos);
            }
            return Ok(());
        }
        let val = match &ty { Some(t) => self.types.saved(&val, t, 0).unwrap_or(val), None => val };
        out_check(&val, pos)?;
        let cur = |s: &Self| s.read_typed(&path, pos);
        match op {
            SetOp::Eq => {
                self.write(&path, val.clone(), pos)?;
                self.op(OutOp { op: "set", path, value: val }, pos);
            }
            SetOp::Add | SetOp::Sub => match (cur(self)?, val) {
                (a @ (Val::Int(_) | Val::Float(_)), b @ (Val::Int(_) | Val::Float(_))) => {
                    let by = if op == SetOp::Add { b } else { arith(Bin::Sub, zero_of(&b), b, pos)? };
                    let n = arith(Bin::Add, a, by.clone(), pos)?;
                    out_check(&n, pos)?;
                    out_check(&by, pos)?;
                    self.write(&path, n, pos)?;
                    self.op(OutOp { op: "delta", path, value: by }, pos);
                }
                (Val::List(mut lv), Val::List(items)) => {
                    let l = Rc::make_mut(&mut lv);
                    let mut ops = Vec::with_capacity(items.len());
                    for x in Rc::unwrap_or_clone(items) {
                        let at = l.iter().position(|y| *y == x);
                        if op == SetOp::Add {
                            if at.is_some() { return soft("IN_LIST", pos, format!("an item is already in {}", shown(&path))); }
                            l.push(x.clone());
                        } else {
                            match at { Some(i) => { l.remove(i); } None => return soft("MISSING", pos, format!("an item isn't in {}", shown(&path))) }
                        }
                        ops.push(OutOp { op: if op == SetOp::Add { "add" } else { "remove" }, path: path.clone(), value: x });
                    }
                    self.write(&path, Val::List(lv), pos)?;
                    for o in ops { self.op(o, pos); }
                }
                (Val::Str(a), Val::Str(b)) if op == SetOp::Add => {
                    let t = Val::Str(a + &b);
                    self.write(&path, t.clone(), pos)?;
                    self.op(OutOp { op: "set", path, value: t }, pos);
                }
                (a, b) => return hard("TYPE", pos, format!("{} can't take {} and {}", op.text(), a.kind(), b.kind())),
            },
            SetOp::Mul | SetOp::Div => {
                let n = arith(if op == SetOp::Mul { Bin::Mul } else { Bin::Div }, cur(self)?, val, pos)?;
                out_check(&n, pos)?;
                self.write(&path, n.clone(), pos)?;
                self.op(OutOp { op: "set", path, value: n }, pos);
            }
        }
        Ok(())
    }

    fn op(&mut self, o: OutOp, pos: Pos) { self.tx.ops.push(o); self.tx.by.push((self.task, pos)); }

    /// Empties the option field at `path`: its key leaves its record, which must be there (MISSING otherwise). A key
    /// already gone stays gone.
    /// A set doesn't write over what the circuit can't read. Language 11: a map read leaves out an entry that doesn't fit
    /// its type, so an entry can look missing and still hold what the person saved; a set of a whole map entry that is
    /// there and doesn't fit fails (`SHAPE`), and nothing is written. Language 13: an `=` set (or emptying an option)
    /// of a whole struct, list or map that is there fails the same way unless the circuit reads all of it: it fits, and
    /// holds no key and no map entry its type leaves out (`Types::covers`). A set of one field inside such a place still
    /// writes that field alone, and a field that holds a single value is written over as before.
    fn guard(&self, path: &[String], op: SetOp, pos: Pos) -> R<()> {
        let parent = match path.split_last() { Some((_, p)) => p, None => return Ok(()) };
        let (t, raw) = match (self.types.path_ty(path), self.read(path)) { (Some(t), Some(raw)) => (t, raw), _ => return Ok(()) };
        let mut inner = &t;
        while let Ty::Opt(x) = inner { inner = x; }
        let whole = match inner { Ty::List(_) | Ty::Map(_) => true, Ty::Named(n) => self.types.fields(n).is_some(), _ => false };
        if op == SetOp::Eq && whole {
            if !self.types.covers(&raw, &t, 0) {
                return hard("SHAPE", pos, format!("{} holds what isn't all read as {}; a set doesn't write over it", shown(path), t.show()));
            }
            return Ok(());
        }
        if matches!(self.types.path_ty(parent), Some(Ty::Map(_))) && self.types.from_json(&raw, &t, 0).is_none() {
            return hard("SHAPE", pos, format!("{} holds what isn't {}; a set doesn't write over it", shown(path), t.show()));
        }
        Ok(())
    }

    fn drop_key(&mut self, path: &[String], pos: Pos) -> R<()> {
        let (k, parent) = match path.split_last() { Some(x) => x, None => return hard("TYPE", pos, "the Atlas itself isn't an option".into()) };
        let mut r = match self.read(parent) { Some(Val::Rec(r)) => r, _ => return soft("MISSING", pos, format!("{} isn't in the Atlas", shown(parent))) };
        if r.remove(k).is_none() { return Ok(()); }
        if parent.is_empty() {
            // a top-level field: the whole Atlas as the journal has it, without the key
            let old = self.tx.replace(vec![(Vec::new(), Val::Rec(r))]);
            if !self.marks.is_empty() { self.tx.log.push(Back::All(old)); }
            return Ok(());
        }
        self.write(parent, Val::Rec(r), pos)
    }

    /// Rolls back what task `id` changed in the Atlas: its ops are taken out and the others are made again, in order,
    /// on the Atlas as it was. An op that can't be made without what was rolled back is left out too; each such op
    /// comes back as an `UNDONE` fault at the place it was made.
    pub(crate) fn roll_back(&mut self, id: u32) -> Vec<Fail> {
        if !self.tx.by.iter().any(|b| b.0 == id) { return Vec::new(); }
        let old = std::mem::take(&mut self.tx);
        let mut left = Vec::new();
        for (o, (t, pos)) in old.ops.into_iter().zip(old.by) {
            if t == id { continue; }
            match self.redo(&o, pos) {
                Ok(()) => { self.tx.ops.push(o); self.tx.by.push((t, pos)); }
                Err(f) => left.push(Fail { code: "UNDONE", pos, detail: format!("a change left out: it needed what a failed task changed ({}, {})", f.code, f.detail), hard: true }),
            }
        }
        left
    }
    /// Makes an op again on the Atlas as the journal has it.
    fn redo(&mut self, o: &OutOp, pos: Pos) -> R<()> {
        let p = &o.path;
        match o.op {
            "set" => self.write(p, o.value.clone(), pos),
            "drop" => self.drop_key(p, pos),
            "delta" => { let n = arith(Bin::Add, self.read_typed(p, pos)?, o.value.clone(), pos)?; out_check(&n, pos)?; self.write(p, n, pos) }
            _ => match self.read_typed(p, pos)? {
                Val::List(mut lv) => {
                    let l = Rc::make_mut(&mut lv);
                    let at = l.iter().position(|y| *y == o.value);
                    if o.op == "add" {
                        if at.is_some() { return soft("IN_LIST", pos, format!("an item is already in {}", shown(p))); }
                        l.push(o.value.clone());
                    } else {
                        match at { Some(i) => { l.remove(i); } None => return soft("MISSING", pos, format!("an item isn't in {}", shown(p))) }
                    }
                    self.write(p, Val::List(lv), pos)
                }
                x => hard("TYPE", pos, format!("{} can't take {}", o.op, x.kind())),
            },
        }
    }

    /// Runs `f` as a failure context: when it fails (soft), the journal and the names go back to where they were.
    pub(crate) fn context<X>(&mut self, f: impl FnOnce(&mut Self) -> R<X>) -> R<X> { self.trial(f, false) }

    /// Runs `f` with rollback: the journal, the names and the vars go back to where they were when it fails (soft), or
    /// always when `always` is set (`not`).
    fn trial<X>(&mut self, f: impl FnOnce(&mut Self) -> R<X>, always: bool) -> R<X> {
        let (log, ops) = (self.tx.log.len(), self.tx.ops.len());
        let n = self.locals.len();
        let m = self.undo.len();
        self.marks.push(m);
        let r = f(self);
        self.marks.pop();
        let back = match &r { Ok(_) => always, Err(e) => !e.hard };
        if back {
            self.tx.back_to(log);
            self.tx.ops.truncate(ops);
            self.tx.by.truncate(ops);
            self.locals.truncate(n);
            // last first, so each goes back onto the value as it was just after its change
            while self.undo.len() > m {
                let u = self.undo.pop().expect("undo has an entry");
                if u.at < n { restore(&mut self.locals[u.at].1, &u.keys, u.old); }
            }
        }
        // no context is left open to go back to: what the logs hold is never read again
        if self.marks.is_empty() { self.tx.log.clear(); self.undo.clear(); }
        r
    }

    // ---------- expressions ----------
    pub fn expr(&mut self, e: &Expr) -> R<Val> {
        self.tick(pos_of(e))?;
        match e {
            Expr::Int(n) => Ok(Val::Int(*n)),
            Expr::Float(n) => Ok(Val::Float(*n)),
            Expr::Str(s) => Ok(Val::Str(s.clone())),
            Expr::Bool(b) => Ok(Val::Bool(*b)),
            Expr::Name(n, pos) => match self.local(n) { Some(v) => Ok(v.clone()), None => hard("UNKNOWN_NAME", *pos, format!("{} has no value here", n)) },
            Expr::At(r, s, pos) => {
                let p = self.path(r, s)?;
                self.read_typed(&p, *pos)
            }
            Expr::Field(a, f, pos) => {
                // an enum's value: `name.Value`
                if let Expr::Name(n, _) = &**a {
                    if self.local(n).is_none() && self.types.values(n).is_some() { return Ok(Val::Str(f.clone())); }
                }
                if let Some(keys) = self.lent(e)? { return self.lent_at(&keys, |v| Ok(v.clone())); }
                let v = self.expr(a)?; member(&v, f, *pos).cloned()
            }
            Expr::Index(a, i, pos) => {
                if let Some(keys) = self.lent(e)? { return self.lent_at(&keys, |v| Ok(v.clone())); }
                let v = self.expr(a)?; let i = self.expr(i)?; index(&v, &i, *pos).cloned()
            }
            Expr::Query(a, pos) => match self.expr(a)? {
                Val::Bool(true) => Ok(Val::Bool(true)),
                Val::Bool(false) => soft("FALSE", *pos, "it is false".into()),
                Val::Opt(v) => Ok(*v),
                x => hard("TYPE", *pos, format!("? asks a logic value or an option, not {}", x.kind())),
            },
            Expr::Neg(a, pos) => match self.expr(a)? {
                Val::Int(n) => match n.checked_neg() { Some(m) => Ok(Val::Int(m)), None => hard("OVERFLOW", *pos, "the int is past 64 bits".into()) },
                Val::Float(n) => Ok(Val::Float(-n)),
                x => hard("TYPE", *pos, format!("- takes an int or a float, not {}", x.kind())),
            },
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
                if self.local(n).is_some() {
                    if let Some(keys) = self.lent(e)? { return self.lent_at(&keys, |v| Ok(v.clone())); }
                }
                if let Some(v) = self.local(n).cloned() {
                    if *brackets && args.len() == 1 && named.is_empty() { let i = self.expr(&args[0])?; return index(&v, &i, *pos).cloned(); }
                    if let (false, [Expr::Int(i)], true) = (*brackets, args.as_slice(), named.is_empty()) { return item(&v, *i as usize, *pos); }
                    return hard("TYPE", *pos, format!("{} is a value, not a function", n));
                }
                let mut vals = Vec::with_capacity(args.len());
                for a in args { vals.push(self.expr(a)?); }
                let mut nv = Vec::with_capacity(named.len());
                for (k, a) in named { nv.push((k.clone(), self.expr(a)?)); }
                self.call(n, vals, nv, *pos)
            }
            Expr::List(l) => { let mut v = Vec::with_capacity(l.len()); for x in l { v.push(self.expr(x)?); } Ok(crate::json::list(v)) }
            Expr::Length(a, pos) => {
                if self.steady(a) {
                    self.tick(pos_of(a))?;
                    if let Some(keys) = self.lent(a)? { return self.lent_at(&keys, |v| length(v, *pos)); }
                }
                let v = self.expr(a)?;
                length(&v, *pos)
            }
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
                Ok(crate::json::list(out))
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
            Expr::Case(x, arms, pos) => {
                let v = self.expr(x)?;
                for (p, _, e) in arms {
                    if hit(p, &v) { return self.expr(e); }
                }
                soft("NO_MATCH", *pos, "no pattern matched".into())
            }
            Expr::Loop(body, pos) => loop {
                self.tick(*pos)?;
                match self.block(body) {
                    Ok(_) => {}
                    Err(f) if f.code == "BREAK" => return Ok(Val::Unit),
                    Err(f) => return Err(f),
                }
            },
            Expr::Spawn(b, pos) => match b.as_slice() {
                [Stmt::Ex(Expr::Call(n, args, named, _, _))] => {
                    let mut vals = Vec::with_capacity(args.len());
                    for a in args { vals.push(self.expr(a)?); }
                    let mut nv = Vec::with_capacity(named.len());
                    for (k, a) in named { nv.push((k.clone(), self.expr(a)?)); }
                    let id = self.new_task(Start::Call(n.clone(), vals, nv, *pos), Frame::default(), *pos)?;
                    Ok(Val::Task(id))
                }
                _ => hard("SPAWN", *pos, "spawn takes one call".into()),
            },
            // the checker keeps every step that suspends in a <suspends> function, where `task` runs it
            Expr::Conc(_, _, pos) | Expr::Branch(_, pos) | Expr::Await(_, pos) => hard("SUSPENDS", *pos, "a step that suspends outside a task".into()),
            Expr::Construct(n, fields, pos) => {
                let want: Vec<String> = match self.types.fields(n) { Some(f) => f.iter().map(|x| x.0.clone()).collect(), None => return hard("TYPE", *pos, format!("there is no struct {}", n)) };
                let mut got: Vec<(String, Val)> = Vec::with_capacity(fields.len());
                for (f, x, _) in fields { got.push((f.clone(), self.expr(x)?)); }
                // the fields in the order the struct declares them
                let mut r = crate::json::Rec::new();
                for f in want {
                    match got.iter().position(|g| g.0 == f) { Some(i) => r.insert(f, got.swap_remove(i).1), None => return hard("TYPE", *pos, format!("{} isn't given", f)) }
                }
                Ok(Val::Rec(r))
            }
        }
    }

    /// The names each pass of a `for` or `first` binds, in order.
    pub(crate) fn items(&mut self, g: &Gen, what: &str, pos: Pos) -> R<Vec<Vec<(String, Val)>>> {
        match g {
            Gen::Each { index, var, list } => {
                let pairs: Vec<(Val, Val)> = match self.expr(list)? {
                    Val::List(l) => Rc::unwrap_or_clone(l).into_iter().enumerate().map(|(i, x)| (Val::Int(i as i64), x)).collect(),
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
                    (Val::Int(a), Val::Int(b)) => (*a as i128, *b as i128),
                    _ => return hard("TYPE", pos, format!("a range runs between ints, not {} and {}", a.kind(), b.kind())),
                };
                if b < a { return Ok(Vec::new()); }
                if b - a + 1 > MAX_STEPS as i128 { return hard("LIMIT", pos, format!("a range of more than {} numbers", MAX_STEPS)); }
                Ok((a..=b).map(|x| vec![(var.clone(), Val::Int(x as i64))]).collect())
            }
        }
    }

    /// Whether `e` is a part of a local value (`L[I]`, `P.x`, `M[K].f[2]`) whose keys are plain: names, numbers, text,
    /// sums of them and other such parts. Working such keys out changes nothing, so the part can be read where it lies.
    fn steady(&self, e: &Expr) -> bool {
        match e {
            Expr::Name(n, _) => self.local(n).is_some(),
            Expr::Field(a, _, _) => self.steady(a),
            Expr::Index(a, i, _) => self.steady(a) && self.plain(i),
            Expr::Call(n, args, named, true, _) => args.len() == 1 && named.is_empty() && self.local(n).is_some() && self.plain(&args[0]),
            _ => false,
        }
    }
    fn plain(&self, e: &Expr) -> bool {
        match e {
            Expr::Int(_) | Expr::Str(_) => true,
            Expr::Bin(_, a, b, _) => self.plain(a) && self.plain(b),
            Expr::Neg(a, _) => self.plain(a),
            _ => self.steady(e),
        }
    }
    /// The part of a local value `e` names, read where it lies instead of copying what it is in (Exp7 1.8.217): the name
    /// and its keys, worked out in the order `expr` would, counting the same steps and failing the same way. The step for
    /// `e` itself is already counted. None when `e` isn't such a part.
    fn lent(&mut self, e: &Expr) -> R<Option<(usize, Vec<Val>)>> {
        if !self.steady(e) { return Ok(None); }
        let mut keys = Vec::new();
        let at = self.lend(e, &mut keys)?;
        Ok(Some((at, keys)))
    }
    fn lend(&mut self, e: &Expr, keys: &mut Vec<Val>) -> R<usize> {
        let (at, key, pos) = match e {
            Expr::Field(a, f, pos) => { self.tick(pos_of(a))?; (self.lend(a, keys)?, Val::Str(f.clone()), *pos) }
            Expr::Index(a, i, pos) => { self.tick(pos_of(a))?; let at = self.lend(a, keys)?; (at, self.expr(i)?, *pos) }
            Expr::Call(n, args, _, _, pos) => {
                let at = match self.local_at(n) { Some(at) => at, None => return hard("UNKNOWN_NAME", *pos, format!("{} has no value here", n)) };
                (at, self.expr(&args[0])?, *pos)
            }
            Expr::Name(n, pos) => return match self.local_at(n) { Some(at) => Ok(at), None => hard("UNKNOWN_NAME", *pos, format!("{} has no value here", n)) },
            _ => return hard("TYPE", pos_of(e), "it isn't a part of a value".into()),
        };
        // the part must be there before the next key is worked out, as when each part is read in turn
        let v = follow(&self.locals[at].1, keys);
        if let Expr::Field(_, f, _) = e { member(v, f, pos)?; } else { index(v, &key, pos)?; }
        keys.push(key);
        Ok(at)
    }
    fn lent_at<T>(&self, (at, keys): &(usize, Vec<Val>), f: impl FnOnce(&Val) -> R<T>) -> R<T> { f(follow(&self.locals[*at].1, keys)) }

    fn call(&mut self, name: &str, args: Vec<Val>, named: Vec<(String, Val)>, pos: Pos) -> R<Val> {
        if name == crate::check::SUM_FLOAT {
            return match args.as_slice() { [Val::List(l)] if l.is_empty() => Ok(Val::Float(0.0)), _ => builtin("Sum", args, pos) };
        }
        if crate::check::builtin(name).is_some() {
            if !named.is_empty() { return hard("ARITY", pos, format!("{} has no named parameters", name)); }
            if name == "Sleep" || crate::task::is_host(name) { return hard("SUSPENDS", pos, format!("{} outside a task", name)); }
            if crate::planning::is(name) { return crate::planning::run(name, args, &mut self.steps, pos); }
            return builtin(name, args, pos);
        }
        if self.decls.iter().any(|d| matches!(d, Decl::Func { name: n, effects, .. } if n == name && crate::check::suspends(effects))) {
            return hard("SUSPENDS", pos, format!("{} is <suspends> and is called outside a task", name));
        }
        let (body, n, base) = self.enter(name, args, named, pos)?;
        let r = self.body(body);
        self.leave(n, base);
        r
    }
    /// Starts a call of the function `name`: its arguments become its names. Gives its body and what `leave` puts back.
    pub(crate) fn enter(&mut self, name: &str, args: Vec<Val>, named: Vec<(String, Val)>, pos: Pos) -> R<(&'a Expr, usize, usize)> {
        let (params, want, body) = match self.decls.iter().find(|d| matches!(d, Decl::Func { name: n, .. } if n == name)) {
            Some(Decl::Func { params, named, body, .. }) => (params, named, body),
            _ => return hard("UNKNOWN_FUNCTION", pos, format!("there is no function {}", name)),
        };
        if params.len() != args.len() { return hard("ARITY", pos, format!("{} takes {} argument(s)", name, params.len())); }
        if want.len() != named.len() || want.iter().any(|k| !named.iter().any(|x| x.0 == k.0)) {
            return hard("ARITY", pos, format!("{} takes the named arguments {}", name, want.iter().map(|k| format!("?{}", k.0)).collect::<Vec<_>>().join(", ")));
        }
        if self.depth >= MAX_DEPTH { return hard("LIMIT", pos, format!("calls nested more than {} deep", MAX_DEPTH)); }
        self.depth += 1;
        let (base, n) = (self.base, self.locals.len());
        self.base = n;
        for ((p, _), a) in params.iter().zip(args) { self.locals.push((p.clone(), a)); }
        self.locals.extend(named);
        Ok((body, n, base))
    }
    /// Ends a call `enter` started.
    pub(crate) fn leave(&mut self, n: usize, base: usize) { self.locals.truncate(n); self.base = base; self.depth -= 1; }

    /// A function's body: its value, or the value its `return` gives.
    pub(crate) fn body(&mut self, body: &Expr) -> R<Val> {
        match self.expr(body) {
            Err(f) if f.code == "RETURN" => Ok(self.ret.take().unwrap_or(Val::Unit)),
            // the checker keeps break inside its loop; one that got out is a fault
            Err(f) if f.code == "BREAK" => hard("TYPE", f.pos, "a break outside a loop".into()),
            r => r,
        }
    }

    // ---------- running a declaration ----------
    /// Binds a function's parameters, positional and named, by name from the request's arguments record, each read as
    /// its declared type.
    pub(crate) fn bind_args(&mut self, params: &[(String, Ty)], args: &Val, pos: Pos) -> R<()> {
        if !matches!(args, Val::Rec(_)) { return hard("ARG_MISSING", pos, "the arguments are a record".into()); }
        for (p, t) in params {
            match args.get(p) {
                Some(Val::Null) | None => return hard("ARG_MISSING", pos, format!("no value given for {}", p)),
                Some(v) => match self.types.from_json(v, t, 0) {
                    Some(x) => self.locals.push((p.clone(), x)),
                    None => return hard("ARG_TYPE", pos, format!("{} isn't {}", p, t.show())),
                },
            }
        }
        Ok(())
    }

    /// The function `name`, with its parameters (positional, then named) and body.
    pub(crate) fn func(&self, name: &str) -> Option<(Vec<(String, Ty)>, &'a Expr, Pos)> {
        self.decls.iter().find_map(|d| match d {
            Decl::Func { name: n, params, named, body, pos, .. } if n == name => Some((params.iter().chain(named.iter()).cloned().collect(), body, *pos)),
            _ => None,
        })
    }
}

pub fn pos_of(e: &Expr) -> Pos {
    match e {
        Expr::Name(_, p) | Expr::At(_, _, p) | Expr::Field(_, _, p) | Expr::Index(_, _, p) | Expr::Query(_, p) | Expr::Neg(_, p)
        | Expr::Bin(_, _, _, p) | Expr::Cmp(_, _, _, p) | Expr::Or(_, _, p) | Expr::Not(_, p) | Expr::Call(_, _, _, _, p) | Expr::If(_, _, p)
        | Expr::For(_, _, _, p) | Expr::First(_, _, _, p) | Expr::Length(_, p) | Expr::Interp(_, p)
        | Expr::Opt(_, p) | Expr::Map(_, p) | Expr::Tuple(_, p) | Expr::TupleGet(_, _, p) | Expr::Construct(_, _, p)
        | Expr::Case(_, _, p) | Expr::Loop(_, p) | Expr::Spawn(_, p) | Expr::Conc(_, _, p) | Expr::Branch(_, p) | Expr::Await(_, p) => *p,
        Expr::And(a, _) => pos_of(a),
        Expr::List(l) => l.first().map(pos_of).unwrap_or_default(),
        Expr::Block(_) | Expr::Int(_) | Expr::Float(_) | Expr::Str(_) | Expr::Bool(_) => Pos::default(),
    }
}

/// A `case` pattern matches the value.
pub(crate) fn hit(p: &Pat, v: &Val) -> bool {
    match (p, v) {
        (Pat::Any, _) => true,
        (Pat::Int(a), Val::Int(b)) => a == b,
        (Pat::Str(a), Val::Str(b)) | (Pat::Enum(_, a), Val::Str(b)) => a == b,
        (Pat::Bool(a), Val::Bool(b)) => a == b,
        _ => false,
    }
}

/// An Atlas path as it is written: `Atlas.a.b.c`.
fn shown(p: &[String]) -> String { format!("Atlas.{}", p.join(".")) }

/// The structs and enums a circuit declares.
pub fn types_of(decls: &[Decl]) -> Types {
    let mut t = Types::default();
    for d in decls {
        match d {
            Decl::Struct { name, fields, .. } => t.structs.push((name.clone(), fields.iter().map(|f| (f.0.clone(), f.1.clone())).collect())),
            Decl::Enum { name, values, .. } => t.enums.push((name.clone(), values.iter().map(|v| v.0.clone()).collect())),
            _ => {}
        }
    }
    t
}

/// The part of `v` at keys already known to be there.
fn follow<'v>(v: &'v Val, keys: &[Val]) -> &'v Val {
    let mut cur = v;
    for k in keys {
        cur = match (cur, k) {
            (Val::List(l), Val::Int(n)) => match l.get(*n as usize) { Some(x) => x, None => return cur },
            (_, Val::Str(k)) => match cur.get(k) { Some(x) => x, None => return cur },
            _ => return cur,
        };
    }
    cur
}
fn member<'v>(v: &'v Val, f: &str, pos: Pos) -> R<&'v Val> {
    match v {
        Val::Rec(_) => match v.get(f) { Some(Val::Null) | None => hard("TYPE", pos, format!("it has no {}", f)), Some(x) => Ok(x) },
        x => hard("TYPE", pos, format!(".{} reads a struct, not {}", f, x.kind())),
    }
}
fn index<'v>(v: &'v Val, i: &Val, pos: Pos) -> R<&'v Val> {
    let got = match (v, i) {
        (Val::List(l), Val::Int(n)) => if *n >= 0 && *n < l.len() as i64 { l.get(*n as usize) } else { None },
        (Val::Rec(_), Val::Str(k)) => v.get(k),
        (Val::List(_), x) | (Val::Rec(_), x) => return hard("TYPE", pos, format!("{} can't index {}", x.kind(), v.kind())),
        (x, _) => return hard("TYPE", pos, format!("{} can't be indexed", x.kind())),
    };
    match got { Some(Val::Null) | None => soft("MISSING", pos, "no entry there".into()), Some(x) => Ok(x) }
}
fn length(v: &Val, pos: Pos) -> R<Val> {
    match v {
        Val::List(l) => Ok(Val::Int(l.len() as i64)),
        Val::Rec(r) => Ok(Val::Int(r.len() as i64)),
        Val::Str(t) => Ok(Val::Int(t.chars().count() as i64)),
        x => hard("TYPE", pos, format!(".Length takes a list, a map or a string, not {}", x.kind())),
    }
}

/// The first value inside `v` that JSON can't carry, if any: an option, a tuple, a rational or nothing.
pub fn unsaved(v: &Val) -> Option<&'static str> {
    match v {
        Val::Opt(_) => Some("an option"),
        Val::Tuple(_) => Some("a tuple"),
        Val::Rat(..) => Some("a rational"),
        Val::Unit => Some("nothing"),
        Val::Task(_) => Some("a task"),
        Val::List(l) => l.iter().find_map(unsaved),
        Val::Rec(r) => r.iter().find_map(|(_, x)| unsaved(x)),
        _ => None,
    }
}

/// A value written out (to the Atlas, or as a score) is one JSON carries, and its ints are within 2^53 so a JSON reader
/// holds them exactly. A fault otherwise (a bound reached).
pub(crate) fn out_check(v: &Val, pos: Pos) -> R<()> {
    fn big(v: &Val) -> bool {
        match v {
            Val::Int(i) => i.unsigned_abs() > MAX_OUT as u64,
            Val::List(l) => l.iter().any(big),
            Val::Rec(r) => r.iter().any(|(_, x)| big(x)),
            _ => false,
        }
    }
    if let Some(k) = unsaved(v) { return hard("TYPE", pos, format!("JSON can't carry {}", k)); }
    if big(v) { return hard("NUMBER", pos, "an int written out is past 2^53".into()); }
    Ok(())
}

/// 0 of the same kind as `v`.
fn zero_of(v: &Val) -> Val { if let Val::Float(_) = v { Val::Float(0.0) } else { Val::Int(0) } }

/// A tuple's item.
fn item(v: &Val, i: usize, pos: Pos) -> R<Val> {
    match v {
        Val::Tuple(t) => match t.get(i) { Some(x) => Ok(x.clone()), None => hard("TYPE", pos, format!("the tuple has {} items", t.len())) },
        x => hard("TYPE", pos, format!("({}) reads a tuple, not {}", i, x.kind())),
    }
}

/// Changes the part of a var's value at `keys` (`.field` is true for a field, false for `[index]`) with `op`, where it
/// lies: what it replaced, for the undo log. A change that fails changes nothing.
fn change(cur: &mut Val, keys: &[(Val, bool, Pos)], op: SetOp, val: Val, pos: Pos) -> R<Old> {
    let ((k, field, kp), head) = match keys.split_last() {
        None => return combine(cur, op, val, pos),
        Some(x) => x,
    };
    let mut at = cur;
    for (k, f, p) in head { at = step(at, k, *f, *p)?; }
    match (&mut *at, k) {
        (Val::Rec(r), Val::Str(key)) => {
            if op == SetOp::Eq {
                return Ok(match r.get_mut(key) { Some(x) => Old::Was(std::mem::replace(x, val)), None => { r.insert(key.clone(), val); Old::New } });
            }
            if matches!(r.get(key), Some(Val::Null) | None) { return soft("MISSING", *kp, format!("it has no {}", key)); }
            match r.get_mut(key) { Some(x) => combine(x, op, val, pos), None => soft("MISSING", *kp, format!("it has no {}", key)) }
        }
        (Val::List(l), Val::Int(n)) if !*field => {
            if *n < 0 || *n as usize >= l.len() { return soft("MISSING", *kp, "no entry there".into()); }
            combine(&mut Rc::make_mut(l)[*n as usize], op, val, pos)
        }
        (x, k) => hard("TYPE", *kp, format!("{} can't be changed at {}", x.kind(), k.kind())),
    }
}

fn step<'v>(v: &'v mut Val, k: &Val, field: bool, pos: Pos) -> R<&'v mut Val> {
    let kind = v.kind();
    let got = match (v, k) {
        // `?`: a full option's value; an empty one is false (language 13)
        (Val::Opt(x), Val::Unit) => return Ok(&mut **x),
        (Val::Bool(false), Val::Unit) => return soft("MISSING", pos, "the option is empty".into()),
        (Val::Rec(r), Val::Str(key)) => if matches!(r.get(key), Some(Val::Null) | None) { None } else { r.get_mut(key) },
        (Val::List(l), Val::Int(n)) if !field => if *n >= 0 && (*n as usize) < l.len() { Rc::make_mut(l).get_mut(*n as usize) } else { None },
        (_, k) => return hard("TYPE", pos, format!("{} can't be changed at {}", kind, k.kind())),
    };
    match got { Some(Val::Null) | None => soft("MISSING", pos, "no entry there".into()), Some(x) => Ok(x) }
}

/// What `set` does to the part `x`: the new value for `=`, or the old one combined with it, worked out in `x`; what it
/// replaced. `x` is unchanged when it fails.
fn combine(x: &mut Val, op: SetOp, val: Val, pos: Pos) -> R<Old> {
    match op {
        SetOp::Eq => Ok(Old::Was(std::mem::replace(x, val))),
        SetOp::Add => arith_in(Bin::Add, x, val, pos),
        SetOp::Sub => arith_in(Bin::Sub, x, val, pos),
        SetOp::Mul => arith_in(Bin::Mul, x, val, pos),
        SetOp::Div => arith_in(Bin::Div, x, val, pos),
    }
}

/// Puts back what a change at `keys` inside `v` replaced (see `change`). The changes made after it are already put back,
/// so the part is there as it was just after the change.
fn restore(v: &mut Val, keys: &[Val], old: Old) {
    let (last, head) = match keys.split_last() {
        None => { match old { Old::Was(x) => *v = x, Old::Len(n) => cut(v, n), Old::New => {} } return; }
        Some(x) => x,
    };
    let mut at = v;
    for k in head { at = match into(at, k) { Some(x) => x, None => return }; }
    match old {
        Old::New => if let (Val::Rec(r), Val::Str(k)) = (at, last) { r.remove(k); },
        Old::Was(x) => if let Some(slot) = into(at, last) { *slot = x; },
        Old::Len(n) => if let Some(slot) = into(at, last) { cut(slot, n); },
    }
}
/// The part of `v` at the key `k` (`Unit` for `?`), to change.
fn into<'v>(v: &'v mut Val, k: &Val) -> Option<&'v mut Val> {
    match (v, k) {
        (Val::Opt(x), Val::Unit) => Some(&mut **x),
        (Val::Rec(r), Val::Str(k)) => r.get_mut(k),
        (Val::List(l), Val::Int(n)) if *n >= 0 && (*n as usize) < l.len() => Some(&mut Rc::make_mut(l)[*n as usize]),
        _ => None,
    }
}
/// A list or a text cut back to `n` items or bytes.
fn cut(v: &mut Val, n: usize) {
    match v { Val::List(l) => Rc::make_mut(l).truncate(n), Val::Str(s) => s.truncate(n), _ => {} }
}

fn over<X>(pos: Pos) -> R<X> { hard("OVERFLOW", pos, "the result is past what an int or a float holds".into()) }

fn float(r: f64, pos: Pos) -> R<Val> { if r.is_finite() { Ok(Val::Float(r)) } else { over(pos) } }

fn gcd(mut a: i128, mut b: i128) -> i128 { while b != 0 { let t = a % b; a = b; b = t; } a.abs() }

/// `a / b` for ints: a rational in lowest terms, denominator above 0. Fails (DIV_ZERO) when b is 0.
fn rational(a: i64, b: i64, pos: Pos) -> R<Val> {
    if b == 0 { return soft("DIV_ZERO", pos, "dividing by zero".into()); }
    let (mut n, mut d) = (a as i128, b as i128);
    if d < 0 { n = -n; d = -d; }
    let g = gcd(n, d).max(1);
    let (n, d) = (n / g, d / g);
    if n < i64::MIN as i128 || n > i64::MAX as i128 { return over(pos); }
    Ok(Val::Rat(n as i64, d as i64))
}

/// `b`'s items put at the end of `a`: moved when `b` is no other value's, copied when it is shared. `a` is copied first
/// only when it is shared; otherwise it is added to where it lies.
fn join(a: &mut Rc<Vec<Val>>, b: Rc<Vec<Val>>) {
    if b.is_empty() { return; }
    let l = Rc::make_mut(a);
    match Rc::try_unwrap(b) { Ok(b) => l.extend(b), Err(b) => l.extend_from_slice(&b) }
}

/// `x op y`. Both are taken as owned values, so `+` adds to the left list or text where it lies instead of copying it
/// (Exp7 1.8.244); a list shared with another value is copied first, so the other never changes.
fn arith(op: Bin, x: Val, y: Val, pos: Pos) -> R<Val> {
    match (op, x, y) {
        (Bin::Add, Val::Str(mut a), Val::Str(b)) => { a.push_str(&b); Ok(Val::Str(a)) }
        (Bin::Add, Val::List(mut a), Val::List(b)) => { join(&mut a, b); Ok(Val::List(a)) }
        (Bin::Add, Val::Int(a), Val::Int(b)) => a.checked_add(b).map(Val::Int).map_or_else(|| over(pos), Ok),
        (Bin::Sub, Val::Int(a), Val::Int(b)) => a.checked_sub(b).map(Val::Int).map_or_else(|| over(pos), Ok),
        (Bin::Mul, Val::Int(a), Val::Int(b)) => a.checked_mul(b).map(Val::Int).map_or_else(|| over(pos), Ok),
        (Bin::Div, Val::Int(a), Val::Int(b)) => rational(a, b, pos),
        (Bin::Add, Val::Float(a), Val::Float(b)) => float(a + b, pos),
        (Bin::Sub, Val::Float(a), Val::Float(b)) => float(a - b, pos),
        (Bin::Mul, Val::Float(a), Val::Float(b)) => float(a * b, pos),
        (Bin::Mul, Val::Int(a), Val::Float(b)) | (Bin::Mul, Val::Float(b), Val::Int(a)) => float(a as f64 * b, pos),
        (Bin::Div, Val::Float(_), Val::Float(b)) if b == 0.0 => soft("DIV_ZERO", pos, "dividing by zero".into()),
        (Bin::Div, Val::Float(a), Val::Float(b)) => float(a / b, pos),
        (op, x, y) => {
            let o = match op { Bin::Add => "+", Bin::Sub => "-", Bin::Mul => "*", Bin::Div => "/" };
            hard("TYPE", pos, format!("{} can't take {} and {}", o, x.kind(), y.kind()))
        }
    }
}

/// `x op y` worked out in `x`, which keeps its old value when it fails; what it replaced, for the undo log. A list or a
/// text added to is added to where it lies, and only its old length is kept.
fn arith_in(op: Bin, x: &mut Val, y: Val, pos: Pos) -> R<Old> {
    match (op, &mut *x, y) {
        (Bin::Add, Val::List(a), Val::List(b)) => { let n = a.len(); join(a, b); Ok(Old::Len(n)) }
        (Bin::Add, Val::Str(a), Val::Str(b)) => { let n = a.len(); a.push_str(&b); Ok(Old::Len(n)) }
        (op, x, y) => { let v = arith(op, x.clone(), y, pos)?; Ok(Old::Was(std::mem::replace(x, v))) }
    }
}

/// Whether `e` holds no statement (no block, `if`, `for`, `option{}`, ...), so working it out can't change a var: only a
/// `set` changes one, and a function called has names of its own. Every kind of expression is named, so a new one has
/// to be placed here.
fn pure(e: &Expr) -> bool {
    let all = |l: &[Expr]| l.iter().all(pure);
    match e {
        Expr::Int(_) | Expr::Float(_) | Expr::Str(_) | Expr::Bool(_) | Expr::Name(..) => true,
        Expr::At(_, segs, _) => segs.iter().all(|s| match s { Seg::Ex(x) => pure(x), Seg::Lit(_) | Seg::Opt => true }),
        Expr::Field(a, _, _) | Expr::Query(a, _) | Expr::Neg(a, _) | Expr::Not(a, _) | Expr::Length(a, _) | Expr::TupleGet(a, _, _) => pure(a),
        Expr::Index(a, b, _) | Expr::Bin(_, a, b, _) | Expr::Cmp(_, a, b, _) | Expr::And(a, b) | Expr::Or(a, b, _) => pure(a) && pure(b),
        Expr::Call(_, args, named, _, _) => all(args) && named.iter().all(|(_, x)| pure(x)),
        Expr::List(l) | Expr::Tuple(l, _) => all(l),
        Expr::Interp(parts, _) => parts.iter().all(|p| match p { IPart::Ex(x) => pure(x), IPart::Lit(_) => true }),
        Expr::Map(kv, _) => kv.iter().all(|(k, x)| pure(k) && pure(x)),
        Expr::Construct(_, f, _) => f.iter().all(|(_, x, _)| pure(x)),
        Expr::Case(x, arms, _) => pure(x) && arms.iter().all(|(_, _, a)| pure(a)),
        Expr::If(..) | Expr::For(..) | Expr::First(..) | Expr::Block(_) | Expr::Opt(..) | Expr::Loop(..) | Expr::Spawn(..)
        | Expr::Conc(..) | Expr::Branch(..) | Expr::Await(..) => false,
    }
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
                (Val::Int(a), Val::Int(b)) => Some(a.cmp(b)),
                (Val::Float(a), Val::Float(b)) => a.partial_cmp(b),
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

/// A float as text: always with a `.` (`3.0`), as Verse writes one.
fn float_text(x: f64) -> String {
    let mut s = String::new();
    crate::json::num(x, &mut s);
    if !s.contains('.') && !s.contains('e') && !s.contains("inf") && !s.contains("NaN") { s.push_str(".0"); }
    s
}

/// Text for a value put into text: an int, a float or a string (not a logic value, list or struct).
fn to_text(v: &Val, what: &str, pos: Pos) -> R<String> {
    match v {
        Val::Str(s) => Ok(s.clone()),
        Val::Int(i) => Ok(i.to_string()),
        Val::Float(x) => Ok(float_text(*x)),
        x => hard("TYPE", pos, format!("{} takes an int, a float or a string, not {}", what, x.kind())),
    }
}

/// An int from Floor, Ceil, Round or Int: fails when the float isn't a number or is past 64 bits.
fn whole(r: f64, pos: Pos) -> R<Val> {
    // 2^63 is the first float past i64
    if !r.is_finite() || r >= 9_223_372_036_854_775_808.0 || r < -9_223_372_036_854_775_808.0 { return soft("NUMBER", pos, "too large to be an int".into()); }
    Ok(Val::Int(r as i64))
}

/// The calendar (language 15): a day is an int, the days since 1970-01-01 in the proleptic Gregorian calendar, with no
/// time of day and no time zone. Days run from 0000-01-01 to 9999-12-31, the days a "YYYY-MM-DD" text can name.
const FIRST_DAY: i64 = -719_528;
const LAST_DAY: i64 = 2_932_896;
fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (m + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}
fn civil_from_days(z: i64) -> (i128, i64, i64) {
    // in i128, so any int has its day: the year of an int far past 9999 still fits in an int
    let z = z as i128 + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + if m <= 2 { 1 } else { 0 };
    (y, m as i64, d as i64)
}
fn month_length(y: i128, m: i64) -> i64 {
    match m { 4 | 6 | 9 | 11 => 30, 2 => if (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 { 29 } else { 28 }, _ => 31 }
}
/// `Day[S]`: the day "YYYY-MM-DD" names, exactly ten characters, a real date; anything else fails (`DATE`).
fn day_of(s: &str, pos: Pos) -> R<Val> {
    let b = s.as_bytes();
    let dig = |i: usize| b[i].is_ascii_digit();
    if b.len() != 10 || b[4] != b'-' || b[7] != b'-' || ![0, 1, 2, 3, 5, 6, 8, 9].iter().all(|&i| dig(i)) {
        return soft("DATE", pos, format!("{:?} isn't a day written YYYY-MM-DD", s));
    }
    let n = |r: std::ops::Range<usize>| s[r].parse::<i64>().unwrap_or(0);
    let (y, m, d) = (n(0..4), n(5..7), n(8..10));
    if !(1..=12).contains(&m) || d < 1 || d > month_length(y as i128, m) { return soft("DATE", pos, format!("{} is not a day of the calendar", s)); }
    Ok(Val::Int(days_from_civil(y, m, d)))
}

fn builtin(name: &str, a: Vec<Val>, pos: Pos) -> R<Val> {
    let wrong = || hard("TYPE", pos, format!("{} can't take {}", name, a.iter().map(|x| x.kind()).collect::<Vec<_>>().join(" and ")));
    match (name, a.as_slice()) {
        ("Min", [Val::Int(x), Val::Int(y)]) => Ok(Val::Int(*x.min(y))),
        ("Max", [Val::Int(x), Val::Int(y)]) => Ok(Val::Int(*x.max(y))),
        ("Min", [Val::Float(x), Val::Float(y)]) => Ok(Val::Float(x.min(*y))),
        ("Max", [Val::Float(x), Val::Float(y)]) => Ok(Val::Float(x.max(*y))),
        ("Abs", [Val::Int(x)]) => x.checked_abs().map(Val::Int).map_or_else(|| over(pos), Ok),
        ("Abs", [Val::Float(x)]) => Ok(Val::Float(x.abs())),
        ("Clamp01", [Val::Float(x)]) => Ok(Val::Float(x.clamp(0.0, 1.0))),
        ("Floor", [Val::Float(x)]) => whole(x.floor(), pos),
        ("Ceil", [Val::Float(x)]) => whole(x.ceil(), pos),
        ("Floor", [Val::Rat(n, d)]) => Ok(Val::Int((*n as i128).div_euclid(*d as i128) as i64)),
        ("Ceil", [Val::Rat(n, d)]) => Ok(Val::Int((-(-(*n as i128)).div_euclid(*d as i128)) as i64)),
        ("Round", [Val::Float(x)]) => whole(x.round_ties_even(), pos),
        ("Int", [Val::Float(x)]) => whole(x.trunc(), pos),
        ("Keys", [Val::Rec(r)]) => Ok(crate::json::list(r.iter().map(|(k, _)| Val::Str(k.clone())).collect())),
        ("Sum", [Val::List(l)]) => {
            if l.iter().all(|x| matches!(x, Val::Int(_))) {
                let mut t: i64 = 0;
                for x in l.iter() { if let Val::Int(i) = x { t = match t.checked_add(*i) { Some(n) => n, None => return over(pos) }; } }
                Ok(Val::Int(t))
            } else if l.iter().all(|x| matches!(x, Val::Float(_))) {
                let mut t = 0.0;
                for x in l.iter() { if let Val::Float(f) = x { t += f; } }
                float(t, pos)
            } else { wrong() }
        }
        ("ToString", [x]) => Ok(Val::Str(to_text(x, "ToString", pos)?)),
        ("Day", [Val::Str(x)]) => day_of(x, pos),
        ("DayText", [Val::Int(n)]) => {
            if *n < FIRST_DAY || *n > LAST_DAY { return soft("DATE", pos, format!("day {} is past the days YYYY-MM-DD can name", n)); }
            let (y, m, d) = civil_from_days(*n);
            Ok(Val::Str(format!("{:04}-{:02}-{:02}", y, m, d)))
        }
        ("Weekday", [Val::Int(n)]) => Ok(Val::Int((n.rem_euclid(7) + 4) % 7)),
        ("MonthDay", [Val::Int(n)]) => Ok(Val::Int(civil_from_days(*n).2)),
        ("MonthLength", [Val::Int(n)]) => { let (y, m, _) = civil_from_days(*n); Ok(Val::Int(month_length(y, m))) }
        ("BitAnd", [Val::Int(x), Val::Int(y)]) => Ok(Val::Int(x & y)),
        ("BitOr", [Val::Int(x), Val::Int(y)]) => Ok(Val::Int(x | y)),
        ("BitXor", [Val::Int(x), Val::Int(y)]) => Ok(Val::Int(x ^ y)),
        ("BitNot", [Val::Int(x)]) => Ok(Val::Int(!x)),
        ("PopCount", [Val::Int(x)]) => Ok(Val::Int(x.count_ones() as i64)),
        // bits shifted past either end are gone; ShiftRight keeps the sign, ShiftRightLogical fills with zeros
        ("ShiftLeft" | "ShiftRight" | "ShiftRightLogical", [Val::Int(_), Val::Int(n)]) if !(0..=63).contains(n) =>
            soft("SHIFT", pos, format!("{} by {}: a shift is by 0 to 63", name, n)),
        ("ShiftLeft", [Val::Int(x), Val::Int(n)]) => Ok(Val::Int(x.wrapping_shl(*n as u32))),
        ("ShiftRight", [Val::Int(x), Val::Int(n)]) => Ok(Val::Int(x >> *n as u32)),
        ("ShiftRightLogical", [Val::Int(x), Val::Int(n)]) => Ok(Val::Int(((*x as u64) >> *n as u32) as i64)),
        _ => wrong(),
    }
}
