//! `Schedule` (Exp7 1.8.217): finds when each task happens. It starts by placing the tasks in the order they depend on each
//! other, then makes changes: it takes out a few tasks, puts them back another way, and keeps the change only when the
//! schedule is no worse. The same tasks, seed and number of changes always give the same schedule: nothing here reads a
//! clock.
//!
//! Time is whole slots from 0. A schedule keeps every rule: each task whole inside one of its windows, after the tasks it
//! waits for, never more of a resource than its slot has, and an option only when the tasks it needs took an option it
//! allows. What it makes small, in this order: tasks with no place, the sum of the options' ranks, the sum of their
//! misses, how many tasks moved from where they were, and how far.

pub struct Need { pub of: usize, pub ok: Vec<bool> }
/// `uses` holds a resource and how much of it each slot takes.
pub struct Opt { pub rank: i64, pub miss: i64, pub length: usize, pub uses: Vec<(usize, i64)>, pub needs: Vec<Need> }
pub struct Task { pub opts: Vec<Opt>, pub after: Vec<usize>, pub windows: Vec<(usize, usize)>, pub only: Option<usize>, pub pin: Option<usize>, pub was: Option<(usize, usize)> }

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Place { pub opt: usize, pub start: usize }

/// The random numbers (mulberry32), from the seed alone.
struct Rand(u32);
impl Rand {
    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B_79F5);
        let a = self.0;
        let mut t = (a ^ (a >> 15)).wrapping_mul(1 | a);
        t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
        (t ^ (t >> 14)) as f64 / 4_294_967_296.0
    }
    fn below(&mut self, n: usize) -> usize { (self.next() * n as f64) as usize }
}

struct Board<'a> { tasks: &'a [Task], free: Vec<Vec<i64>>, plan: Vec<Option<Place>>, kids: Vec<Vec<usize>>, looks: u64 }

type Cost = [i64; 5];

impl<'a> Board<'a> {
    fn stop(&self, t: usize, p: Place) -> usize { p.start + self.tasks[t].opts[p.opt].length }
    fn allows(needs: &[Need], of: usize, opt: usize) -> bool { needs.iter().all(|n| n.of != of || n.ok[opt]) }
    /// The first run of `d` slots in `a..b` with room for option `o` of `t`, from the front or from the back.
    fn room(&mut self, t: usize, o: usize, a: usize, b: usize, back: bool) -> Option<usize> {
        let opt = &self.tasks[t].opts[o];
        let mut run = 0;
        for j in 0..b.saturating_sub(a) {
            let i = if back { b - 1 - j } else { a + j };
            self.looks += 1;
            run = if opt.uses.iter().all(|(r, q)| self.free[*r].get(i).is_some_and(|f| f >= q)) { run + 1 } else { 0 };
            if run == opt.length { return Some(if back { i } else { i + 1 - opt.length }); }
        }
        None
    }
    /// Where option `o` of `t` fits among the tasks placed now: where it was if it can, else the first place, or the last.
    fn spot(&mut self, t: usize, o: usize, late: bool) -> Option<usize> {
        let task = &self.tasks[t];
        let opt = &task.opts[o];
        let (mut lo, mut hi) = (0, usize::MAX);
        for a in &task.after { if let Some(p) = self.plan[*a] { lo = lo.max(self.stop(*a, p)); } }
        for n in &opt.needs { if let Some(p) = self.plan[n.of] { if !n.ok[p.opt] { return None; } lo = lo.max(self.stop(n.of, p)); } }
        for k in &self.kids[t] {
            let p = match self.plan[*k] { Some(p) => p, None => continue };
            let needs = &self.tasks[*k].opts[p.opt].needs;
            if !Self::allows(needs, t, o) { return None; }
            if self.tasks[*k].after.contains(&t) || needs.iter().any(|n| n.of == t) { hi = hi.min(p.start); }
        }
        if let Some(p) = task.pin { lo = lo.max(p); hi = hi.min(p + opt.length); }
        if lo + opt.length > hi { return None; }
        if let Some((_, w)) = task.was {
            let end = w + opt.length;
            if w >= lo && end <= hi && task.windows.iter().any(|x| w >= x.0 && end <= x.1) && self.room(t, o, w, end, false).is_some() { return Some(w); }
        }
        for i in 0..task.windows.len() {
            let w = task.windows[if late { task.windows.len() - 1 - i } else { i }];
            if let Some(s) = self.room(t, o, w.0.max(lo), w.1.min(hi), late) { return Some(s); }
        }
        None
    }
    fn uses(&mut self, t: usize, p: Place, give: bool) {
        let opt = &self.tasks[t].opts[p.opt];
        for (r, q) in &opt.uses { for f in &mut self.free[*r][p.start..p.start + opt.length] { *f += if give { *q } else { -*q }; } }
    }
    fn put(&mut self, t: usize, p: Place) { self.uses(t, p, false); self.plan[t] = Some(p); }
    fn lift(&mut self, t: usize) { if let Some(p) = self.plan[t].take() { self.uses(t, p, true); } }
    fn cost(&self, l: &[usize]) -> Cost {
        let mut c = [0; 5];
        for t in l {
            let p = match self.plan[*t] { Some(p) => p, None => { c[0] += 1; continue; } };
            let o = &self.tasks[*t].opts[p.opt];
            c[1] += o.rank;
            c[2] += o.miss;
            if let Some((wo, ws)) = self.tasks[*t].was {
                if (p.opt, p.start) != (wo, ws) { c[3] += 1; }
                c[4] += p.start.abs_diff(ws) as i64;
            }
        }
        c
    }
    /// Takes the tasks in `l` out and puts them back in that order, each with the option wanted if it fits, else its first
    /// that does. Kept when no worse.
    fn change(&mut self, l: &[(usize, Option<usize>)], late: bool) {
        let ids: Vec<usize> = l.iter().map(|x| x.0).collect();
        let old = self.cost(&ids);
        let had: Vec<Option<Place>> = ids.iter().map(|t| self.plan[*t]).collect();
        for t in &ids { self.lift(*t); }
        for (t, want) in l {
            let mut got = want.and_then(|o| self.spot(*t, o, late).map(|start| Place { opt: o, start }));
            if got.is_none() {
                for o in 0..self.tasks[*t].opts.len() {
                    if self.tasks[*t].only.is_some_and(|x| x != o) { continue; }
                    if let Some(start) = self.spot(*t, o, late) { got = Some(Place { opt: o, start }); break; }
                }
            }
            if let Some(p) = got { self.put(*t, p); }
        }
        if self.cost(&ids) <= old { return; }
        for t in &ids { self.lift(*t); }
        for (t, p) in ids.iter().zip(had) { if let Some(p) = p { self.put(*t, p); } }
    }
}

/// The best schedule found, a place for each task or none, and how many slots it looked at: past `max`, the search ends
/// with the best so far. Options are tried in the order given: put the best first. Every index in the tasks is in range
/// (see `planning`).
pub fn schedule(tasks: &[Task], free: Vec<Vec<i64>>, seed: u32, changes: u32, max: u64) -> (Vec<Option<Place>>, u64) {
    let n = tasks.len();
    // what each task waits for or may need, and who waits for it
    let before: Vec<Vec<usize>> = tasks.iter().map(|t| {
        let mut l: Vec<usize> = Vec::new();
        for x in t.after.iter().copied().chain(t.opts.iter().flat_map(|o| o.needs.iter().map(|n| n.of))) { if !l.contains(&x) { l.push(x); } }
        l
    }).collect();
    let mut kids = vec![Vec::new(); n];
    for (t, l) in before.iter().enumerate() { for x in l { kids[*x].push(t); } }
    // each task after those it waits for (no recursion: a chain may be as long as the list)
    let (mut order, mut seen) = (Vec::with_capacity(n), vec![false; n]);
    for t in 0..n {
        if seen[t] { continue; }
        seen[t] = true;
        let mut stack = vec![(t, 0)];
        while let Some((x, i)) = stack.pop() {
            match before[x].get(i) {
                Some(y) => { stack.push((x, i + 1)); if !seen[*y] { seen[*y] = true; stack.push((*y, 0)); } }
                None => order.push(x),
            }
        }
    }
    let mut b = Board { tasks, free, plan: vec![None; n], kids, looks: 0 };
    for t in &order { b.change(&[(*t, None)], false); }
    let mut r = Rand(seed.wrapping_mul(2_654_435_761));
    let place: Vec<usize> = { let mut p = vec![0; n]; for (i, t) in order.iter().enumerate() { p[*t] = i; } p };
    for _ in 0..changes {
        if n == 0 || b.looks > max { break; }
        // the work beside looking at slots
        b.looks += 64 + n as u64;
        // a task, a few it is tied to and a few at random; while a task has no place, mostly one near it
        let mut a = order[r.below(n)];
        let out: Vec<usize> = order.iter().copied().filter(|t| b.plan[*t].is_none()).collect();
        let mut l: Vec<usize> = Vec::with_capacity(8);
        if !out.is_empty() && r.next() < 0.8 {
            a = out[r.below(out.len())];
            for _ in 0..r.below(4) { if before[a].is_empty() { break; } a = before[a][r.below(before[a].len())]; }
        }
        l.push(a);
        if !out.is_empty() && r.next() < 0.8 { l.push(out[r.below(out.len())]); }
        let tied = before[a].len() + b.kids[a].len();
        for _ in 0..1 + r.below(5) {
            let x = if r.next() < 0.5 && tied > 0 {
                let i = r.below(tied);
                if i < before[a].len() { before[a][i] } else { b.kids[a][i - before[a].len()] }
            } else { order[r.below(n)] };
            l.push(x);
        }
        let mut ids: Vec<usize> = Vec::with_capacity(l.len());
        for x in l { if !ids.contains(&x) { ids.push(x); } }
        if r.next() < 0.5 { ids.sort_by_key(|t| place[*t]); }
        else if r.next() < 0.5 { for i in (1..ids.len()).rev() { ids.swap(i, r.below(i + 1)); } }
        let late = r.next() < 0.35;
        let l: Vec<(usize, Option<usize>)> = ids.into_iter().map(|t| {
            let o = &tasks[t];
            if o.only.is_some() { return (t, o.only); }
            if t == a || r.next() < 0.2 { let q = r.next(); return (t, Some((q * q * o.opts.len() as f64) as usize)); }
            (t, None)
        }).collect();
        b.change(&l, late);
    }
    (b.plan, b.looks)
}
