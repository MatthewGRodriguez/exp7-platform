//! Modules (phase V7), as in Verse: `Name<public> := module:` with its members indented below it, each a function, a
//! struct or an enum carrying `<public>` or `<internal>`; `using { Module }` and `using { /circuit/Module }` at the top of
//! a circuit; and `M.F` for a module's member. Modules are how pieces (a function, a struct, an enum) are shared between
//! circuits, and so between apps working on the same atlas.
//!
//! Exp7 is stricter than Verse:
//!
//! - Every module and every member says `<public>` or `<internal>`; neither is implied. `<private>` and `<protected>`
//!   are refused (Exp7 has no classes), and a struct's fields go with their struct.
//! - A module holds functions, structs and enums: no module, subscription or `using`.
//! - A module's members see their own module, the modules the circuit names in `using`, and built-ins; not the rest of
//!   the circuit, so a module means the same in every circuit that uses it.
//! - A module's function is `<computes>` or `<reads>`, never `<transacts>`: shared pieces read the atlas, and only an
//!   app's own handlers change it.
//! - A name found in two places (the circuit or the module it is written in, and a module named in `using`) is refused
//!   where it is written, as is a local named like a module.
//!
//! Access: a `<public>` member is reachable wherever its module is; an `<internal>` member only inside its own module. A
//! `<public>` module may be named in another circuit's `using`; an `<internal>` one only in its own circuit.
//!
//! Linking flattens: a member's name becomes `M.F` (or `/circuit/M.F` for another circuit's), every reference is
//! rewritten to it, and the checker then checks the whole as one list. Strict fail and carry on: a module, member or
//! using that is wrong is left out with its users, and the rest loads. Another circuit's members are brought in only
//! when this circuit reaches them, and only those are reported.

use crate::check::builtin;
use crate::lex::{Pos, KEYWORDS};
use crate::parse::{Decl, Expr, File, Gen, IPart, Invalid, Pat, Seg, Stmt};
use crate::types::{Ty, TYPE_NAMES};

/// Bound on the other circuits one request carries.
pub const MAX_LIBS: usize = 16;

/// What `<public>` or `<internal>` says, or why the specifiers are refused.
fn access(what: &str, l: &[(String, Pos)], at: Pos) -> Result<bool, (Pos, String)> {
    let mut got: Option<bool> = None;
    for (a, p) in l {
        let x = match a.as_str() {
            "public" => true,
            "internal" => false,
            "private" | "protected" => return Err((*p, format!("<{}> isn't an Exp7 specifier", a))),
            _ => return Err((*p, format!("there is no specifier <{}>", a))),
        };
        if got.is_some() { return Err((*p, format!("{} has two access specifiers", what))); }
        got = Some(x);
    }
    got.ok_or((at, format!("{} has no <public> or <internal>", what)))
}

fn flat(lib: &str, m: &str, n: &str) -> String { if lib.is_empty() { format!("{}.{}", m, n) } else { format!("/{}/{}.{}", lib, m, n) } }

struct Mem { name: String, public: bool, ok: bool }
struct Mod { unit: usize, name: String, public: bool, left: bool, mems: Vec<Mem> }

/// A circuit's declarations as linked: every one with its final name, ready for the checker; what is left out; and the
/// names of this circuit's `<internal>` members (a score may not run one).
pub struct Linked { pub decls: Vec<Decl>, pub bad: Vec<Invalid>, pub internal: Vec<String> }

struct L<'f> {
    names: Vec<String>,
    files: Vec<&'f File>,
    mods: Vec<Mod>,
    /// per unit: the modules it can name (name, index in mods), and the ones its usings bring in
    seen: Vec<Vec<(String, usize)>>,
    used: Vec<Vec<usize>>,
    /// declarations by final name: unit, module (index in mods, None at the top), the declaration
    decls: Vec<(String, usize, Option<usize>, Decl)>,
    /// what is wrong with another circuit's members, reported only when reached
    lib_bad: Vec<Invalid>,
}

type Err = (&'static str, Pos, String);

/// Links this circuit (`file`) with the circuits a request carries (`libs`, by name).
pub fn link(file: File, libs: &[(String, File)]) -> Linked {
    let mut bad = file.bad.clone();
    let mut l = L { names: vec![String::new()], files: vec![&file], mods: Vec::new(), seen: Vec::new(), used: Vec::new(), decls: Vec::new(), lib_bad: Vec::new() };
    for (n, f) in libs { l.names.push(n.clone()); l.files.push(f); }
    let units = l.files.len();
    let mut internal = Vec::new();

    // 1. modules and their members: names, specifiers, what a member may be
    for u in 0..units {
        let f = l.files[u];
        let lib = l.names[u].clone();
        let mut out: Vec<Invalid> = Vec::new();
        let top: Vec<&str> = f.decls.iter().map(|m| m.decl.name()).chain(f.bad.iter().map(|b| b.name.as_str())).collect();
        for (k, m) in f.modules.iter().enumerate() {
            let shown = if lib.is_empty() { m.name.clone() } else { format!("/{}/{}", lib, m.name) };
            let taken = TYPE_NAMES.contains(&m.name.as_str()) || KEYWORDS.contains(&m.name.as_str()) || builtin(&m.name).is_some()
                || top.contains(&m.name.as_str()) || f.modules[..k].iter().any(|x| x.name == m.name);
            let why = if taken { Some(("NAME_TAKEN", m.pos, format!("{} is already a name", m.name))) }
                else { access(&m.name, &m.access, m.pos).err().map(|(p, w)| ("ACCESS", p, w)) };
            let public = matches!(access(&m.name, &m.access, m.pos), Ok(true));
            if let Some((code, pos, detail)) = &why { out.push(Invalid { code, pos: *pos, detail: detail.clone(), kind: "module".into(), name: shown.clone() }); }
            let mi = l.mods.len();
            let mut mems = Vec::new();
            for b in &m.bad {
                let name = if b.name.is_empty() { String::new() } else { flat(&lib, &m.name, &b.name) };
                if !b.name.is_empty() { mems.push(Mem { name: b.name.clone(), public: false, ok: false }); }
                out.push(Invalid { name, ..b.clone() });
            }
            for x in &m.members {
                let d = &x.decl;
                let fname = flat(&lib, &m.name, d.name());
                let mut ok = true;
                let mut public = false;
                match access(&fname, &x.access, d.pos()) {
                    Ok(p) => public = p,
                    Err((p, w)) => { ok = false; out.push(Invalid { code: "ACCESS", pos: p, detail: w, kind: d.kind().into(), name: fname.clone() }); }
                }
                if let (true, Decl::Func { effects, .. }) = (ok, d) {
                    if let Some((_, p)) = effects.iter().find(|e| e.0 == "transacts") {
                        ok = false;
                        out.push(Invalid { code: "EFFECT", pos: *p, detail: format!("{} is <transacts> in a module", fname), kind: "function".into(), name: fname.clone() });
                    }
                }
                if ok && why.is_none() { l.decls.push((fname.clone(), u, Some(mi), d.clone())); }
                if ok && !public && u == 0 { internal.push(fname); }
                mems.push(Mem { name: d.name().into(), public, ok });
            }
            l.mods.push(Mod { unit: u, name: m.name.clone(), public, left: why.is_some(), mems });
        }
        // this circuit's own declarations carry no specifier; another circuit's are never brought in
        if u == 0 {
            for x in &f.decls {
                match x.access.first() {
                    Some((_, p)) => out.push(Invalid { code: "ACCESS", pos: *p, detail: format!("{} is outside a module and has an access specifier", x.decl.name()), kind: x.decl.kind().into(), name: x.decl.name().into() }),
                    None => l.decls.push((x.decl.name().into(), 0, None, x.decl.clone())),
                }
            }
            bad.extend(out);
        } else { l.lib_bad.extend(out); }
    }

    // 2. usings: each names a module this circuit may use, once
    for u in 0..units {
        let f = l.files[u];
        let mut seen: Vec<(String, usize)> = l.mods.iter().enumerate().filter(|(_, m)| m.unit == u).map(|(i, m)| (m.name.clone(), i)).collect();
        let mut used = Vec::new();
        let mut out = Vec::new();
        for us in &f.usings {
            let path = match &us.lib { Some(b) => format!("/{}/{}", b, us.module), None => us.module.clone() };
            let unit = match &us.lib { None => Some(u), Some(b) => l.names.iter().position(|n| n == b && !n.is_empty()) };
            let found = unit.and_then(|t| l.mods.iter().position(|m| m.unit == t && m.name == us.module));
            let why = match (unit, found) {
                (None, _) => Some(("NO_MODULE", format!("the request carries no circuit {}", us.lib.clone().unwrap_or_default()))),
                (_, None) => Some(("NO_MODULE", format!("there is no module {}", path))),
                (Some(t), Some(i)) if t != u && !l.mods[i].public => Some(("ACCESS", format!("{} is <internal>", path))),
                (_, Some(i)) if used.contains(&i) => Some(("NAME_TAKEN", format!("{} is used twice", path))),
                (Some(t), Some(i)) if t != u && seen.iter().any(|s| s.0 == us.module && s.1 != i) => Some(("NAME_TAKEN", format!("{} is already a module here", us.module))),
                _ => None,
            };
            match (why, found) {
                (None, Some(i)) => { if !seen.iter().any(|s| s.1 == i) { seen.push((us.module.clone(), i)); } used.push(i); }
                (Some((code, detail)), _) => out.push(Invalid { code, pos: us.pos, detail, kind: "using".into(), name: path }),
                _ => {}
            }
        }
        if u == 0 { bad.extend(out); } else { l.lib_bad.extend(out); }
        l.seen.push(seen);
        l.used.push(used);
    }

    // 3. names: this circuit's declarations, then another circuit's when one of them reaches it
    let mut out: Vec<Decl> = Vec::new();
    let mut todo: Vec<String> = Vec::new();
    let mut done: Vec<String> = Vec::new();
    let mine: Vec<usize> = (0..l.decls.len()).filter(|i| l.decls[*i].1 == 0).collect();
    let mut order: Vec<(Pos, Decl)> = Vec::new();
    for i in mine {
        let (name, u, m, d) = l.decls[i].clone();
        match l.resolve(name, u, m, d) {
            Ok((d, refs)) => { order.push((d.pos(), d)); todo.extend(refs); }
            Err(inv) => bad.push(inv),
        }
    }
    order.sort_by_key(|x| (x.0.line, x.0.col));
    out.extend(order.into_iter().map(|x| x.1));
    while let Some(n) = todo.pop() {
        if done.contains(&n) { continue; }
        done.push(n.clone());
        if let Some(i) = l.decls.iter().position(|d| d.0 == n && d.1 != 0) {
            let (name, u, m, d) = l.decls[i].clone();
            match l.resolve(name, u, m, d) {
                Ok((d, refs)) => { out.push(d); todo.extend(refs); }
                Err(inv) => bad.push(inv),
            }
        } else if let Some(b) = l.lib_bad.iter().find(|b| b.name == n) {
            bad.push(b.clone());
        }
    }
    Linked { decls: out, bad, internal }
}

/// Resolving one declaration's names.
struct R<'a, 'f> { l: &'a L<'f>, unit: usize, module: Option<usize>, locals: Vec<String>, refs: Vec<String>, err: Option<Err> }

impl<'f> L<'f> {
    /// A declaration with every name rewritten to its final name, and the other circuits' members it reaches; or why it
    /// is left out.
    fn resolve(&self, name: String, unit: usize, module: Option<usize>, d: Decl) -> Result<(Decl, Vec<String>), Invalid> {
        let mut r = R { l: self, unit, module, locals: Vec::new(), refs: Vec::new(), err: None };
        let kind = d.kind();
        let d = match d {
            Decl::Func { params, named, effects, result, mut body, pos, .. } => {
                r.locals = params.iter().chain(named.iter()).map(|p| p.0.clone()).collect();
                binders_e(&body, &mut r.locals);
                if let Some(x) = r.locals.iter().find(|x| r.module_named(x).is_some()) { r.err = Some(("NAME_TAKEN", pos, format!("{} is a module's name", x))); }
                let params = params.into_iter().map(|(n, t)| (n, r.ty(t, pos))).collect();
                let named = named.into_iter().map(|(n, t)| (n, r.ty(t, pos))).collect();
                let result = r.ty(result, pos);
                r.e(&mut body);
                Decl::Func { name, params, named, effects, result, body, pos }
            }
            Decl::Struct { fields, pos, .. } => {
                let fields = fields.into_iter().map(|(n, t, p)| { let t = r.ty(t, p); (n, t, p) }).collect();
                Decl::Struct { name, fields, pos }
            }
            Decl::Enum { values, pos, .. } => Decl::Enum { name, values, pos },
            s @ Decl::Subscribe { .. } => s,
        };
        match r.err {
            Some((code, pos, detail)) => Err(Invalid { code, pos, detail, kind: kind.into(), name: d.name().into() }),
            None => Ok((d, r.refs)),
        }
    }
}

impl<'a, 'f> R<'a, 'f> {
    fn fail(&mut self, code: &'static str, pos: Pos, detail: String) { if self.err.is_none() { self.err = Some((code, pos, detail)); } }

    /// The module this name stands for where the declaration is written.
    fn module_named(&self, n: &str) -> Option<usize> { self.l.seen[self.unit].iter().find(|s| s.0 == n).map(|s| s.1) }

    /// `M.x`: module M's member x, if it may be reached from here.
    fn member(&mut self, m: usize, x: &str, pos: Pos) -> Option<String> {
        let md = &self.l.mods[m];
        let shown = if md.unit == 0 || md.unit == self.unit { md.name.clone() } else { format!("/{}/{}", self.l.names[md.unit], md.name) };
        if md.left {
            if md.unit != 0 { self.refs.push(format!("/{}/{}", self.l.names[md.unit], md.name)); }
            self.fail("USES_LEFT_OUT", pos, format!("uses {}, which was left out", shown));
            return None;
        }
        let mem = match md.mems.iter().find(|y| y.name == x) {
            Some(y) => y,
            None => { self.fail("UNKNOWN_MEMBER", pos, format!("{} has no {}", shown, x)); return None; }
        };
        if mem.ok && !mem.public && self.module != Some(m) { self.fail("ACCESS", pos, format!("{}.{} is <internal>", shown, x)); return None; }
        let f = flat(&self.l.names[md.unit], &md.name, x);
        if md.unit != 0 { self.refs.push(f.clone()); }
        Some(f)
    }

    /// A name written alone: its final name, or None to keep it (a top-level name, a built-in, a local, or one the
    /// checker will find unknown).
    fn bare(&mut self, n: &str, pos: Pos) -> Option<String> {
        if self.locals.iter().any(|x| x == n) || builtin(n).is_some() { return None; }
        let mut found: Vec<(usize, String)> = Vec::new();
        let mut hidden: Option<usize> = None;
        let own_top = self.module.is_none() && self.l.files[self.unit].decls.iter().map(|m| m.decl.name()).chain(self.l.files[self.unit].bad.iter().map(|b| b.name.as_str())).any(|x| x == n);
        if let Some(m) = self.module { if self.l.mods[m].mems.iter().any(|y| y.name == n) { found.push((m, String::new())); } }
        for &m in &self.l.used[self.unit] {
            if Some(m) == self.module || found.iter().any(|f| f.0 == m) { continue; }
            if let Some(y) = self.l.mods[m].mems.iter().find(|y| y.name == n) {
                if y.public || !y.ok { found.push((m, String::new())); } else { hidden = Some(m); }
            }
        }
        if own_top && !found.is_empty() || found.len() > 1 {
            let mut at: Vec<String> = found.iter().map(|f| self.l.mods[f.0].name.clone()).collect();
            if own_top { at.insert(0, "this circuit".into()); }
            self.fail("AMBIGUOUS", pos, format!("{} is in {}", n, at.join(" and ")));
            return None;
        }
        if let Some((m, _)) = found.pop() { return self.member(m, n, pos); }
        if let Some(m) = hidden { self.fail("ACCESS", pos, format!("{}.{} is <internal>", self.l.mods[m].name, n)); return None; }
        // a module's members don't see the rest of their circuit
        if self.module.is_some() && self.l.files[0].decls.iter().any(|m| m.decl.name() == n) {
            self.fail("UNKNOWN_NAME", pos, format!("{} isn't in {} or a module it uses", n, self.l.mods[self.module.unwrap_or(0)].name));
        }
        None
    }

    /// A name that may be qualified (`M.x`), as calls, structs, types and patterns write it.
    fn name(&mut self, n: &str, pos: Pos) -> Option<String> {
        match n.split_once('.') {
            Some((m, x)) => match self.module_named(m) {
                Some(i) if !self.locals.iter().any(|y| y == m) => self.member(i, x, pos),
                _ => { self.fail("NO_MODULE", pos, format!("there is no module {}", m)); None }
            },
            None => self.bare(n, pos),
        }
    }

    fn ty(&mut self, t: Ty, pos: Pos) -> Ty {
        match t {
            Ty::Named(n) => Ty::Named(self.name(&n, pos).unwrap_or(n)),
            Ty::List(x) => Ty::List(Box::new(self.ty(*x, pos))),
            Ty::Map(x) => Ty::Map(Box::new(self.ty(*x, pos))),
            Ty::Opt(x) => Ty::Opt(Box::new(self.ty(*x, pos))),
            Ty::Task(x) => Ty::Task(Box::new(self.ty(*x, pos))),
            Ty::Tuple(l) => Ty::Tuple(l.into_iter().map(|x| self.ty(x, pos)).collect()),
            x => x,
        }
    }

    fn ss(&mut self, l: &mut [Stmt]) { for s in l { self.s(s); } }

    fn s(&mut self, s: &mut Stmt) {
        match s {
            Stmt::Bind(_, t, x, _, p) => { if let Some(y) = t.take() { *t = Some(self.ty(y, *p)); } self.e(x); }
            Stmt::Set(_, segs, _, v, _) => { for z in segs.iter_mut() { if let Seg::Ex(y) = z { self.e(y); } } self.e(v); }
            Stmt::Ex(x) => self.e(x),
            Stmt::Return(Some(x), _) => self.e(x),
            Stmt::Defer(b, _) => self.ss(b),
            Stmt::Return(None, _) | Stmt::Break(_) => {}
        }
    }

    fn e(&mut self, x: &mut Expr) {
        match x {
            Expr::Call(n, a, k, brackets, p) => {
                // `X.Y[i]` on a value that isn't a module is the index it looks like (see the parser)
                if let Some((m, y)) = n.split_once('.') {
                    if self.module_named(m).is_none() || self.locals.iter().any(|z| z == m) {
                        if *brackets && a.len() == 1 && k.is_empty() {
                            let i = a.remove(0);
                            *x = Expr::Index(Box::new(Expr::Field(Box::new(Expr::Name(m.into(), *p)), y.into(), *p)), Box::new(i), *p);
                            return self.e(x);
                        }
                    }
                }
                if let Some(f) = self.name(&n.clone(), *p) { *n = f; }
                for y in a.iter_mut() { self.e(y); }
                for (_, y) in k.iter_mut() { self.e(y); }
            }
            Expr::Construct(n, f, p) => {
                if let Some(y) = self.name(&n.clone(), *p) { *n = y; }
                for (_, y, _) in f.iter_mut() { self.e(y); }
            }
            Expr::Field(a, f, p) => {
                if let Expr::Name(n, np) = &mut **a {
                    if !self.locals.iter().any(|y| y == n) {
                        // `M.x`: a module's member (here, an enum of it, as in `M.color.Red`)
                        if let Some(m) = self.module_named(n) {
                            if let Some(y) = self.member(m, f, *p) { *x = Expr::Name(y, *np); }
                            return;
                        }
                        // `color.Red`: an enum reached by name
                        if let Some(y) = self.bare(n, *np) { *n = y; }
                        return;
                    }
                }
                self.e(a);
            }
            Expr::Index(a, i, p) => {
                // `M.F[X]`: a call to module M's F
                if let Expr::Field(b, f, _) = &**a {
                    if let Expr::Name(m, np) = &**b {
                        if self.module_named(m).is_some() && !self.locals.iter().any(|y| y == m) {
                            let q = format!("{}.{}", m, f);
                            let np = *np;
                            let arg = std::mem::replace(&mut **i, Expr::Int(0));
                            let _ = p;
                            *x = Expr::Call(q, vec![arg], Vec::new(), true, np);
                            return self.e(x);
                        }
                    }
                }
                self.e(a); self.e(i);
            }
            Expr::At(_, s, _) => { for z in s.iter_mut() { if let Seg::Ex(y) = z { self.e(y); } } }
            Expr::Query(a, _) | Expr::Neg(a, _) | Expr::Not(a, _) | Expr::Length(a, _) | Expr::TupleGet(a, _, _) | Expr::Await(a, _) => self.e(a),
            Expr::Bin(_, a, b, _) | Expr::Cmp(_, a, b, _) | Expr::And(a, b) | Expr::Or(a, b, _) => { self.e(a); self.e(b); }
            Expr::List(l) | Expr::Tuple(l, _) => { for y in l.iter_mut() { self.e(y); } }
            Expr::Interp(parts, _) => { for q in parts.iter_mut() { if let IPart::Ex(y) = q { self.e(y); } } }
            Expr::If(arms, els, _) => {
                for (c, b) in arms.iter_mut() { self.ss(c); self.ss(b); }
                if let Some(b) = els { self.ss(b); }
            }
            Expr::For(g, f, b, _) | Expr::First(g, f, b, _) => {
                match g { Gen::Each { list, .. } => self.e(list), Gen::Range { from, to, .. } => { self.e(from); self.e(to); } }
                self.ss(f); self.ss(b);
            }
            Expr::Block(b) | Expr::Opt(b, _) | Expr::Loop(b, _) | Expr::Spawn(b, _) | Expr::Conc(_, b, _) | Expr::Branch(b, _) => self.ss(b),
            Expr::Map(kv, _) => { for (k, v) in kv.iter_mut() { self.e(k); self.e(v); } }
            Expr::Case(a, arms, _) => {
                self.e(a);
                for (pat, pp, y) in arms.iter_mut() {
                    if let Pat::Enum(t, _) = pat { if let Some(n) = self.name(&t.clone(), *pp) { *t = n; } }
                    self.e(y);
                }
            }
            Expr::Int(_) | Expr::Float(_) | Expr::Str(_) | Expr::Bool(_) | Expr::Name(..) => {}
        }
    }
}

/// Every name a function's body binds (`:=`, `var`, `for`, `first`), wherever it is.
fn binders_e(x: &Expr, out: &mut Vec<String>) {
    let ss = |l: &[Stmt], out: &mut Vec<String>| for s in l { binders_s(s, out); };
    match x {
        Expr::For(g, f, b, _) | Expr::First(g, f, b, _) => {
            match g {
                Gen::Each { index, var, list } => { out.extend(index.iter().cloned()); out.push(var.clone()); binders_e(list, out); }
                Gen::Range { var, from, to } => { out.push(var.clone()); binders_e(from, out); binders_e(to, out); }
            }
            ss(f, out); ss(b, out);
        }
        Expr::If(arms, els, _) => { for (c, b) in arms { ss(c, out); ss(b, out); } if let Some(b) = els { ss(b, out); } }
        Expr::Block(b) | Expr::Opt(b, _) | Expr::Loop(b, _) | Expr::Spawn(b, _) | Expr::Conc(_, b, _) | Expr::Branch(b, _) => ss(b, out),
        Expr::Call(_, a, k, _, _) => { for y in a { binders_e(y, out); } for (_, y) in k { binders_e(y, out); } }
        Expr::Construct(_, f, _) => { for (_, y, _) in f { binders_e(y, out); } }
        Expr::Field(a, _, _) | Expr::Query(a, _) | Expr::Neg(a, _) | Expr::Not(a, _) | Expr::Length(a, _) | Expr::TupleGet(a, _, _) | Expr::Await(a, _) => binders_e(a, out),
        Expr::Index(a, b, _) | Expr::Bin(_, a, b, _) | Expr::Cmp(_, a, b, _) | Expr::And(a, b) | Expr::Or(a, b, _) => { binders_e(a, out); binders_e(b, out); }
        Expr::List(l) | Expr::Tuple(l, _) => { for y in l { binders_e(y, out); } }
        Expr::Map(kv, _) => { for (k, v) in kv { binders_e(k, out); binders_e(v, out); } }
        Expr::Case(a, arms, _) => { binders_e(a, out); for (_, _, y) in arms { binders_e(y, out); } }
        Expr::Interp(parts, _) => { for q in parts { if let IPart::Ex(y) = q { binders_e(y, out); } } }
        Expr::At(_, s, _) => { for z in s { if let Seg::Ex(y) = z { binders_e(y, out); } } }
        Expr::Int(_) | Expr::Float(_) | Expr::Str(_) | Expr::Bool(_) | Expr::Name(..) => {}
    }
}

fn binders_s(s: &Stmt, out: &mut Vec<String>) {
    match s {
        Stmt::Bind(n, _, x, _, _) => { out.push(n.clone()); binders_e(x, out); }
        Stmt::Set(_, segs, _, v, _) => { for z in segs { if let Seg::Ex(y) = z { binders_e(y, out); } } binders_e(v, out); }
        Stmt::Ex(x) | Stmt::Return(Some(x), _) => binders_e(x, out),
        Stmt::Defer(b, _) => { for y in b { binders_s(y, out); } }
        Stmt::Return(None, _) | Stmt::Break(_) => {}
    }
}
