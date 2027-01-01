//! The planners as built-ins (Exp7 1.8.217): `RunPlan` (see `plan`) and `FindSchedule` (see `schedule`). A circuit
//! declares the structs it gives them, under any names; what they must hold is checked when the circuit loads:
//!
//! ```text
//! stock := struct{name:string, start:float, down:logic}
//! act := struct{name:string, by:string, scale:float, from:string, to:string, x:float, y:float, after:?string}
//! step := struct{act:?act, run:?string}
//! layer := struct{name:string, atomic:logic, repeat:int, steps:[]step}
//! RunPlan[Stocks:[]stock, Layers:[]layer, Root:string]    -> tuple([string]float, [string]int)
//!
//! need := struct{of:string, choices:[]int}
//! choice := struct{rank:int, miss:int, length:int, uses:[string]int, needs:[]need}
//! window := struct{from:int, to:int}
//! place := struct{choice:int, start:int}
//! job := struct{choices:[]choice, after:[]string, windows:[]window, only:?int, pin:?int, was:?place}
//! FindSchedule[Jobs:[string]job, Free:[string][]int, Seed:int, Changes:int]    -> [string]tuple(int, int)
//! ```
//!
//! Both only work an answer out: neither reads nor changes the Atlas. What can't be planned fails (`PLAN`, `SCHEDULE`),
//! alone, as any step does. Both count toward the call's one bound on steps.

use crate::eval::{hard, soft, MAX_STEPS, R};
use crate::json::{Rec, Val};
use crate::lex::Pos;
use crate::plan::{Act, Layer, Method, Plan, Step, Stock, Stop};
use crate::schedule::{schedule, Need, Opt, Task};
use crate::types::{fits, Ty, Types};

/// Bounds. A plan: its acts and its stocks. A schedule: its jobs, the choices of one, the slots, the changes tried.
const MAX_ACTS: usize = 2_048;
const MAX_STOCKS: usize = 1_024;
const MAX_JOBS: usize = 1_024;
const MAX_CHOICES: usize = 64;
const MAX_SLOTS: usize = 20_000;
const MAX_CHANGES: i64 = 100_000;
/// slots looked at that count as one step
const LOOKS: u64 = 2_000;
/// the largest rank, miss or amount, so no sum of them passes an int
const MAX_AMOUNT: i64 = 1_000_000_000_000;

pub fn is(name: &str) -> bool { name == "RunPlan" || name == "FindSchedule" }

fn list(t: Ty) -> Ty { Ty::List(Box::new(t)) }
fn map(t: Ty) -> Ty { Ty::Map(Box::new(t)) }

/// The struct `t` holds the fields wanted, each of its type; or what is missing.
fn has(t: &Ty, want: &[(&str, &dyn Fn(&Ty) -> Result<(), String>)], types: &Types, what: &str) -> Result<(), String> {
    let n = match t { Ty::Named(n) => n, x => return Err(format!("{} is a struct, not {}", what, x.show())) };
    let fields = match types.fields(n) { Some(f) => f, None => return Err(format!("{} is a struct, not {}", what, n)) };
    for (f, ok) in want {
        match fields.iter().find(|x| x.0 == *f) {
            Some((_, t)) => ok(t).map_err(|w| format!("{}.{}: {}", n, f, w))?,
            None => return Err(format!("{} has no {}, which {} needs", n, f, what)),
        }
    }
    Ok(())
}
fn plain(t: &Ty, want: Ty) -> Result<(), String> { if *t == want { Ok(()) } else { Err(format!("it is {}, not {}", t.show(), want.show())) } }
fn item<'t>(t: &'t Ty, what: &str) -> Result<&'t Ty, String> { match t { Ty::List(x) => Ok(x), x => Err(format!("{} is a list, not {}", what, x.show())) } }
fn full<'t>(t: &'t Ty, what: &str) -> Result<&'t Ty, String> { match t { Ty::Opt(x) => Ok(x), x => Err(format!("{} is an option, not {}", what, x.show())) } }

/// What a planner gives for arguments of these types, or what is wrong.
pub fn ty(name: &str, a: &[Ty], types: &Types) -> Result<Ty, String> {
    let is = |t: Ty| move |x: &Ty| plain(x, t.clone());
    let (int, float, logic, text) = (is(Ty::Int), is(Ty::Float), is(Ty::Logic), is(Ty::Str));
    let named = |e: String| format!("{}: {}", name, e);
    if name == "RunPlan" {
        let act = |t: &Ty| has(full(t, "an act")?, &[("name", &text), ("by", &text), ("scale", &float), ("from", &text), ("to", &text), ("x", &float), ("y", &float), ("after", &is(Ty::Opt(Box::new(Ty::Str))))], types, "an act");
        let steps = |t: &Ty| has(item(t, "steps")?, &[("act", &act), ("run", &is(Ty::Opt(Box::new(Ty::Str))))], types, "a step");
        item(&a[0], "Stocks").and_then(|t| has(t, &[("name", &text), ("start", &float), ("down", &logic)], types, "a stock")).map_err(named)?;
        item(&a[1], "Layers").and_then(|t| has(t, &[("name", &text), ("atomic", &logic), ("repeat", &int), ("steps", &steps)], types, "a layer")).map_err(named)?;
        if !fits(&a[2], &Ty::Str) { return Err(named(format!("Root is a string, not {}", a[2].show()))); }
        return Ok(Ty::Tuple(vec![map(Ty::Float), map(Ty::Int)]));
    }
    let ints = is(list(Ty::Int));
    let need = |t: &Ty| has(item(t, "needs")?, &[("of", &text), ("choices", &ints)], types, "a need");
    let choice = |t: &Ty| has(item(t, "choices")?, &[("rank", &int), ("miss", &int), ("length", &int), ("uses", &is(map(Ty::Int))), ("needs", &need)], types, "a choice");
    let window = |t: &Ty| has(item(t, "windows")?, &[("from", &int), ("to", &int)], types, "a window");
    let was = |t: &Ty| has(full(t, "was")?, &[("choice", &int), ("start", &int)], types, "a place");
    let maybe = is(Ty::Opt(Box::new(Ty::Int)));
    match &a[0] {
        Ty::Map(t) => has(t, &[("choices", &choice), ("after", &is(list(Ty::Str))), ("windows", &window), ("only", &maybe), ("pin", &maybe), ("was", &was)], types, "a job").map_err(named)?,
        x => return Err(named(format!("Jobs is a map, not {}", x.show()))),
    }
    if !fits(&a[1], &map(list(Ty::Int))) { return Err(named(format!("Free is a [string][]int, not {}", a[1].show()))); }
    for (t, n) in [(&a[2], "Seed"), (&a[3], "Changes")] { if !fits(t, &Ty::Int) { return Err(named(format!("{} is an int, not {}", n, t.show()))); } }
    Ok(map(Ty::Tuple(vec![Ty::Int, Ty::Int])))
}

// The arguments fit their types (the checker saw to it), so these read what is there; anything else reads as empty and
// fails its own check below.
fn text<'v>(v: &'v Val, f: &str) -> &'v str { match v.get(f) { Some(Val::Str(s)) => s, _ => "" } }
fn int(v: &Val, f: &str) -> i64 { match v.get(f) { Some(Val::Int(n)) => *n, _ => -1 } }
fn float(v: &Val, f: &str) -> f64 { match v.get(f) { Some(Val::Float(n)) => *n, _ => 0.0 } }
fn logic(v: &Val, f: &str) -> bool { matches!(v.get(f), Some(Val::Bool(true))) }
fn items<'v>(v: &'v Val, f: &str) -> &'v [Val] { match v.get(f) { Some(Val::List(l)) => l, _ => &[] } }
fn opt<'v>(v: &'v Val, f: &str) -> Option<&'v Val> { match v.get(f) { Some(Val::Opt(x)) => Some(x), _ => None } }

pub fn run(name: &str, a: Vec<Val>, steps: &mut u32, pos: Pos) -> R<Val> {
    match (name, a.as_slice()) {
        ("RunPlan", [Val::List(s), Val::List(l), Val::Str(root)]) => run_plan(s, l, root, steps, pos),
        ("FindSchedule", [Val::Rec(j), Val::Rec(f), Val::Int(seed), Val::Int(n)]) => find_schedule(j, f, *seed, *n, steps, pos),
        _ => hard("TYPE", pos, format!("{} can't take {}", name, a.iter().map(|x| x.kind()).collect::<Vec<_>>().join(" and "))),
    }
}

fn no_plan<X>(pos: Pos, w: String) -> R<X> { soft("PLAN", pos, w) }
fn no_schedule<X>(pos: Pos, w: String) -> R<X> { soft("SCHEDULE", pos, w) }

fn run_plan(s: &[Val], l: &[Val], root: &str, steps: &mut u32, pos: Pos) -> R<Val> {
    if s.len() > MAX_STOCKS { return hard("LIMIT", pos, format!("a plan of more than {} stocks", MAX_STOCKS)); }
    if l.iter().map(|x| items(x, "steps").len()).sum::<usize>() > MAX_ACTS || l.len() > MAX_ACTS { return hard("LIMIT", pos, format!("a plan of more than {} steps", MAX_ACTS)); }
    let mut stocks: Vec<Stock> = Vec::with_capacity(s.len());
    for x in s {
        let n = text(x, "name");
        if stocks.iter().any(|y| y.name == n) { return no_plan(pos, format!("the stock {:?} is given twice", n)); }
        stocks.push(Stock { name: n.into(), start: float(x, "start"), down: logic(x, "down") });
    }
    let mut names: Vec<&str> = Vec::with_capacity(l.len());
    let mut layers: Vec<Layer> = Vec::with_capacity(l.len());
    for x in l {
        let n = text(x, "name");
        if names.contains(&n) { return no_plan(pos, format!("the layer {:?} is given twice", n)); }
        let repeat = int(x, "repeat");
        if !(1..=MAX_AMOUNT).contains(&repeat) { return no_plan(pos, format!("{} repeats {} times", n, repeat)); }
        let mut acts: Vec<&str> = Vec::new();
        let mut out = Vec::new();
        for y in items(x, "steps") {
            match (opt(y, "act"), opt(y, "run")) {
                (Some(a), None) => {
                    let an = text(a, "name");
                    let at = |f: &str| match stocks.iter().position(|z| z.name == text(a, f)) { Some(i) => Ok(i), None => no_plan(pos, format!("{} in {}: there is no stock {:?}", an, n, text(a, f))) };
                    let method = match text(a, "by") { "direct" => Method::Direct, "indirect" => Method::Indirect, "neutral" => Method::Neutral, m => return no_plan(pos, format!("{} in {}: there is no method {:?}", an, n, m)) };
                    // the last act of that name written before it
                    let after = match opt(a, "after") {
                        Some(Val::Str(w)) => match acts.iter().rposition(|z| z == w) { Some(i) => Some(i), None => return no_plan(pos, format!("{} in {} is after {:?}, which isn't before it", an, n, w)) },
                        _ => None,
                    };
                    // each side is checked on its own, so one stock on both sides could be taken past what it holds
                    if text(a, "from") == text(a, "to") { return no_plan(pos, format!("{} in {} is from and to one stock, {:?}", an, n, text(a, "from"))); }
                    out.push(Step::Act(Act { name: an.into(), method, scale: float(a, "scale"), from: at("from")?, to: at("to")?, x: float(a, "x"), y: float(a, "y"), after }));
                    acts.push(an);
                }
                (None, Some(Val::Str(r))) => match names.iter().position(|z| z == r) { Some(i) => out.push(Step::Run(i)), None => return no_plan(pos, format!("{} runs {:?}, which isn't a layer before it", n, r)) },
                _ => return no_plan(pos, format!("a step in {} is one of an act and a layer to run", n)),
            }
        }
        names.push(n);
        layers.push(Layer { atomic: logic(x, "atomic"), repeat, steps: out });
    }
    let at = match names.iter().position(|n| *n == root) { Some(i) => i, None => return no_plan(pos, format!("there is no layer {:?}", root)) };
    let (held, counts) = match Plan::new(&stocks, &layers).run(at, steps, MAX_STEPS) {
        Ok(x) => x,
        Err(Stop::Stuck) => return no_plan(pos, format!("{} can't be done from these stocks", root)),
        Err(Stop::Steps) => return hard("LIMIT", pos, format!("more than {} steps", MAX_STEPS)),
    };
    let (mut after, mut ran) = (Rec::new(), Rec::new());
    for (s, v) in stocks.iter().zip(held) {
        if !v.is_finite() { return hard("OVERFLOW", pos, format!("{} is past what a float holds", s.name)); }
        after.insert(s.name.clone(), Val::Float(v));
    }
    // acts of one name count together
    for (a, n) in layers.iter().flat_map(|l| &l.steps).filter_map(|s| match s { Step::Act(a) => Some(a), Step::Run(_) => None }).zip(counts) {
        if n == 0 { continue; }
        let sum = n.saturating_add(match ran.get(&a.name) { Some(Val::Int(m)) => *m, _ => 0 });
        if sum > crate::eval::MAX_OUT { return hard("NUMBER", pos, format!("{} ran more than 2^53 times", a.name)); }
        ran.insert(a.name.clone(), Val::Int(sum));
    }
    Ok(Val::Tuple(vec![Val::Rec(after), Val::Rec(ran)]))
}

fn find_schedule(j: &Rec, f: &Rec, seed: i64, changes: i64, steps: &mut u32, pos: Pos) -> R<Val> {
    let limit = |w: String| hard("LIMIT", pos, w);
    if j.len() > MAX_JOBS { return limit(format!("a schedule of more than {} jobs", MAX_JOBS)); }
    if !(0..=MAX_CHANGES).contains(&changes) { return limit(format!("a schedule tries from 0 to {} changes, not {}", MAX_CHANGES, changes)); }
    let ids: Vec<&String> = j.iter().map(|(k, _)| k).collect();
    let index: std::collections::HashMap<&str, usize> = ids.iter().enumerate().map(|(i, k)| (k.as_str(), i)).collect();
    let mut kinds: Vec<&String> = Vec::new();
    let mut free = Vec::new();
    for (k, v) in f.iter() {
        let l = match v { Val::List(l) => l, _ => return no_schedule(pos, format!("{} has no slots", k)) };
        if l.len() > MAX_SLOTS { return limit(format!("more than {} slots of {}", MAX_SLOTS, k)); }
        kinds.push(k);
        free.push(l.iter().map(|x| match x { Val::Int(n) => (*n).clamp(-MAX_AMOUNT, MAX_AMOUNT), _ => 0 }).collect::<Vec<i64>>());
    }
    let mut tasks = Vec::with_capacity(ids.len());
    for (id, v) in j.iter() {
        let job = |n: &str| match index.get(n) { Some(i) => Ok(*i), None => no_schedule(pos, format!("{} waits for {:?}, which isn't a job", id, n)) };
        let choices = items(v, "choices");
        if choices.is_empty() { return no_schedule(pos, format!("{} has no choices", id)); }
        if choices.len() > MAX_CHOICES { return limit(format!("{} has more than {} choices", id, MAX_CHOICES)); }
        let mut opts = Vec::with_capacity(choices.len());
        for c in choices {
            let (rank, miss, length) = (int(c, "rank"), int(c, "miss"), int(c, "length"));
            if !(1..=MAX_SLOTS as i64).contains(&length) { return no_schedule(pos, format!("a choice of {} takes {} slots", id, length)); }
            if rank.abs() > MAX_AMOUNT || miss.abs() > MAX_AMOUNT { return no_schedule(pos, format!("a choice of {} has a rank or miss past {}", id, MAX_AMOUNT)); }
            let mut uses = Vec::new();
            if let Some(Val::Rec(r)) = c.get("uses") {
                for (k, q) in r.iter() {
                    let at = match kinds.iter().position(|x| *x == k) { Some(i) => i, None => return no_schedule(pos, format!("{} uses {:?}, which has no slots", id, k)) };
                    match q { Val::Int(q) if (0..=MAX_AMOUNT).contains(q) => uses.push((at, *q)), _ => return no_schedule(pos, format!("{} uses an amount of {} that isn't from 0", id, k)) }
                }
            }
            // a choice that uses nothing still has to end by the last slot of its window
            let mut needs = Vec::new();
            for n in items(c, "needs") {
                let of = job(text(n, "of"))?;
                let count = match j.get(ids[of]) { Some(o) => items(o, "choices").len(), None => 0 };
                let mut ok = vec![false; count];
                for x in items(n, "choices") { match x { Val::Int(i) if *i >= 0 && (*i as usize) < count => ok[*i as usize] = true, _ => return no_schedule(pos, format!("{} needs a choice {} doesn't have", id, ids[of])) } }
                needs.push(Need { of, ok });
            }
            opts.push(Opt { rank, miss, length: length as usize, uses, needs });
        }
        let mut after = Vec::new();
        for x in items(v, "after") { if let Val::Str(n) = x { after.push(job(n)?); } }
        let mut windows = Vec::new();
        for w in items(v, "windows") {
            let (a, b) = (int(w, "from"), int(w, "to"));
            if a < 0 || b > MAX_SLOTS as i64 { return no_schedule(pos, format!("a window of {} is from {} to {}, outside 0 to {}", id, a, b, MAX_SLOTS)); }
            windows.push((a as usize, b.max(a) as usize));
        }
        let pick = |v: i64| if v >= 0 && (v as usize) < choices.len() { Ok(v as usize) } else { no_schedule(pos, format!("{} has no choice {}", id, v)) };
        let slot = |v: i64| if (0..=MAX_SLOTS as i64).contains(&v) { Ok(v as usize) } else { no_schedule(pos, format!("{} can't start at {}", id, v)) };
        let only = match opt(v, "only") { Some(Val::Int(n)) => Some(pick(*n)?), _ => None };
        let pin = match opt(v, "pin") { Some(Val::Int(n)) => Some(slot(*n)?), _ => None };
        let was = match opt(v, "was") { Some(w) => Some((pick(int(w, "choice"))?, slot(int(w, "start"))?)), None => None };
        tasks.push(Task { opts, after, windows, only, pin, was });
    }
    // what the call has left of its steps bounds the search: it may take three quarters of it
    let left = MAX_STEPS.saturating_sub(*steps) as u64;
    let (plan, looks) = schedule(&tasks, free, seed as u32, changes as u32, left * LOOKS / 4 * 3);
    *steps = steps.saturating_add((looks / LOOKS) as u32 + 1);
    let out: Vec<&str> = plan.iter().zip(&ids).filter(|(p, _)| p.is_none()).map(|(_, k)| k.as_str()).collect();
    if !out.is_empty() { return no_schedule(pos, format!("no place was found for {}{}", out[..out.len().min(5)].join(", "), if out.len() > 5 { format!(" and {} more", out.len() - 5) } else { String::new() })); }
    let mut r = Rec::new();
    for (k, p) in ids.iter().zip(plan) { if let Some(p) = p { r.insert((*k).clone(), Val::Tuple(vec![Val::Int(p.opt as i64), Val::Int(p.start as i64)])); } }
    Ok(Val::Rec(r))
}
