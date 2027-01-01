//! Concurrency (phase V6): the tasks of one request and the scheduler that runs them.
//!
//! A request runs on a clock of its own that starts at 0 seconds; nothing waits for real time. `Sleep(S)` moves the
//! task's turn to S seconds later on that clock. The scheduler runs one task at a time, each until it suspends, so a
//! run is the same every time:
//! - the tasks ready to run take turns in order; a task started (`spawn`, `branch`, an arm of `sync`, `race` or
//!   `rush`) runs first, as soon as the task that started it suspends or ends, in the order they were started;
//! - when no task is ready, the clock moves to the earliest wake-up, and every task waking then gets its turn in the
//!   order it went to sleep; `Sleep(0.0)` lets every ready task go first.
//!
//! A task that faults (see `eval`) fails alone: it is listed in the answer's `failed_tasks` and the rest carry on.
//! What it changed in the Atlas is rolled back, as a failure rolls back everywhere else (its names were its own). A
//! change another task made that can't be made without the rolled-back one is left out too, and listed in
//! `failed_tasks` as `UNDONE` where it was made; a change that only read a rolled-back value stays as it was made.
//! Whoever needs its value faults in turn: `sync` when an arm faults, `race` and `rush` when every arm faults, `Await`
//! on a task that faulted. When the handler's own body faults, the handler fails and nothing is kept, as before.
//!
//! Cancelling: the arms that lose a `race`, and what a call started with `branch` (or left running with `rush`) when
//! the call ends, are cancelled. A cancelled task stops where it waits, as if `return` were on its way up (`CANCEL`,
//! see `is_jump`), so its `defer`s run; one that never started doesn't run at all.
//!
//! Host jobs (1.8.185, follow-up step 2): `HostFloats(Job)` and `HostInts(Job)` await work the page does outside the
//! language (Exp7Exec's worker pool or WebGPU), named by the text `Job`. They suspend like `Sleep(0.0)` and then read
//! the page's answer from the request's `host` object (`{Job: {"values": [...]}}` or `{Job: {"failed": "why"}}`).
//! Nothing waits for the page inside a run: a job with no answer yet fails its task (`PENDING`, alone as any fault)
//! and is named in the answer's `needs`; the page does the jobs and sends the same request again with their answers,
//! and the run, on the same clock, goes the same way up to where it now has them. A job the page answers `failed` is
//! a fault (`HOST`) of the task awaiting it.
//!
//! Bounds: at most `MAX_TASKS` tasks a run, the clock at most `MAX_SECONDS`, and every step counts toward the one
//! bound on steps. Reaching any of them fails the whole handler. A run ends when every task has ended.

use std::cell::RefCell;
use std::collections::VecDeque;
use std::future::Future;
use std::pin::Pin;
use std::task::{Context, Poll, Waker};

use crate::check::{suspending_step, suspends, suspends_in, suspends_in_s};
use crate::eval::{hard, hit, is_jump, out_check, pos_of, Ev, Fail, Frame, RuleOut, Start, R};
use crate::json::Val;
use crate::lex::Pos;
use crate::parse::{Conc, Decl, Expr, Root, Seg, Stmt};

pub const MAX_TASKS: u32 = 1024;
pub const MAX_SECONDS: f64 = 86_400.0;
/// at most this many distinct jobs named in one answer's needs
pub const MAX_NEEDS: usize = 256;

thread_local! {
    /// the request's `host` object (job answers), set by `lib::handle` for the request being answered
    static HOST: RefCell<Option<Val>> = const { RefCell::new(None) };
    /// the jobs a run asked for that `host` has no answer for, in the order first asked
    static NEEDS: RefCell<Vec<String>> = const { RefCell::new(Vec::new()) };
}
/// The host-job built-ins.
pub fn is_host(n: &str) -> bool { n == "HostFloats" || n == "HostInts" }
/// Sets the job answers for the request about to run, and empties needs.
pub fn host_begin(h: Option<Val>) { HOST.with(|x| *x.borrow_mut() = h); NEEDS.with(|x| x.borrow_mut().clear()); }
/// The jobs the request asked for with no answer, and the answers dropped.
pub fn host_end() -> Vec<String> { HOST.with(|x| *x.borrow_mut() = None); NEEDS.with(|x| std::mem::take(&mut *x.borrow_mut())) }

/// What a task waits for.
enum Wait {
    /// the clock to reach this time
    Until(f64),
    /// any of these tasks to end
    Any(Vec<u32>),
    /// these tasks, being cancelled, to end
    Cancel(Vec<u32>),
}

struct Task {
    frame: Frame,
    /// what it waits for, and when it began to wait (for the order of waking)
    wait: Option<(Wait, u64)>,
    started: bool,
    cancel: bool,
    done: Option<R<Val>>,
    /// when it ended, in the order tasks end
    ended: u64,
}

struct Sched {
    now: f64,
    tasks: Vec<Task>,
    ready: VecDeque<u32>,
    cur: u32,
    seq: u64,
    failed: Vec<Fail>,
    /// a bound reached or the handler's own body failed: the run stops
    stop: Option<Fail>,
}

fn cancelled(pos: Pos) -> Fail { Fail { code: "CANCEL", pos, detail: "cancelled".into(), hard: true } }
fn at(f: &Fail) -> String { format!("{} at {}:{}", f.code, f.pos.line, f.pos.col) }

impl Sched {
    fn is_done(&self, id: u32) -> bool { self.tasks[id as usize].done.is_some() }
    fn met(&self, w: &Wait) -> bool {
        match w {
            Wait::Until(t) => *t <= self.now,
            Wait::Any(l) => l.iter().any(|&i| self.is_done(i)),
            Wait::Cancel(l) => l.iter().all(|&i| self.is_done(i)),
        }
    }
    /// Wakes every task whose wait on other tasks is met, in the order they began to wait; those cleaning up after a
    /// cancel go first.
    fn wake(&mut self) {
        let mut met: Vec<(u64, u32, bool)> = Vec::new();
        for (i, t) in self.tasks.iter().enumerate() {
            if let Some((w, s)) = &t.wait {
                if !matches!(w, Wait::Until(_)) && self.met(w) { met.push((*s, i as u32, matches!(w, Wait::Cancel(_)))); }
            }
        }
        met.sort_by_key(|m| m.0);
        let mut front = Vec::new();
        for (_, i, c) in met {
            self.tasks[i as usize].wait = None;
            if c { front.push(i); } else { self.ready.push_back(i); }
        }
        for i in front.into_iter().rev() { self.ready.push_front(i); }
    }
    fn end(&mut self, id: u32, r: R<Val>) {
        if let Err(f) = &r {
            if f.code == "LIMIT" || (id == 0 && !is_jump(f)) { if self.stop.is_none() { self.stop = Some(f.clone()); } }
            else if !is_jump(f) { self.failed.push(f.clone()); }
        }
        self.seq += 1;
        let t = &mut self.tasks[id as usize];
        t.done = Some(r);
        t.ended = self.seq;
        t.wait = None;
        self.wake();
    }
    /// Cancels task `id`: one that never started ends at once; one that waits gets its turn first.
    fn cancel(&mut self, id: u32, pos: Pos) {
        let t = &mut self.tasks[id as usize];
        if t.done.is_some() || t.cancel { return; }
        t.cancel = true;
        if !t.started { self.end(id, Err(cancelled(pos))); return; }
        if t.wait.take().is_some() { self.ready.push_front(id); }
    }
}

/// What the tasks of one run share: the evaluator (holding the frame of the task running now) and the scheduler.
pub(crate) struct Cx<'a> {
    ev: RefCell<Ev<'a>>,
    s: RefCell<Sched>,
    /// tasks the scheduler knows and has yet to make a start of: number and what it runs
    fresh: RefCell<Vec<(u32, Start<'a>)>>,
    /// the `<suspends>` functions
    susp: Vec<&'a str>,
}

type F<'b> = Pin<Box<dyn Future<Output = R<Val>> + 'b>>;

/// Suspends the running task until its wait is met.
struct WaitF<'b, 'a> { cx: &'b Cx<'a>, w: Option<Wait>, cleaning: bool }

impl<'b, 'a> Future for WaitF<'b, 'a> {
    type Output = R<()>;
    fn poll(mut self: Pin<&mut Self>, _: &mut Context<'_>) -> Poll<R<()>> {
        let cx = self.cx;
        let mut s = cx.s.borrow_mut();
        let cur = s.cur;
        match self.w.take() {
            Some(w) => {
                if let Wait::Cancel(l) = &w {
                    for &i in l.iter().rev() { s.cancel(i, Pos::default()); }
                }
                if !matches!(w, Wait::Until(_)) && s.met(&w) { return Poll::Ready(Ok(())); }
                s.seq += 1;
                let seq = s.seq;
                s.tasks[cur as usize].wait = Some((w, seq));
                Poll::Pending
            }
            None => {
                if s.tasks[cur as usize].cancel && !self.cleaning { Poll::Ready(Err(cancelled(Pos::default()))) } else { Poll::Ready(Ok(())) }
            }
        }
    }
}

impl<'a> Cx<'a> {
    fn is(&self) -> impl Fn(&str) -> bool + use<'_, 'a> { move |n: &str| self.susp.contains(&n) }
    fn holds(&self, e: &Expr) -> bool { suspends_in(e, &self.is()) }
    fn holds_s(&self, s: &Stmt) -> bool { suspends_in_s(s, &self.is()) }
    fn wait<'b>(&'b self, w: Wait) -> WaitF<'b, 'a> { let cleaning = matches!(w, Wait::Cancel(_)); WaitF { cx: self, w: Some(w), cleaning } }
    /// Cancels these tasks and waits until they have ended.
    async fn cancel(&self, l: Vec<u32>) {
        let live: Vec<u32> = l.into_iter().filter(|&i| !self.done(i)).collect();
        if live.is_empty() { return; }
        // a cancel wait never fails: it is how a task cleans up
        let _ = self.wait(Wait::Cancel(live)).await;
    }
    /// Hands the tasks started since the last time to the scheduler.
    fn adopt(&self) {
        let starts: Vec<_> = self.ev.borrow_mut().starts.drain(..).collect();
        if starts.is_empty() { return; }
        let mut s = self.s.borrow_mut();
        let mut fresh = self.fresh.borrow_mut();
        for (id, st, frame) in starts {
            debug_assert_eq!(id as usize, s.tasks.len());
            s.tasks.push(Task { frame, wait: None, started: false, cancel: false, done: None, ended: 0 });
            fresh.push((id, st));
        }
    }
    fn done(&self, id: u32) -> bool { self.adopt(); self.s.borrow().is_done(id) }
    fn result(&self, id: u32) -> R<Val> { self.s.borrow().tasks[id as usize].done.clone().expect("the task ended") }
}

// ---------- the evaluator, for steps that suspend ----------
// Each mirrors its counterpart in `eval` and hands a step that doesn't suspend to it whole. The checker keeps every
// suspending step where these reach it (see `check::spots`).

fn a_expr<'b, 'a: 'b>(cx: &'b Cx<'a>, e: &'a Expr) -> F<'b> {
    Box::pin(async move {
        if !cx.holds(e) { return cx.ev.borrow_mut().expr(e); }
        cx.ev.borrow_mut().tick(pos_of(e))?;
        match e {
            Expr::Call(n, args, named, _, pos) if suspending_step(e, &cx.is()) => {
                let (vals, nv) = {
                    let mut ev = cx.ev.borrow_mut();
                    let mut vals = Vec::with_capacity(args.len());
                    for a in args { vals.push(ev.expr(a)?); }
                    let mut nv = Vec::with_capacity(named.len());
                    for (k, a) in named { nv.push((k.clone(), ev.expr(a)?)); }
                    (vals, nv)
                };
                if n == "Sleep" { sleep(cx, &vals, *pos).await } else if is_host(n) { host(cx, n, &vals, *pos).await } else { a_call(cx, n.clone(), vals, nv, *pos).await }
            }
            Expr::Await(t, pos) => {
                let v = cx.ev.borrow_mut().expr(t)?;
                match v { Val::Task(id) => await_task(cx, id, *pos).await, x => hard("TYPE", *pos, format!("Await takes a task, not {}", x.kind())) }
            }
            Expr::Conc(k, arms, pos) => a_conc(cx, *k, arms, *pos).await,
            Expr::Branch(b, pos) => {
                let mut ev = cx.ev.borrow_mut();
                let f = ev.snapshot();
                let id = ev.new_task(Start::Body(b), f, *pos)?;
                match ev.owned.last_mut() { Some(l) => l.push(id), None => return hard("TASK", *pos, "a branch outside a task".into()) }
                Ok(Val::Unit)
            }
            Expr::Block(b) => a_block(cx, b).await,
            Expr::If(arms, els, _) => {
                for (conds, body) in arms {
                    let (n, r) = { let mut ev = cx.ev.borrow_mut(); let n = ev.locals.len(); (n, ev.context(|s| s.stmts(conds))) };
                    match r {
                        Ok(_) => { let r = a_block(cx, body).await; cx.ev.borrow_mut().locals.truncate(n); return r; }
                        Err(f) if f.hard => return Err(f),
                        Err(_) => {}
                    }
                }
                match els { Some(b) => a_block(cx, b).await, None => Ok(Val::Unit) }
            }
            Expr::For(gen, filters, body, pos) => {
                let items = cx.ev.borrow_mut().items(gen, "for", *pos)?;
                let mut out = Vec::new();
                for item in items {
                    let (n, r) = {
                        let mut ev = cx.ev.borrow_mut();
                        ev.tick(*pos)?;
                        let n = ev.locals.len();
                        ev.locals.extend(item);
                        (n, ev.context(|s| s.stmts(filters)))
                    };
                    match r {
                        Ok(_) => {
                            let r = a_block(cx, body).await;
                            cx.ev.borrow_mut().locals.truncate(n);
                            let v = r?;
                            if v != Val::Unit { out.push(v); }
                        }
                        Err(f) => { cx.ev.borrow_mut().locals.truncate(n); if f.hard { return Err(f); } }
                    }
                }
                Ok(crate::json::list(out))
            }
            Expr::Loop(body, pos) => loop {
                cx.ev.borrow_mut().tick(*pos)?;
                match a_block(cx, body).await {
                    Ok(_) => {}
                    Err(f) if f.code == "BREAK" => return Ok(Val::Unit),
                    Err(f) => return Err(f),
                }
            },
            Expr::Case(x, arms, pos) => {
                let v = cx.ev.borrow_mut().expr(x)?;
                for (p, _, y) in arms {
                    if hit(p, &v) { return a_expr(cx, y).await; }
                }
                crate::eval::soft("NO_MATCH", *pos, "no pattern matched".into())
            }
            x => hard("SUSPENDS", pos_of(x), "a step suspends where it can't".into()),
        }
    })
}

fn a_block<'b, 'a: 'b>(cx: &'b Cx<'a>, l: &'a [Stmt]) -> F<'b> {
    Box::pin(async move {
        let n = cx.ev.borrow().locals.len();
        let r = a_stmts(cx, l).await;
        cx.ev.borrow_mut().locals.truncate(n);
        r
    })
}

async fn a_stmts<'b, 'a: 'b>(cx: &'b Cx<'a>, l: &'a [Stmt]) -> R<Val> {
    let mut last = Val::Unit;
    let mut defers: Vec<&[Stmt]> = Vec::new();
    let mut r = Ok(());
    for s in l {
        if let Stmt::Defer(b, _) = s { defers.push(b); last = Val::Unit; continue; }
        match a_stmt(cx, s).await { Ok(v) => last = v, Err(f) => { r = Err(f); break; } }
    }
    if defers.is_empty() { return r.map(|_| last); }
    match r {
        Err(f) if !is_jump(&f) => Err(f),
        r => {
            // a defer never suspends; a return on its way up keeps its value while they run
            let mut ev = cx.ev.borrow_mut();
            let ret = ev.ret.take();
            for d in defers.iter().rev() { ev.block(d)?; }
            ev.ret = ret;
            r.map(|_| last)
        }
    }
}

async fn a_stmt<'b, 'a: 'b>(cx: &'b Cx<'a>, s: &'a Stmt) -> R<Val> {
    if !cx.holds_s(s) { return cx.ev.borrow_mut().stmt(s); }
    match s {
        Stmt::Bind(n, _, e, _, pos) => {
            let v = a_expr(cx, e).await?;
            if matches!(v, Val::Unit) { return hard("TYPE", *pos, format!("{} is given nothing", n)); }
            cx.ev.borrow_mut().locals.push((n.clone(), v));
            Ok(Val::Unit)
        }
        Stmt::Ex(e) => a_expr(cx, e).await,
        Stmt::Set(Root::Local(n), segs, op, v, pos) if segs.iter().all(|z| matches!(z, Seg::Lit(_) | Seg::Opt)) => {
            let keys = cx.ev.borrow_mut().keys(segs, *pos)?;
            let val = a_expr(cx, v).await?;
            cx.ev.borrow_mut().set_local(n, &keys, *op, val, *pos)?;
            Ok(Val::Unit)
        }
        Stmt::Return(Some(e), pos) => {
            let v = a_expr(cx, e).await?;
            cx.ev.borrow_mut().ret = Some(v);
            hard("RETURN", *pos, "return".into())
        }
        _ => hard("SUSPENDS", Pos::default(), "a statement suspends where it can't".into()),
    }
}

/// A call of a `<suspends>` function: what it starts with `branch` (and what its `rush`es leave running) ends with it.
fn a_call<'b, 'a: 'b>(cx: &'b Cx<'a>, name: String, args: Vec<Val>, named: Vec<(String, Val)>, pos: Pos) -> F<'b> {
    Box::pin(async move {
        let (body, n, base) = cx.ev.borrow_mut().enter(&name, args, named, pos)?;
        cx.ev.borrow_mut().owned.push(Vec::new());
        let r = a_body(cx, body).await;
        let kids = cx.ev.borrow_mut().owned.pop().unwrap_or_default();
        cx.cancel(kids).await;
        cx.ev.borrow_mut().leave(n, base);
        r
    })
}

async fn a_body<'b, 'a: 'b>(cx: &'b Cx<'a>, body: &'a Expr) -> R<Val> {
    match a_expr(cx, body).await {
        Err(f) if f.code == "RETURN" => Ok(cx.ev.borrow_mut().ret.take().unwrap_or(Val::Unit)),
        Err(f) if f.code == "BREAK" => hard("TYPE", f.pos, "a break outside a loop".into()),
        r => r,
    }
}

async fn sleep<'b, 'a: 'b>(cx: &'b Cx<'a>, args: &[Val], pos: Pos) -> R<Val> {
    let secs = match args { [Val::Float(x)] => *x, [x] => return hard("TYPE", pos, format!("Sleep takes a float, not {}", x.kind())), _ => return hard("ARITY", pos, "Sleep takes 1 argument".into()) };
    if !(secs >= 0.0) { return hard("TIME", pos, "Sleep takes seconds from 0".into()); }
    let until = cx.s.borrow().now + secs;
    if until > MAX_SECONDS { return hard("LIMIT", pos, format!("the clock past {} seconds", MAX_SECONDS)); }
    cx.wait(Wait::Until(until)).await?;
    Ok(Val::Unit)
}

/// `HostFloats(Job)` / `HostInts(Job)`: a turn on the clock (as `Sleep(0.0)`), then the page's answer for Job, or a
/// fault: `PENDING` (no answer yet: Job goes into needs), `HOST` (the page says it failed, or answered something else).
async fn host<'b, 'a: 'b>(cx: &'b Cx<'a>, name: &str, args: &[Val], pos: Pos) -> R<Val> {
    let job = match args { [Val::Str(s)] => s.clone(), [x] => return hard("TYPE", pos, format!("{} takes a text, not {}", name, x.kind())), _ => return hard("ARITY", pos, format!("{} takes 1 argument", name)) };
    let now = cx.s.borrow().now;
    cx.wait(Wait::Until(now)).await?;
    let got = HOST.with(|h| h.borrow().as_ref().and_then(|t| t.get(&job).cloned()));
    let v = match got {
        None => {
            let full = NEEDS.with(|n| { let mut n = n.borrow_mut(); if n.iter().any(|x| *x == job) { false } else if n.len() >= MAX_NEEDS { true } else { n.push(job.clone()); false } });
            if full { return hard("LIMIT", pos, format!("more than {} host jobs in one run", MAX_NEEDS)); }
            return hard("PENDING", pos, format!("host job {} has no answer yet", job));
        }
        Some(v) => v,
    };
    if let Some(Val::Str(why)) = v.get("failed") { return hard("HOST", pos, format!("host job {} failed: {}", job, why)); }
    let l = match v.get("values") { Some(Val::List(l)) => l, _ => return hard("HOST", pos, format!("host job {} answered neither values nor failed", job)) };
    let mut out = Vec::with_capacity(l.len());
    for (i, x) in l.iter().enumerate() {
        match (name, x) {
            ("HostFloats", Val::Float(f)) => out.push(Val::Float(*f)),
            ("HostInts", Val::Float(f)) if f.fract() == 0.0 && f.abs() <= 9_007_199_254_740_992.0 => out.push(Val::Int(*f as i64)),
            ("HostInts", Val::Int(k)) => out.push(Val::Int(*k)),
            _ => return hard("HOST", pos, format!("host job {} answered {} at {}, not {}", job, x.kind(), i, if name == "HostInts" { "an int" } else { "a float" })),
        }
    }
    Ok(crate::json::list(out))
}

async fn await_task<'b, 'a: 'b>(cx: &'b Cx<'a>, id: u32, pos: Pos) -> R<Val> {
    cx.adopt();
    if (id as usize) >= cx.s.borrow().tasks.len() {
        return hard("TASK", pos, "there is no such task".into());
    }
    cx.wait(Wait::Any(vec![id])).await?;
    match cx.result(id) {
        Ok(v) => Ok(v),
        Err(f) => hard("TASK", pos, format!("the task failed: {}", at(&f))),
    }
}

/// `sync`, `race` or `rush`: each arm is a task of its own, seeing the names as they are now.
async fn a_conc<'b, 'a: 'b>(cx: &'b Cx<'a>, k: Conc, arms: &'a [Stmt], pos: Pos) -> R<Val> {
    let mut ids = Vec::with_capacity(arms.len());
    {
        let mut ev = cx.ev.borrow_mut();
        for a in arms {
            let e = match a { Stmt::Ex(e) => e, _ => return hard("ARMS", pos, format!("an arm of {} is a statement", k.name())) };
            let f = ev.snapshot();
            ids.push(ev.new_task(Start::Arm(e), f, pos)?);
        }
    }
    let what = k.name();
    loop {
        cx.adopt();
        let live: Vec<u32> = { let s = cx.s.borrow(); ids.iter().copied().filter(|&i| !s.is_done(i)).collect() };
        // what has ended, in the order it ended
        let mut ended: Vec<(u64, usize)> = { let s = cx.s.borrow(); ids.iter().enumerate().filter(|(_, &i)| s.is_done(i)).map(|(n, &i)| (s.tasks[i as usize].ended, n)).collect() };
        ended.sort();
        match k {
            Conc::Sync => {
                if let Some(&(_, n)) = ended.iter().find(|(_, n)| cx.result(ids[*n]).is_err()) {
                    let f = cx.result(ids[n]).expect_err("the arm failed");
                    cx.cancel(live).await;
                    return hard("TASK", pos, format!("an arm of sync failed: {}", at(&f)));
                }
                if live.is_empty() {
                    let vals: Vec<Val> = ids.iter().map(|&i| cx.result(i).expect("the arm worked")).collect();
                    return Ok(if vals.iter().any(|v| matches!(v, Val::Unit)) { Val::Unit } else { Val::Tuple(vals) });
                }
            }
            Conc::Race | Conc::Rush => {
                if let Some(&(_, n)) = ended.iter().find(|(_, n)| cx.result(ids[*n]).is_ok()) {
                    let v = cx.result(ids[n]).expect("the arm worked");
                    if k == Conc::Race { cx.cancel(live).await; }
                    else {
                        let mut ev = cx.ev.borrow_mut();
                        match ev.owned.last_mut() { Some(l) => l.extend(live), None => return hard("TASK", pos, "rush outside a task".into()) }
                    }
                    return Ok(v);
                }
                if live.is_empty() {
                    let f = cx.result(ids[ended[0].1]).expect_err("the arm failed");
                    return hard("TASK", pos, format!("every arm of {} failed, the first: {}", what, at(&f)));
                }
            }
        }
        if let Err(f) = cx.wait(Wait::Any(live.clone())).await {
            cx.cancel(live).await;
            return Err(f);
        }
    }
}

/// Every task: what it starts with `branch` (or leaves running with `rush`) outside any call ends with it.
fn root<'b, 'a: 'b>(cx: &'b Cx<'a>, inner: F<'b>) -> F<'b> {
    Box::pin(async move {
        cx.ev.borrow_mut().owned.push(Vec::new());
        let r = inner.await;
        let kids = cx.ev.borrow_mut().owned.pop().unwrap_or_default();
        cx.cancel(kids).await;
        r
    })
}

fn begin<'b, 'a: 'b>(cx: &'b Cx<'a>, s: Start<'a>) -> F<'b> {
    match s {
        Start::Arm(e) => root(cx, a_expr(cx, e)),
        Start::Body(b) => root(cx, a_block(cx, b)),
        Start::Call(n, a, k, p) => root(cx, a_call(cx, n, a, k, p)),
    }
}

/// Runs the task `main` (already holding the frame it starts in) and every task it starts, until all have ended or
/// the run stops. Gives the main task's value or the failure that stopped the run, the tasks that failed alone, and
/// the evaluator.
fn run<'a>(cx: Cx<'a>, main: &'a Expr) -> (R<Val>, Vec<Fail>, Ev<'a>) {
    let r = {
        let cx = &cx;
        let mut futs: Vec<Option<F<'_>>> = vec![Some(root(cx, Box::pin(a_body(cx, main))))];
        let mut cxw = Context::from_waker(Waker::noop());
        loop {
            // tasks started since the last turn go first, in the order they were started
            cx.adopt();
            let fresh: Vec<_> = cx.fresh.borrow_mut().drain(..).collect();
            if !fresh.is_empty() {
                let mut new = Vec::with_capacity(fresh.len());
                for (id, st) in fresh {
                    debug_assert_eq!(id as usize, futs.len());
                    futs.push(Some(begin(cx, st)));
                    new.push(id);
                }
                let mut s = cx.s.borrow_mut();
                for id in new.into_iter().rev() { s.ready.push_front(id); }
            }
            if let Some(f) = cx.s.borrow_mut().stop.take() { break Err(f); }
            let next = cx.s.borrow_mut().ready.pop_front();
            let id = match next {
                Some(id) => id,
                None => {
                    let mut s = cx.s.borrow_mut();
                    if s.tasks.iter().all(|t| t.done.is_some()) { break s.tasks[0].done.clone().expect("the main task ended"); }
                    // the earliest wake-up; every task waking then, in the order it went to sleep
                    let mut sleepers: Vec<(f64, u64, u32)> = s.tasks.iter().enumerate()
                        .filter_map(|(i, t)| match &t.wait { Some((Wait::Until(x), q)) => Some((*x, *q, i as u32)), _ => None }).collect();
                    if sleepers.is_empty() { break hard("TASK", Pos::default(), "the tasks wait on each other".into()); }
                    sleepers.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
                    let t = sleepers[0].0;
                    s.now = t;
                    for (x, _, i) in sleepers { if x <= t { s.tasks[i as usize].wait = None; s.ready.push_back(i); } }
                    continue;
                }
            };
            {
                let mut s = cx.s.borrow_mut();
                let t = &mut s.tasks[id as usize];
                if t.done.is_some() || t.wait.is_some() { continue; }
                t.started = true;
                s.cur = id;
            }
            let mut fut = match futs[id as usize].take() { Some(f) => f, None => continue };
            let mut frame = std::mem::take(&mut cx.s.borrow_mut().tasks[id as usize].frame);
            cx.ev.borrow_mut().swap_frame(&mut frame);
            cx.ev.borrow_mut().task = id;
            let p = fut.as_mut().poll(&mut cxw);
            cx.ev.borrow_mut().swap_frame(&mut frame);
            cx.s.borrow_mut().tasks[id as usize].frame = frame;
            match p {
                Poll::Ready(r) => {
                    // a task that fails alone is rolled back, and so is any change that needed what it changed
                    let alone = matches!(&r, Err(f) if id != 0 && !is_jump(f) && f.code != "LIMIT");
                    let left = if alone { cx.ev.borrow_mut().roll_back(id) } else { Vec::new() };
                    let mut s = cx.s.borrow_mut();
                    s.end(id, r);
                    s.failed.extend(left);
                }
                Poll::Pending => futs[id as usize] = Some(fut),
            }
        }
    };
    let Cx { ev, s, .. } = cx;
    (r, s.into_inner().failed, ev.into_inner())
}

fn cx<'a>(decls: &'a [Decl], atlas: &'a Val) -> Cx<'a> {
    let susp = decls.iter().filter_map(|d| match d { Decl::Func { name, effects, .. } if suspends(effects) => Some(name.as_str()), _ => None }).collect();
    let main = Task { frame: Frame::default(), wait: None, started: false, cancel: false, done: None, ended: 0 };
    Cx { ev: RefCell::new(Ev::new(decls, atlas)), fresh: RefCell::new(Vec::new()), s: RefCell::new(Sched { now: 0.0, tasks: vec![main], ready: VecDeque::from([0]), cur: 0, seq: 0, failed: Vec::new(), stop: None }), susp }
}

/// Binds the arguments of the function `name` into the main task's frame; its body, and where it is declared.
fn prepare<'a>(c: &Cx<'a>, name: &str, args: &Val, code: &'static str, at: Pos) -> R<(&'a Expr, Pos)> {
    let mut ev = c.ev.borrow_mut();
    let (params, body, pos) = match ev.func(name) { Some(x) => x, None => return hard(code, at, format!("there is no function {}", name)) };
    ev.bind_args(&params, args, if code == "UNKNOWN_SCORE" { pos } else { at })?;
    let mut s = c.s.borrow_mut();
    ev.swap_frame(&mut s.tasks[0].frame);
    Ok((body, pos))
}

/// One subscription's handler: its ops, or its failure (nothing kept). The tasks it starts run with it.
pub fn handler(decls: &[Decl], atlas: &Val, name: &str, args: &Val, at: Pos) -> RuleOut {
    let c = cx(decls, atlas);
    let body = match prepare(&c, name, args, "UNKNOWN_FUNCTION", at) { Ok((b, _)) => b, Err(f) => return RuleOut::Failed(f) };
    match run(c, body) {
        (Ok(_), failed, ev) => RuleOut::Done(ev.tx.ops, failed),
        (Err(f), _, _) => RuleOut::Failed(f),
    }
}

/// One function run as a score: its value or its failure, and the tasks that failed alone.
pub fn score(decls: &[Decl], atlas: &Val, name: &str, args: &Val) -> (R<Val>, Vec<Fail>) {
    let c = cx(decls, atlas);
    let (body, pos) = match prepare(&c, name, args, "UNKNOWN_SCORE", Pos::default()) { Ok(x) => x, Err(f) => return (Err(f), Vec::new()) };
    let (r, failed, _) = run(c, body);
    let r = r.and_then(|v| match v {
        Val::Unit => hard("TYPE", pos, format!("{} gives no value", name)),
        v => {
            // an option field in the value is saved as JSON carries it (phase O1)
            let res = decls.iter().find_map(|d| match d { Decl::Func { name: n, result, .. } if n == name => Some(result.clone()), _ => None });
            let v = match res { Some(t) => crate::eval::types_of(decls).saved_or(v, &t), None => v };
            out_check(&v, pos)?; Ok(v)
        }
    });
    (r, failed)
}
