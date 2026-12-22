//! `Plan` (Exp7 1.8.217): exp6's planner, FastBest, as a built-in. JFactor Exp6's plan compiler and FastBest left the
//! platform with 1.8.112; this is the same planner in Rust, checked against `JFactor_exp6.js` itself (tests/layer-planners.mjs
//! in exp7-jrender), so a circuit can ask what a plan does to its stocks.
//!
//! A plan is stocks (money, energy, a gate) and layers of steps. A step takes `x` from one stock and `y` from another (a
//! negative amount gives), scored by exp6's direct, indirect or neutral method, and may wait for another step of its
//! layer. A layer may run an earlier layer, may repeat, and may be atomic: all of it or none. Of the steps that can run,
//! the best scored runs next, the first written when they tie.
//!
//! What makes it fast is exp6's own idea: a layer whose order is certain is summed up once (what it changes, the least it
//! needs to start, how often each step ran), and its repeats are worked out from the sum instead of run.
//!
//! Two things are kept strict where exp6 is not. exp6 remembers whether a layer could run by a 32-bit hash of the stocks,
//! and two different sets of stocks can share one; here it is remembered by the stocks themselves. And an act from and to
//! one stock is refused (see `planning`): exp6 checks its two sides each on its own, and can take the stock below nothing.

use std::collections::HashMap;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Method { Direct, Indirect, Neutral }

pub struct Stock { pub name: String, pub start: f64, pub down: bool }
pub struct Act { pub name: String, pub method: Method, pub scale: f64, pub from: usize, pub to: usize, pub x: f64, pub y: f64, pub after: Option<usize> }
pub enum Step { Act(Act), Run(usize) }
pub struct Layer { pub atomic: bool, pub repeat: i64, pub steps: Vec<Step> }

/// Why a plan gave nothing: it can't be done from these stocks, or it passed the steps left to the call.
#[derive(Debug, PartialEq)]
pub enum Stop { Stuck, Steps }

/// A run of steps summed up: what it changes, the least each stock must hold first, and how often each step ran.
#[derive(Clone)]
struct Sum { delta: Vec<f64>, need: Vec<f64>, counts: Vec<i64> }

impl Sum {
    fn new(stocks: usize, acts: usize) -> Self { Sum { delta: vec![0.0; stocks], need: vec![0.0; stocks], counts: vec![0; acts] } }
    fn then(&self, b: &Sum) -> Sum {
        let mut out = Sum::new(self.delta.len(), self.counts.len());
        for i in 0..self.delta.len() {
            out.delta[i] = self.delta[i] + b.delta[i];
            let nb = b.need[i] - self.delta[i];
            out.need[i] = if self.need[i] > nb { self.need[i] } else { nb };
            if out.need[i] < 0.0 { out.need[i] = 0.0; }
        }
        for i in 0..self.counts.len() { out.counts[i] = self.counts[i].saturating_add(b.counts[i]); }
        out
    }
    fn times(&self, k: i64) -> Sum {
        if k == 1 { return self.clone(); }
        let mut out = Sum::new(self.delta.len(), self.counts.len());
        for i in 0..self.delta.len() {
            out.delta[i] = self.delta[i] * k as f64;
            out.need[i] = if self.delta[i] >= 0.0 { self.need[i] } else { self.need[i] - (k - 1) as f64 * self.delta[i] };
            if out.need[i] < 0.0 { out.need[i] = 0.0; }
        }
        for i in 0..self.counts.len() { out.counts[i] = self.counts[i].saturating_mul(k); }
        out
    }
}

enum Cand { Act(usize), Chain(Vec<usize>), Run(usize) }

/// A layer made ready: its acts, whether its order is certain, what can be picked, and its sums.
struct Ready<'a> {
    acts: Vec<&'a Act>,
    /// each step: an act by its place in `acts`, or a layer run
    steps: Vec<Result<usize, usize>>,
    /// the first of this layer's acts in the plan's whole list
    base: usize,
    atomic: bool,
    repeat: i64,
    linear: bool,
    cands: Vec<Cand>,
    touch: Vec<bool>,
    need: Vec<f64>,
    exact: bool,
    /// one pass, and all its repeats
    one: Option<Sum>,
    all: Option<Sum>,
    /// what surely comes first before acts that compete, and how many steps it is
    prefix: Option<(Sum, usize)>,
    /// acts before the one layer run, acts after it, and that layer: the ones after wait for the rest
    spine: Option<(Vec<bool>, Vec<bool>, usize)>,
}

fn score(m: Method, x: f64, y: f64, xm: f64, ym: f64, scale: f64) -> f64 {
    let p = if xm == 0.0 { 0.0 } else { (ym / xm).abs() };
    let xv = (x.abs() * p) * 0.5;
    let yv = y.abs() * 0.5;
    let xn = if ym == 0.0 { 0.0 } else { xv / ym.abs() };
    let yn = if ym == 0.0 { 0.0 } else { yv / ym.abs() };
    let xc = (x > 0.0 && xm > 0.0) || (x < 0.0 && xm < 0.0);
    let yc = (y > 0.0 && ym > 0.0) || (y < 0.0 && ym < 0.0);
    let s = match m {
        Method::Direct => if xc == yc { xn + yn + if xc { 0.0 } else { 1.0 } } else { -(xn + yn) },
        Method::Neutral => xn + yn + if !xc && !yc { 1.0 } else { 0.0 },
        Method::Indirect => if xc != yc { xn + yn } else { -(xn + yn) + if !xc && !yc { 1.0 } else { 0.0 } },
    };
    if scale > 0.0 { let t = s.abs() / scale; t / (1.0 + t) } else { s }
}

/// A stock can take a change: it doesn't pass through zero, or it moves the way the stock may go past what it holds.
fn side(delta: f64, stock: f64, down: bool) -> bool {
    let min = f64::from_bits(1);
    if (stock >= min && stock - delta <= -min) || (stock <= -min && stock - delta >= min) { return false; }
    if delta.abs() > stock.abs() { return (!down && delta < 0.0) || (down && delta > 0.0); }
    true
}

fn holds(need: &[f64], stocks: &[f64]) -> bool { need.iter().zip(stocks).all(|(n, s)| !(*n > 0.0 && s + 1e-12 < *n)) }

/// Walks `x` and `y` of an act over `sim`, noting in `need` what the stocks must hold first.
fn walk(a: &Act, sim: &mut [f64], need: &mut [f64]) {
    for (i, v) in [(a.from, a.x), (a.to, a.y)] {
        if v > 0.0 && sim[i] < v { need[i] = need[i].max(v - sim[i]); sim[i] = v; }
    }
    sim[a.from] -= a.x;
    sim[a.to] -= a.y;
}

/// Each act waits for the one before it, and the first for nothing.
fn chained(acts: &[&Act], l: &[usize]) -> bool {
    l.iter().enumerate().all(|(i, a)| acts[*a].after == if i == 0 { None } else { Some(l[i - 1]) })
}

pub struct Plan<'a> { stocks: &'a [Stock], ready: Vec<Ready<'a>>, acts: usize }

impl<'a> Plan<'a> {
    /// Makes a plan ready. Every layer a step runs comes before its own layer.
    pub fn new(stocks: &'a [Stock], layers: &'a [Layer]) -> Self {
        let total = layers.iter().map(|l| l.steps.iter().filter(|s| matches!(s, Step::Act(_))).count()).sum();
        let mut p = Plan { stocks, ready: Vec::with_capacity(layers.len()), acts: total };
        let mut base = 0;
        for l in layers {
            let r = p.make(l, base);
            base += r.acts.len();
            p.ready.push(r);
        }
        p
    }

    fn make(&self, l: &'a Layer, base: usize) -> Ready<'a> {
        let n = self.stocks.len();
        let mut acts: Vec<&Act> = Vec::new();
        let mut steps = Vec::with_capacity(l.steps.len());
        for s in &l.steps {
            match s { Step::Act(a) => { steps.push(Ok(acts.len())); acts.push(a); } Step::Run(i) => steps.push(Err(*i)) }
        }
        let waiting = |p: usize| acts.iter().filter(|a| a.after == Some(p)).count();
        let fork = (0..acts.len()).any(|p| waiting(p) > 1);
        let runs: Vec<usize> = steps.iter().filter_map(|s| s.err()).collect();
        let first_run = steps.iter().position(|s| s.is_err()).unwrap_or(steps.len());
        let before: Vec<usize> = steps[..first_run].iter().filter_map(|s| s.ok()).collect();
        let after: Vec<usize> = steps[first_run..].iter().filter_map(|s| s.ok()).collect();
        let all: Vec<usize> = (0..acts.len()).collect();
        let spine = runs.len() <= 1 && chained(&acts, &before) && chained(&acts, &after);
        let mut linear = !fork && spine;
        // the layer run could give what the acts before it need, so which comes first isn't certain
        if linear && runs.len() == 1 && !before.is_empty() {
            let (mut sim, mut need) = (vec![0.0; n], vec![0.0; n]);
            for a in &before { walk(acts[*a], &mut sim, &mut need); }
            if need.iter().zip(&self.ready[runs[0]].touch).any(|(x, t)| *x > 0.0 && *t) { linear = false; }
        }
        if runs.is_empty() && !acts.is_empty() && chained(&acts, &all) { linear = true; }

        // what can be picked: a run of acts that each wait only for the last is picked whole, unless a layer run may go
        // between them
        let solo = !linear && !runs.is_empty();
        let mut fused = vec![false; acts.len()];
        let mut cands = Vec::new();
        let mut i = 0;
        while i < steps.len() {
            let a = match steps[i] { Err(r) => { cands.push(Cand::Run(r)); i += 1; continue; } Ok(a) => a };
            if solo { cands.push(Cand::Act(a)); i += 1; continue; }
            if fused[a] { i += 1; continue; }
            let mut chain = vec![a];
            fused[a] = true;
            let mut look = i + 1;
            while look < steps.len() {
                let b = match steps[look] { Ok(b) => b, Err(_) => break };
                let last = chain[chain.len() - 1];
                if acts[b].after != Some(last) || fused[b] || waiting(last) != 1 { break; }
                chain.push(b);
                fused[b] = true;
                look += 1;
            }
            cands.push(if chain.len() == 1 { Cand::Act(a) } else { Cand::Chain(chain) });
            i = look;
        }

        let mut touch = vec![false; n];
        for a in &acts { touch[a.from] = true; touch[a.to] = true; }
        for r in &runs { for k in 0..n { touch[k] |= self.ready[*r].touch[k]; } }

        // the least the stocks must hold for the layer to run once: exact when its order is certain
        let mut need = vec![0.0; n];
        if linear {
            let mut sim = vec![0.0; n];
            for s in &steps {
                match s {
                    Ok(a) => walk(acts[*a], &mut sim, &mut need),
                    Err(r) => {
                        let c = &self.ready[*r];
                        for k in 0..n {
                            if c.need[k] <= 0.0 { continue; }
                            // each repeat takes its need again: after the first, the stock is back at nothing
                            if sim[k] < c.need[k] { need[k] = f64::max(need[k], c.need[k] - sim[k]); sim[k] = c.need[k]; }
                            sim[k] -= c.need[k];
                            let mut left = c.repeat - 1;
                            // the repeats what is left still covers, at once
                            let whole = (sim[k] / c.need[k]).floor().min(left as f64);
                            sim[k] -= whole * c.need[k];
                            left -= whole as i64;
                            if left > 0 && sim[k] > 0.0 { need[k] = f64::max(need[k], c.need[k] - sim[k]); sim[k] = 0.0; left -= 1; }
                            if left > 0 { need[k] = f64::max(need[k], c.need[k]); }
                        }
                    }
                }
            }
        } else {
            for a in &acts { if a.x > 0.0 { need[a.from] += a.x; } if a.y > 0.0 { need[a.to] += a.y; } }
            for r in &runs { let c = &self.ready[*r]; for k in 0..n { if c.need[k] > 0.0 { need[k] += c.need[k] * c.repeat as f64; } } }
        }

        let sum_of = |s: &Result<usize, usize>| -> Option<Sum> {
            match s {
                Err(r) => self.ready[*r].all.clone(),
                Ok(i) => {
                    let a = acts[*i];
                    let mut v = Sum::new(n, self.acts);
                    v.delta[a.from] -= a.x;
                    v.delta[a.to] -= a.y;
                    if a.x > 0.0 { v.need[a.from] = a.x; }
                    if a.y > 0.0 { v.need[a.to] = v.need[a.to].max(a.y); }
                    v.counts[base + i] = 1;
                    Some(v)
                }
            }
        };
        let add = |v: Option<Sum>, s: Sum| Some(match v { Some(v) => v.then(&s), None => s });
        let mut one: Option<Sum> = None;
        if linear {
            for s in &steps { match sum_of(s) { Some(v) => one = add(one, v), None => { one = None; break; } } }
        }
        let mut prefix = None;
        // (acts alone are picked by score from the start, as exp6 picks them)
        if one.is_none() && fork && !cands.iter().all(|c| matches!(c, Cand::Act(_))) {
            let mut v: Option<Sum> = None;
            for (k, s) in steps.iter().enumerate() {
                let rival = match s { Ok(a) => acts[*a].after.map(|p| waiting(p) > 1).unwrap_or(false), Err(_) => false };
                let next = if rival { None } else { sum_of(s) };
                match next { Some(x) => v = add(v, x), None => { if let Some(v) = v.take() { prefix = Some((v, k)); } break; } }
            }
        }
        let spine = if !linear && runs.len() == 1 && !after.is_empty() && spine {
            let (mut p, mut s) = (vec![false; acts.len()], vec![false; acts.len()]);
            for a in &before { p[*a] = true; }
            for a in &after { s[*a] = true; }
            Some((p, s, runs[0]))
        } else { None };
        Ready { all: one.as_ref().map(|v| v.times(l.repeat)), one, acts, steps, base, atomic: l.atomic, repeat: l.repeat, linear, cands, touch, need, exact: linear, prefix, spine }
    }

    /// Runs layer `root` with its repeats: what each stock holds after, and how often each act ran, in the order written.
    pub fn run(&self, root: usize, steps: &mut u32, max: u32) -> Result<(Vec<f64>, Vec<i64>), Stop> {
        let mut m = Machine { p: self, memo: HashMap::new(), steps, max };
        let mut stocks: Vec<f64> = self.stocks.iter().map(|s| s.start).collect();
        let mut counts = vec![0; self.acts];
        m.repeated(root, &mut stocks, &mut counts)?;
        Ok((stocks, counts))
    }
}

struct Machine<'p, 'a, 's> { p: &'p Plan<'a>, memo: HashMap<(usize, Vec<u64>), bool>, steps: &'s mut u32, max: u32 }

impl<'p, 'a, 's> Machine<'p, 'a, 's> {
    fn tick(&mut self, n: usize) -> Result<(), Stop> { *self.steps = self.steps.saturating_add(n as u32); if *self.steps > self.max { Err(Stop::Steps) } else { Ok(()) } }
    fn sum(&mut self, v: &Sum, stocks: &mut [f64], counts: &mut [i64]) -> Result<(), Stop> {
        self.tick(1 + (stocks.len() + counts.len()) / 64)?;
        if !holds(&v.need, stocks) { return Err(Stop::Stuck); }
        for (s, d) in stocks.iter_mut().zip(&v.delta) { *s += d; }
        for (c, d) in counts.iter_mut().zip(&v.counts) { *c = c.saturating_add(*d); }
        Ok(())
    }
    fn repeated(&mut self, l: usize, stocks: &mut [f64], counts: &mut [i64]) -> Result<(), Stop> {
        let p = self.p;
        if let Some(v) = &p.ready[l].all { return self.sum(v, stocks, counts); }
        for _ in 0..p.ready[l].repeat { self.once(l, stocks, counts)?; }
        Ok(())
    }
    fn once(&mut self, l: usize, stocks: &mut [f64], counts: &mut [i64]) -> Result<(), Stop> {
        let p = self.p;
        let r = &p.ready[l];
        match &r.one { Some(v) => self.sum(v, stocks, counts), None => if r.linear { self.line(l, stocks, counts) } else { self.best(l, stocks, counts) } }
    }
    fn can(&self, a: &Act, stocks: &[f64]) -> bool { side(a.x, stocks[a.from], self.p.stocks[a.from].down) && side(a.y, stocks[a.to], self.p.stocks[a.to].down) }
    fn act(&mut self, r: &Ready, a: usize, stocks: &mut [f64], counts: &mut [i64]) -> Result<(), Stop> {
        self.tick(1)?;
        let x = r.acts[a];
        if !self.can(x, stocks) { return Err(Stop::Stuck); }
        stocks[x.from] -= x.x;
        stocks[x.to] -= x.y;
        counts[r.base + a] += 1;
        Ok(())
    }
    /// A layer whose order is certain but which runs one that isn't.
    fn line(&mut self, l: usize, stocks: &mut [f64], counts: &mut [i64]) -> Result<(), Stop> {
        let p = self.p;
        let r = &p.ready[l];
        for s in &r.steps { match s { Ok(a) => self.act(r, *a, stocks, counts)?, Err(c) => self.repeated(*c, stocks, counts)? } }
        Ok(())
    }
    /// Whether layer `l` can run once from these stocks.
    fn runs(&mut self, l: usize, stocks: &[f64]) -> Result<bool, Stop> {
        let p = self.p;
        let r = &p.ready[l];
        let key = (l, stocks.iter().zip(&r.touch).filter(|(_, t)| **t).map(|(s, _)| s.to_bits()).collect::<Vec<_>>());
        if let Some(b) = self.memo.get(&key) { return Ok(*b); }
        let ok = if r.exact && holds(&r.need, stocks) { true } else {
            let (mut s, mut c) = (stocks.to_vec(), vec![0; p.acts]);
            match self.once(l, &mut s, &mut c) { Ok(()) => true, Err(Stop::Stuck) => false, Err(e) => return Err(e) }
        };
        self.memo.insert(key, ok);
        Ok(ok)
    }
    /// A layer whose steps compete: of those that can run now, the best scored runs, until none is left or none can.
    fn best(&mut self, l: usize, stocks: &mut [f64], counts: &mut [i64]) -> Result<(), Stop> {
        let p = self.p;
        let r = &p.ready[l];
        let mut done = vec![false; r.cands.len()];
        let mut ran = vec![false; r.acts.len()];
        let mut left = r.cands.len();
        if let Some((v, k)) = &r.prefix {
            self.sum(v, stocks, counts)?;
            for s in &r.steps[..*k] {
                match s {
                    Ok(a) => ran[*a] = true,
                    Err(c) => if let Some(i) = (0..done.len()).find(|i| !done[*i] && matches!(r.cands[*i], Cand::Run(x) if x == *c)) { done[i] = true; left -= 1; },
                }
            }
            for (i, c) in r.cands.iter().enumerate() {
                let whole = match c { Cand::Act(a) => ran[*a], Cand::Chain(l) => l.iter().all(|a| ran[*a]), Cand::Run(_) => false };
                if !done[i] && whole { done[i] = true; left -= 1; }
            }
        }
        while left > 0 {
            self.tick(1 + r.cands.len() / 16)?;
            let mut top: Option<(usize, f64)> = None;
            for (i, c) in r.cands.iter().enumerate() {
                if done[i] { continue; }
                let head = match c { Cand::Act(a) => Some(*a), Cand::Chain(l) => Some(l[0]), Cand::Run(_) => None };
                if let Some(a) = head {
                    if matches!(r.acts[a].after, Some(b) if !ran[b]) { continue; }
                    // an act after the layer run waits for it and for every act before it
                    if let Some((pre, suf, run)) = &r.spine {
                        let ready = r.cands.iter().zip(&done).any(|(c, d)| *d && matches!(c, Cand::Run(x) if x == run)) && pre.iter().zip(&ran).all(|(p, d)| !*p || *d);
                        if suf[a] && !ready { continue; }
                    }
                }
                let ok = match c {
                    Cand::Act(a) => self.can(r.acts[*a], stocks),
                    Cand::Chain(l) => {
                        let mut s = stocks.to_vec();
                        l.iter().all(|a| { let x = r.acts[*a]; let ok = self.can(x, &s); if ok { s[x.from] -= x.x; s[x.to] -= x.y; } ok })
                    }
                    Cand::Run(c) => self.runs(*c, stocks)?,
                };
                if !ok { continue; }
                let s = match head { Some(a) => { let x = r.acts[a]; score(x.method, x.x, x.y, stocks[x.from], stocks[x.to], x.scale) } None => 0.5 };
                if top.map(|t| s > t.1).unwrap_or(s > -f64::MAX) { top = Some((i, s)); }
            }
            let i = match top { Some((i, _)) => i, None => return if r.atomic { Err(Stop::Stuck) } else { Ok(()) } };
            done[i] = true;
            left -= 1;
            match &r.cands[i] {
                Cand::Act(a) => { self.act(r, *a, stocks, counts)?; ran[*a] = true; }
                Cand::Chain(l) => for a in l { self.act(r, *a, stocks, counts)?; ran[*a] = true; },
                Cand::Run(c) => self.repeated(*c, stocks, counts)?,
            }
        }
        Ok(())
    }
}
