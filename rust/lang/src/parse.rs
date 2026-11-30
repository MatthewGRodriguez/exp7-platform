//! Parser. A circuit file is a list of declarations, each starting at the first column of a line; its other lines are
//! indented (a closing `}` may sit in the first column). Each declaration is cut out and parsed on its own, so a mistake
//! in one is reported for that one and the rest of the file still loads. A declaration is one of:
//!
//! - a function, Verse-shaped: `Name(X:int, Y:float, ?Named:string)<effect><effect>:result = Body`; every parameter
//!   and the result have a type (`void` for a function that gives nothing);
//! - a subscription: `Event.Subscribe(Handler)`, which runs `Handler` when the platform fires `Event`;
//! - a struct: `name := struct{F:t, G:t}`, every field typed and none with a default (built with `name{F := v, G := w}`);
//! - an enum: `name := enum{A, B}` (its values are `name.A`, `name.B`).
//!
//! A file may also hold modules (phase V7): `M<public> := module:` with its members (functions, structs and enums, each
//! with `<public>` or `<internal>` after its name) indented below it, and `using { M }` or `using { /circuit/M }`. A
//! module's member is written `M.F(...)`, `M.F[...]`, `M.t{...}`, `M.t` as a type and `M.t.Value` as a pattern; linking
//! and access are `module`'s.
//!
//! State is Verse's: `Atlas.a.b[K]` reads the app's atlas, `var X:t = E` names a value that can change, and
//! `set Target = E` (or `+=`, `-=`, `*=`, `/=`) changes a var, a part of one, or a place in the Atlas.
//!
//! Blocks take Verse's three forms: braces (`if (X?) { A }`), a `:` at the end of the line with the block's lines
//! indented below it (all by the same amount, more than the line the `:` is on), and a `.` with one statement on the
//! same line (`if (X?). A`). A function's body may also be the indented lines below its `=`. Control flow is Verse's:
//! `if (c) then A else B` and `if:` / `then:` / `else:`, `for:` / `do:`, `case`, `loop` with `break`, `return`, `block`
//! and `defer`. Concurrency is Verse's: `spawn{ F() }`, `sync`, `race`, `rush` and `branch` (each with a body in any of
//! the three forms; each statement of a `sync`, `race` or `rush` body is one arm), `T.Await()` and `Sleep(Seconds)`.
//!
//! Operator precedence follows Verse, tightest first: `.` `[ ]` `?` (postfix); `-` and `not` (prefix); `*` `/`;
//! `+` `-`; comparisons `=` `<>` `<` `<=` `>` `>=` (one at a time); `and`; `or`. So `not A = B` is `(not A) = B`, which
//! the checker refuses; write `not (A = B)`.

use crate::lex::{blank_comments, lex, lex_at, Pos, TPart, Tok, T};
use crate::types::Ty;

/// A part of a path: `.field`, `[index]`, or (in a `set` place, language 13) `?`, which goes into an option that must
/// be full (`set Atlas.items[I].values?.amount = ...`).
#[derive(Clone, Debug)]
pub enum Seg { Lit(String), Ex(Expr), Opt }

/// A part of text with `{...}` in it.
#[derive(Clone, Debug)]
pub enum IPart { Lit(String), Ex(Expr) }

/// What a `for` or `first` goes through.
#[derive(Clone, Debug)]
pub enum Gen {
    /// `X : List` or `I -> X : List`
    Each { index: Option<String>, var: String, list: Box<Expr> },
    /// `I := From..To`, ints, both ends included
    Range { var: String, from: Box<Expr>, to: Box<Expr> },
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Bin { Add, Sub, Mul, Div }

/// The three ways Verse runs arms side by side.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Conc { Sync, Race, Rush }

impl Conc {
    pub fn name(self) -> &'static str { match self { Conc::Sync => "sync", Conc::Race => "race", Conc::Rush => "rush" } }
}

/// A `case` pattern: a value written in the code, an enum's value (`name.Value`), or `_` (any value).
#[derive(Clone, Debug, PartialEq)]
pub enum Pat { Int(i64), Str(String), Bool(bool), Enum(String, String), Any }

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Cmp { Eq, Ne, Lt, Le, Gt, Ge }

#[derive(Clone, Debug)]
pub enum Expr {
    Int(i64),
    Float(f64),
    Str(String),
    Bool(bool),
    Name(String, Pos),
    /// `Atlas.root.a[b]`: a read of the atlas at a path
    At(String, Vec<Seg>, Pos),
    Field(Box<Expr>, String, Pos),
    Index(Box<Expr>, Box<Expr>, Pos),
    /// `x?`: succeeds when x is true
    Query(Box<Expr>, Pos),
    Neg(Box<Expr>, Pos),
    Bin(Bin, Box<Expr>, Box<Expr>, Pos),
    Cmp(Cmp, Box<Expr>, Box<Expr>, Pos),
    And(Box<Expr>, Box<Expr>),
    Or(Box<Expr>, Box<Expr>, Pos),
    Not(Box<Expr>, Pos),
    /// `f(a, ?N := b)` (brackets false) or `f[a]` (brackets true): a call, or for `x[i]` on a local, an index.
    /// Positional arguments, then named ones.
    Call(String, Vec<Expr>, Vec<(String, Expr)>, bool, Pos),
    /// `array{A, B}`
    List(Vec<Expr>),
    /// `X.Length`: how many items a list or record holds, or characters a text holds
    Length(Box<Expr>, Pos),
    /// `"Score: {X}"`
    Interp(Vec<IPart>, Pos),
    If(Vec<(Vec<Stmt>, Vec<Stmt>)>, Option<Vec<Stmt>>, Pos),
    /// generator, filters, body
    For(Gen, Vec<Stmt>, Vec<Stmt>, Pos),
    /// `first(...) { body }`: the body's value for the first item whose filters pass; fails when none does
    First(Gen, Vec<Stmt>, Vec<Stmt>, Pos),
    Block(Vec<Stmt>),
    /// `option{ Body }`: an option holding the body's value, or the empty option (`false`) when the body fails
    Opt(Vec<Stmt>, Pos),
    /// `map{K => V, ...}`
    Map(Vec<(Expr, Expr)>, Pos),
    /// `(A, B)`
    Tuple(Vec<Expr>, Pos),
    /// `T(0)`: a tuple's item, by an int written in the code
    TupleGet(Box<Expr>, usize, Pos),
    /// `name{F := v, G := w}`: a struct, every field given once
    Construct(String, Vec<(String, Expr, Pos)>, Pos),
    /// `case (X) { P => A, ... }`: the value of the first arm whose pattern is X's value; fails when none is
    Case(Box<Expr>, Vec<(Pat, Pos, Expr)>, Pos),
    /// `loop { ... }`: runs its body again and again until a `break` (or a `return`) ends it
    Loop(Vec<Stmt>, Pos),
    /// `spawn{ F(X) }`: starts a task that runs the call, and gives the task (`task(t)`)
    Spawn(Vec<Stmt>, Pos),
    /// `sync`, `race` or `rush`: runs its arms (one expression each) side by side
    Conc(Conc, Vec<Stmt>, Pos),
    /// `branch { ... }`: runs its body as a task beside the code after it
    Branch(Vec<Stmt>, Pos),
    /// `T.Await()`: waits for a task to end and gives its result
    Await(Box<Expr>, Pos),
}

/// How `set` changes its target: `=`, `+=`, `-=`, `*=`, `/=`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum SetOp { Eq, Add, Sub, Mul, Div }

impl SetOp {
    pub fn text(self) -> &'static str { match self { SetOp::Eq => "=", SetOp::Add => "+=", SetOp::Sub => "-=", SetOp::Mul => "*=", SetOp::Div => "/=" } }
}

/// What `set` changes: a place in the Atlas (its path starts with the root key) or a var named in the function.
#[derive(Clone, Debug)]
pub enum Root { Atlas, Local(String) }

#[derive(Clone, Debug)]
pub enum Stmt {
    /// `X := E`, `X:t = E`, or `var X:t = E` (var true): a var can be changed with `set`
    Bind(String, Option<Ty>, Expr, bool, Pos),
    /// `set Target op E`: root, path below it, op, value
    Set(Root, Vec<Seg>, SetOp, Expr, Pos),
    Ex(Expr),
    /// `break`: ends the loop it is in
    Break(Pos),
    /// `return` or `return E`: ends the function, giving E
    Return(Option<Expr>, Pos),
    /// `defer { ... }`: runs when the block it is in ends (not when it fails)
    Defer(Vec<Stmt>, Pos),
}

#[derive(Clone, Debug)]
pub enum Decl {
    /// `Name(params, ?named)<effects>:result = body`; the effects are checked by the checker (`check::effects`)
    Func { name: String, params: Vec<(String, Ty)>, named: Vec<(String, Ty)>, effects: Vec<(String, Pos)>, result: Ty, body: Expr, pos: Pos },
    /// `Event.Subscribe(Handler)`
    Subscribe { event: String, handler: String, pos: Pos, hpos: Pos },
    /// `name := struct{F:t, ...}`
    Struct { name: String, fields: Vec<(String, Ty, Pos)>, pos: Pos },
    /// `name := enum{A, B}`
    Enum { name: String, values: Vec<(String, Pos)>, pos: Pos },
}

impl Decl {
    pub fn kind(&self) -> &'static str {
        match self { Decl::Func { .. } => "function", Decl::Subscribe { .. } => "subscribe", Decl::Struct { .. } => "struct", Decl::Enum { .. } => "enum" }
    }
    pub fn name(&self) -> &str {
        match self { Decl::Func { name, .. } | Decl::Struct { name, .. } | Decl::Enum { name, .. } => name, Decl::Subscribe { event, .. } => event }
    }
    pub fn pos(&self) -> Pos { match self { Decl::Func { pos, .. } | Decl::Subscribe { pos, .. } | Decl::Struct { pos, .. } | Decl::Enum { pos, .. } => *pos } }
}

/// A declaration left out: where, why, and what it was if that much could be read.
#[derive(Clone, Debug)]
pub struct Invalid { pub code: &'static str, pub pos: Pos, pub detail: String, pub kind: String, pub name: String }

pub const MAX_NEST: u32 = 64;

/// A declaration and the access specifiers written after its name (`F<public>(X:int)<computes>:int`).
#[derive(Clone, Debug)]
pub struct Member { pub decl: Decl, pub access: Vec<(String, Pos)> }

/// `Name<public> := module:` and its members, indented below it (phase V7). `bad` holds the members that didn't parse,
/// named as written.
#[derive(Clone, Debug)]
pub struct Module { pub name: String, pub access: Vec<(String, Pos)>, pub pos: Pos, pub members: Vec<Member>, pub bad: Vec<Invalid> }

/// `using { Module }` (a module of this circuit) or `using { /lib/Module }` (a module of another circuit the request
/// carries).
#[derive(Clone, Debug)]
pub struct Using { pub lib: Option<String>, pub module: String, pub pos: Pos }

/// A parsed circuit: its own declarations, its modules, its usings, and what didn't parse.
#[derive(Clone, Debug, Default)]
pub struct File { pub decls: Vec<Member>, pub modules: Vec<Module>, pub usings: Vec<Using>, pub bad: Vec<Invalid> }

fn lead(l: &str) -> usize { l.len() - l.trim_start().len() }

/// Splits the file into declarations and parses each one alone.
pub fn parse_file(src: &str) -> File {
    let src = blank_comments(src);
    let mut f = File::default();
    let lines: Vec<&str> = src.split('\n').collect();
    let starts = |l: &str| l.as_bytes().first().map_or(false, |c| c.is_ascii_alphabetic() || *c == b'_');
    let mut i = 0usize;
    while i < lines.len() {
        let l = lines[i];
        let first = l.as_bytes().first().copied();
        if l.trim().is_empty() || l.trim_start().starts_with('#') { i += 1; continue; }
        if !starts(l) {
            // an indented line or a stray `}` with no declaration above it
            let mut j = i + 1;
            while j < lines.len() && !starts(lines[j]) { j += 1; }
            let col = (lead(l) + 1) as u32;
            f.bad.push(Invalid { code: "PARSE", pos: Pos { line: i as u32 + 1, col }, kind: String::new(), name: String::new(),
                detail: if first == Some(b'}') { "a } with no declaration above it".into() } else { "an indented line with no declaration above it".into() } });
            i = j; continue;
        }
        let mut j = i + 1;
        while j < lines.len() && !starts(lines[j]) { j += 1; }
        let at = i as u32 + 1;
        let head_toks = lex(l, at);
        if matches!(head_toks.first().map(|t| &t.t), Some(Tok::Kw("using"))) {
            match using(&lines[i..j].join("\n"), at) { Ok(u) => f.usings.push(u), Err((pos, detail)) => f.bad.push(Invalid { code: "PARSE", pos, detail, kind: "using".into(), name: String::new() }) }
        } else if let Some((name, access, pos)) = module_head(&head_toks) {
            match module(&lines, i, j, name.clone(), access, pos) {
                Ok(m) => f.modules.push(m),
                Err((pos, detail)) => f.bad.push(Invalid { code: "PARSE", pos, detail, kind: "module".into(), name }),
            }
        } else {
            match member(&lines[i..j].join("\n"), at) {
                Ok(m) => f.decls.push(m),
                Err((pos, detail)) => { let (kind, name) = head(l); f.bad.push(Invalid { code: "PARSE", pos, detail, kind, name }); }
            }
        }
        i = j;
    }
    f
}

fn member(chunk: &str, at: u32) -> R<Member> {
    let mut p = P::new(lex(chunk, at), 0);
    let (decl, access) = p.decl()?;
    Ok(Member { decl, access })
}

/// `Name<spec>... := module`: a module's first line (its name, specifiers and where it is), or None when the line is
/// something else.
fn module_head(t: &[T]) -> Option<(String, Vec<(String, Pos)>, Pos)> {
    let name = match t.first() { Some(T { t: Tok::Name(n), .. }) => n.clone(), _ => return None };
    let mut k = 1;
    let mut access = Vec::new();
    while matches!(t.get(k).map(|x| &x.t), Some(Tok::P("<"))) {
        match (t.get(k + 1), t.get(k + 2)) {
            (Some(T { t: Tok::Name(s), pos }), Some(T { t: Tok::P(">"), .. })) => { access.push((s.clone(), *pos)); k += 3; }
            _ => return None,
        }
    }
    match (t.get(k).map(|x| &x.t), t.get(k + 1).map(|x| &x.t)) {
        (Some(Tok::P(":=")), Some(Tok::Kw("module"))) => Some((name, access, t[0].pos)),
        _ => None,
    }
}

/// A module: its first line ends with `module:`, and each member starts at the indent of the first line below it.
/// Members are functions, structs and enums; one that doesn't parse is listed in the module's `bad`.
fn module(lines: &[&str], i: usize, j: usize, name: String, access: Vec<(String, Pos)>, pos: Pos) -> R<Module> {
    let t = lex(lines[i], pos.line);
    let k = t.iter().position(|x| matches!(x.t, Tok::Kw("module"))).unwrap_or(0);
    match (t.get(k + 1).map(|x| &x.t), t.get(k + 2).map(|x| &x.t)) {
        (Some(Tok::P(":")), Some(Tok::Nl | Tok::Eof)) => {}
        _ => { let at = t.get(k + 1).map_or(pos, |x| x.pos); return Err((at, "expected \":\" and the end of the line after module".into())); }
    }
    let mut m = Module { name, access, pos, members: Vec::new(), bad: Vec::new() };
    let filled = |l: &str| !(l.trim().is_empty() || l.trim_start().starts_with('#'));
    let base = match lines[i + 1..j].iter().find(|l| filled(l)) { Some(l) => lead(l), None => return Err((pos, format!("{} has no members", m.name))) };
    let opens = |l: &str| lead(l) == base && l.as_bytes().get(base).map_or(false, |c| c.is_ascii_alphabetic() || *c == b'_');
    let mut a = i + 1;
    while a < j {
        let l = lines[a];
        if !filled(l) { a += 1; continue; }
        let lp = Pos { line: a as u32 + 1, col: lead(l) as u32 + 1 };
        if !opens(l) {
            let mut b = a + 1;
            while b < j && !opens(lines[b]) { b += 1; }
            let detail = if lead(l) < base { "a line indented less than the module's members" } else { "an indented line with no member above it" };
            m.bad.push(Invalid { code: "PARSE", pos: lp, detail: detail.into(), kind: String::new(), name: String::new() });
            a = b; continue;
        }
        // a member's other lines are indented more than it, or are a `}` at its indent
        let mut b = a + 1;
        while b < j && (!filled(lines[b]) || lead(lines[b]) > base || (lead(lines[b]) == base && lines[b].trim_start().starts_with('}'))) { b += 1; }
        let at = a as u32 + 1;
        let toks = lex(l, at);
        let (kind, mname) = head(&l[base..]);
        if matches!(toks.first().map(|t| &t.t), Some(Tok::Kw("using"))) {
            m.bad.push(Invalid { code: "MODULE", pos: lp, detail: "a module holds no using".into(), kind: "using".into(), name: String::new() });
        } else if let Some((n, _, p)) = module_head(&toks) {
            m.bad.push(Invalid { code: "MODULE", pos: p, detail: format!("{} holds module {}; a module holds no module", m.name, n), kind: "module".into(), name: n });
        } else {
            match member(&lines[a..b].join("\n"), at) {
                Ok(x) if matches!(x.decl, Decl::Subscribe { .. }) => m.bad.push(Invalid { code: "MODULE", pos: x.decl.pos(), detail: "a module holds no subscription".into(), kind: "subscribe".into(), name: x.decl.name().into() }),
                Ok(x) => m.members.push(x),
                Err((p, detail)) => m.bad.push(Invalid { code: "PARSE", pos: p, detail, kind, name: mname }),
            }
        }
        a = b;
    }
    Ok(m)
}

/// `using { Module }` or `using { /lib/Module }`, alone on its line.
fn using(chunk: &str, at: u32) -> R<Using> {
    let mut p = P::new(lex(chunk, at), 0);
    let pos = p.pos();
    p.nx();
    p.eat_p("{")?;
    let lib = if p.is_p("/") { p.nx(); let l = p.name()?; p.eat_p("/")?; Some(l) } else { None };
    let module = p.name()?;
    if p.is_p("/") { return Err((p.pos(), "a module holds no module".into())); }
    p.eat_p("}")?;
    p.skip_nl();
    if !matches!(p.pk(), Tok::Eof) { return p.err("the end of the using"); }
    Ok(Using { lib, module, pos })
}

/// What a declaration's first line says it is, for a report about one that didn't parse.
fn head(l: &str) -> (String, String) {
    let n: String = l.chars().take_while(|c| c.is_ascii_alphanumeric() || *c == '_').collect();
    let mut rest = &l[n.len()..];
    // access specifiers after the name (`F<public>(...)`)
    while let Some(r) = rest.strip_prefix('<') { match r.find('>') { Some(k) => rest = &r[k + 1..], None => break } }
    let decl = rest.trim_start().strip_prefix(":=").map(str::trim_start);
    if rest.starts_with(".Subscribe(") { ("subscribe".into(), n) } else if rest.starts_with('(') { ("function".into(), n) }
    else if decl.map_or(false, |d| d.starts_with("struct")) { ("struct".into(), n) }
    else if decl.map_or(false, |d| d.starts_with("enum")) { ("enum".into(), n) }
    else { (String::new(), String::new()) }
}

/// `M.F` written as a name and a field: the qualified name it may be (`module` decides whether M is a module).
fn qualified(e: &Expr) -> Option<(String, Pos)> {
    match e { Expr::Field(b, f, _) => match &**b { Expr::Name(m, p) => Some((format!("{}.{}", m, f), *p)), _ => None }, _ => None }
}

type R<X> = Result<X, (Pos, String)>;
/// A call's positional and named arguments.
type Args = (Vec<Expr>, Vec<(String, Expr)>);

/// The parser: tokens, where it is, how deep it has nested, and each line's indent (the column of its first token).
/// The parser: the tokens, where it is, how deep, each line's indent, and the indents of the ifs it is inside (for `else`).
struct P { t: Vec<T>, i: usize, depth: u32, ind: Vec<(u32, u32)>, ifs: Vec<u32> }

fn show(t: &Tok) -> String {
    match t {
        Tok::Int(n) => n.to_string(),
        Tok::Float(n) => { let mut s = String::new(); crate::json::num(*n, &mut s); s }
        Tok::Str(s) => format!("{:?}", s),
        Tok::Tmpl(_) => "text".into(),
        Tok::Name(n) => n.clone(),
        Tok::Kw(k) => (*k).to_string(),
        Tok::P(p) => (*p).to_string(),
        Tok::Nl => "the end of the line".into(),
        Tok::Bad(m) => m.clone(),
        Tok::Eof => "the end of the declaration".into(),
    }
}

impl P {
    fn new(t: Vec<T>, depth: u32) -> P {
        let mut ind = Vec::new();
        for (k, x) in t.iter().enumerate() {
            if matches!(x.t, Tok::Nl | Tok::Eof) { continue; }
            if k == 0 || matches!(t[k - 1].t, Tok::Nl) { ind.push((x.pos.line, x.pos.col)); }
        }
        P { t, i: 0, depth, ind, ifs: Vec::new() }
    }
    /// The indent of a line: the column its first token is at.
    fn indent(&self, line: u32) -> u32 { self.ind.iter().find(|x| x.0 == line).map_or(1, |x| x.1) }
    /// The current token is the first on its line.
    fn starts_line(&self) -> bool { self.i == 0 || matches!(self.t[self.i - 1].t, Tok::Nl) }
    fn pk(&self) -> &Tok { &self.t[self.i.min(self.t.len() - 1)].t }
    fn pos(&self) -> Pos { self.t[self.i.min(self.t.len() - 1)].pos }
    fn nx(&mut self) -> Tok { let t = self.pk().clone(); if self.i < self.t.len() - 1 { self.i += 1; } t }
    fn err<X>(&self, what: &str) -> R<X> {
        match self.pk() {
            Tok::Bad(m) => Err((self.pos(), m.clone())),
            t => Err((self.pos(), format!("expected {}, found {}", what, show(t)))),
        }
    }
    fn is_p(&self, p: &str) -> bool { matches!(self.pk(), Tok::P(x) if *x == p) }
    fn is_kw(&self, k: &str) -> bool { matches!(self.pk(), Tok::Kw(x) if *x == k) }
    fn eat_p(&mut self, p: &'static str) -> R<()> { if self.is_p(p) { self.nx(); Ok(()) } else { self.err(&format!("\"{}\"", p)) } }
    fn name(&mut self) -> R<String> { match self.pk().clone() { Tok::Name(n) => { self.nx(); Ok(n) } _ => self.err("a name") } }
    /// a field or atlas key: any name, keywords included (Atlas.clock.on)
    fn key(&mut self) -> R<String> { match self.pk().clone() { Tok::Name(n) => { self.nx(); Ok(n) } Tok::Kw(k) => { self.nx(); Ok(k.to_string()) } _ => self.err("a name") } }
    fn skip_nl(&mut self) { while matches!(self.pk(), Tok::Nl) { self.nx(); } }
    fn nest(&mut self) -> R<()> {
        self.depth += 1;
        if self.depth > MAX_NEST { Err((self.pos(), format!("nested more than {} deep", MAX_NEST))) } else { Ok(()) }
    }

    /// `(X:t, Y:t, ?N:t)`: positional parameters, then named ones, each with its type. A named parameter has no default
    /// value.
    fn params(&mut self) -> R<(Vec<(String, Ty)>, Vec<(String, Ty)>)> {
        let (mut v, mut named) = (Vec::new(), Vec::new());
        self.eat_p("(")?;
        if !self.is_p(")") {
            loop {
                let is_named = self.is_p("?");
                if is_named { self.nx(); } else if !named.is_empty() { return self.err("\"?\""); }
                let n = self.name()?;
                self.eat_p(":")?;
                let t = self.ty()?;
                if is_named { named.push((n, t)); } else { v.push((n, t)); }
                if self.is_p(",") { self.nx(); } else { break; }
            }
        }
        self.eat_p(")")?;
        Ok((v, named))
    }

    /// A type: `int`, `float`, `rational`, `logic`, `string`, `void`, `[]t`, `[string]t`, `?t`, `tuple(a, b)`, `task(t)`,
    /// or a struct or enum's name.
    fn ty(&mut self) -> R<Ty> {
        self.nest()?;
        let t = if self.is_p("[") {
            self.nx();
            if self.is_p("]") { self.nx(); Ty::List(Box::new(self.ty()?)) }
            else {
                if !matches!(self.pk(), Tok::Name(n) if n == "string") { return self.err("string"); }
                self.nx(); self.eat_p("]")?;
                Ty::Map(Box::new(self.ty()?))
            }
        } else if self.is_p("?") {
            self.nx(); Ty::Opt(Box::new(self.ty()?))
        } else {
            match self.name()?.as_str() {
                "int" => Ty::Int, "float" => Ty::Float, "rational" => Ty::Rat, "logic" => Ty::Logic, "string" => Ty::Str, "void" => Ty::Void,
                "tuple" => {
                    self.eat_p("(")?;
                    let mut l = vec![self.ty()?];
                    while self.is_p(",") { self.nx(); l.push(self.ty()?); }
                    self.eat_p(")")?;
                    if l.len() < 2 { return Err((self.pos(), "a tuple type has two or more items".into())); }
                    Ty::Tuple(l)
                }
                "task" => { self.eat_p("(")?; let t = self.ty()?; self.eat_p(")")?; Ty::Task(Box::new(t)) }
                // `M.t`: a type of module M
                n if self.is_p(".") && matches!(self.t.get(self.i + 1).map(|x| &x.t), Some(Tok::Name(_))) => { self.nx(); let m = self.name()?; Ty::Named(format!("{}.{}", n, m)) }
                n => Ty::Named(n.to_string()),
            }
        };
        self.depth -= 1;
        Ok(t)
    }

    /// `{A, B}` or one per line: names, for an enum's values or a struct's fields (each followed by `:t`).
    fn members(&mut self, typed: bool) -> R<Vec<(String, Option<Ty>, Pos)>> {
        self.eat_p("{")?;
        let mut v = Vec::new();
        loop {
            while matches!(self.pk(), Tok::Nl) || self.is_p(",") { self.nx(); }
            if self.is_p("}") { self.nx(); break; }
            let p = self.pos();
            // a struct's field may be any name, a word the language keeps included (then:?phase, language 13), as a
            // key in the Atlas may; an enum's value is a name
            let n = if typed { self.key()? } else { self.name()? };
            let t = if typed { self.eat_p(":")?; Some(self.ty()?) } else { None };
            v.push((n, t, p));
            if !(matches!(self.pk(), Tok::Nl) || self.is_p(",") || self.is_p("}")) { return self.err("\",\", a new line or \"}\""); }
        }
        Ok(v)
    }

    fn decl(&mut self) -> R<(Decl, Vec<(String, Pos)>)> {
        let pos = self.pos();
        let name = self.name()?;
        // access specifiers: `<public>` or `<internal>` (checked when the circuit loads, see `module`)
        let mut access = Vec::new();
        while self.is_p("<") { self.nx(); let p = self.pos(); let a = self.name()?; self.eat_p(">")?; access.push((a, p)); }
        let d = if self.is_p(".") {
            if let Some((_, p)) = access.first() { return Err((*p, "a subscription has no access specifier".into())); }
            self.nx();
            if !matches!(self.pk(), Tok::Name(n) if n == "Subscribe") { return self.err("Subscribe"); }
            self.nx();
            self.eat_p("(")?;
            let hpos = self.pos();
            let handler = self.name()?;
            self.eat_p(")")?;
            Decl::Subscribe { event: name, handler, pos, hpos }
        } else if self.is_p(":=") {
            self.nx();
            if self.is_kw("struct") {
                self.nx();
                let fields = if self.is_p(":") {
                    self.lines(|p, _| { let at = p.pos(); let n = p.key()?; p.eat_p(":")?; Ok((n, p.ty()?, at)) })?
                } else { self.members(true)?.into_iter().map(|(n, t, p)| (n, t.unwrap_or(Ty::Void), p)).collect() };
                Decl::Struct { name, fields, pos }
            } else if self.is_kw("enum") {
                self.nx();
                let values = if self.is_p(":") { self.lines(|p, _| { let at = p.pos(); Ok((p.name()?, at)) })? }
                    else { self.members(false)?.into_iter().map(|(n, _, p)| (n, p)).collect() };
                Decl::Enum { name, values, pos }
            } else { return self.err("struct or enum"); }
        } else {
            let (params, named) = self.params()?;
            let mut effects = Vec::new();
            while self.is_p("<") {
                self.nx();
                let p = self.pos();
                let e = self.name()?;
                self.eat_p(">")?;
                effects.push((e, p));
            }
            self.eat_p(":")?;
            let result = self.ty()?;
            let open = self.indent(self.pos().line);
            self.eat_p("=")?;
            // `=` at the end of the line: the body is the indented lines below it
            let body = if matches!(self.pk(), Tok::Nl) { Expr::Block(self.indented(open, |p, _| p.stmt())?) } else { self.expr()? };
            Decl::Func { name, params, named, effects, result, body, pos }
        };
        self.skip_nl();
        if !matches!(self.pk(), Tok::Eof) { return self.err("the end of the declaration"); }
        Ok((d, access))
    }

    /// Condition items separated by commas, up to (not including) `end`.
    fn conds(&mut self, end: &str) -> R<Vec<Stmt>> {
        let mut v = Vec::new();
        loop {
            v.push(self.stmt()?);
            if self.is_p(",") { self.nx(); self.skip_nl(); continue; }
            if self.is_p(end) { return Ok(v); }
            return self.err(&format!("\",\" or \"{}\"", end));
        }
    }

    fn block(&mut self) -> R<Vec<Stmt>> {
        self.nest()?;
        self.eat_p("{")?;
        let mut v = Vec::new();
        loop {
            while matches!(self.pk(), Tok::Nl) || self.is_p(";") { self.nx(); }
            if self.is_p("}") { self.nx(); break; }
            v.push(self.stmt()?);
            if !(matches!(self.pk(), Tok::Nl) || self.is_p(";") || self.is_p("}")) { return self.err("a new line, \";\" or \"}\""); }
        }
        self.depth -= 1;
        Ok(v)
    }

    /// A `:` block: the `:` ends its line, and the block's lines are below it, each indented by the same amount and more
    /// than the line the `:` is on. `item` reads one line (it is given the line's number in the block, from 0).
    fn lines<X>(&mut self, item: impl FnMut(&mut Self, usize) -> R<X>) -> R<Vec<X>> {
        let open = self.indent(self.pos().line);
        self.eat_p(":")?;
        self.indented(open, item)
    }
    /// The lines below the end of this line, indented more than `open`.
    fn indented<X>(&mut self, open: u32, mut item: impl FnMut(&mut Self, usize) -> R<X>) -> R<Vec<X>> {
        if !matches!(self.pk(), Tok::Nl) { return self.err("the end of the line"); }
        self.skip_nl();
        if matches!(self.pk(), Tok::Eof) || self.pos().col <= open { return self.err("an indented line"); }
        let ind = self.pos().col;
        self.nest()?;
        let mut v = Vec::new();
        loop {
            v.push(item(self, v.len())?);
            if !matches!(self.pk(), Tok::Nl | Tok::Eof) { return self.err("the end of the line"); }
            let save = self.i;
            self.skip_nl();
            if matches!(self.pk(), Tok::Eof) { self.i = save; break; }
            let col = self.pos().col;
            if col == ind { continue; }
            if col > ind { return Err((self.pos(), "a line indented more than the line above it".into())); }
            self.i = save;
            break;
        }
        self.depth -= 1;
        Ok(v)
    }
    /// A body after a header: `{ ... }`, a `:` block, or `.` and one statement on the same line.
    fn body(&mut self) -> R<Vec<Stmt>> {
        if self.is_p("{") { return self.block(); }
        if self.is_p(":") { return self.lines(|p, _| p.stmt()); }
        if self.is_p(".") {
            self.nx();
            self.nest()?;
            let s = self.stmt()?;
            self.depth -= 1;
            return Ok(vec![s]);
        }
        self.err("\"{\", \":\" or \".\"")
    }
    /// `kw` (`then`, `do`), on this line or starting the next one; a line it starts is lined up with `head`, the indent
    /// of the line its header began on.
    fn lined_up(&mut self, kw: &str, head: u32) -> R<()> {
        self.skip_nl();
        if !self.is_kw(kw) { return self.err(kw); }
        if self.starts_line() && self.pos().col != head { return Err((self.pos(), format!("{} isn't lined up with the line its {} began on", kw, if kw == "do" { "header" } else { "if" }))); }
        self.nx();
        Ok(())
    }
    /// One arm of a `case`: a pattern, `=>`, and the arm's value.
    fn arm(&mut self) -> R<(Pat, Pos, Expr)> {
        let at = self.pos();
        let pat = match self.pk().clone() {
            Tok::Int(n) => { self.nx(); Pat::Int(n) }
            Tok::P("-") => {
                self.nx();
                match self.pk().clone() { Tok::Int(n) => { self.nx(); Pat::Int(-n) } _ => return self.err("an int") }
            }
            Tok::Str(t) => { self.nx(); Pat::Str(t) }
            Tok::Kw("true") => { self.nx(); Pat::Bool(true) }
            Tok::Kw("false") => { self.nx(); Pat::Bool(false) }
            Tok::Name(n) if n == "_" => { self.nx(); Pat::Any }
            Tok::Name(n) => {
                // `name.Value`, or `M.name.Value` for an enum of module M
                self.nx(); self.eat_p(".")?;
                let mut v = self.name()?;
                let mut t = n;
                if self.is_p(".") { self.nx(); t = format!("{}.{}", t, v); v = self.name()?; }
                Pat::Enum(t, v)
            }
            _ => return self.err("a pattern"),
        };
        self.eat_p("=>")?;
        let e = self.expr()?;
        Ok((pat, at, e))
    }

    fn stmt(&mut self) -> R<Stmt> {
        let pos = self.pos();
        if self.is_kw("break") { self.nx(); return Ok(Stmt::Break(pos)); }
        if self.is_kw("return") {
            self.nx();
            let bare = matches!(self.pk(), Tok::Nl | Tok::Eof | Tok::P("}") | Tok::P(";") | Tok::Kw("else"));
            return Ok(Stmt::Return(if bare { None } else { Some(self.expr()?) }, pos));
        }
        if self.is_kw("defer") { self.nx(); let b = self.body()?; return Ok(Stmt::Defer(b, pos)); }
        if self.is_kw("var") {
            self.nx();
            let n = self.name()?;
            self.eat_p(":")?;
            let t = self.ty()?;
            self.eat_p("=")?;
            let e = self.expr()?;
            return Ok(Stmt::Bind(n, Some(t), e, true, pos));
        }
        if let Tok::Name(n) = self.pk().clone() {
            match self.t.get(self.i + 1).map(|t| &t.t) {
                Some(Tok::P(":=")) => { self.nx(); self.nx(); let e = self.expr()?; return Ok(Stmt::Bind(n, None, e, false, pos)); }
                Some(Tok::P(":")) => {
                    self.nx(); self.nx();
                    let t = self.ty()?;
                    self.eat_p("=")?;
                    let e = self.expr()?;
                    return Ok(Stmt::Bind(n, Some(t), e, false, pos));
                }
                _ => {}
            }
        }
        if self.is_kw("set") {
            self.nx();
            let tpos = self.pos();
            let target = self.postfix()?;
            let (root, segs) = match lpath(target) { Some(x) => x, None => return Err((tpos, "set changes a var, a part of one, or a place in the Atlas".into())) };
            if matches!(segs.last(), Some(Seg::Opt)) { return Err((tpos, "a set place goes on after ?: X?.field or X?[K]".into())); }
            let op = match self.pk() {
                Tok::P("=") => SetOp::Eq, Tok::P("+=") => SetOp::Add, Tok::P("-=") => SetOp::Sub, Tok::P("*=") => SetOp::Mul, Tok::P("/=") => SetOp::Div,
                _ => return self.err("\"=\", \"+=\", \"-=\", \"*=\" or \"/=\""),
            };
            self.nx();
            let v = self.expr()?;
            return Ok(Stmt::Set(root, segs, op, v, pos));
        }
        Ok(Stmt::Ex(self.expr()?))
    }

    fn expr(&mut self) -> R<Expr> { self.nest()?; let e = self.or(); self.depth -= 1; e }

    fn or(&mut self) -> R<Expr> {
        let mut a = self.and()?;
        while self.is_kw("or") { let pos = self.pos(); self.nx(); self.skip_nl(); let b = self.and()?; a = Expr::Or(Box::new(a), Box::new(b), pos); }
        Ok(a)
    }
    fn and(&mut self) -> R<Expr> {
        let mut a = self.cmp()?;
        while self.is_kw("and") { self.nx(); self.skip_nl(); let b = self.cmp()?; a = Expr::And(Box::new(a), Box::new(b)); }
        Ok(a)
    }
    fn cmp(&mut self) -> R<Expr> {
        let a = self.sum()?;
        let op = match self.pk() {
            Tok::P("=") => Cmp::Eq, Tok::P("<>") => Cmp::Ne, Tok::P("<") => Cmp::Lt, Tok::P("<=") => Cmp::Le, Tok::P(">") => Cmp::Gt, Tok::P(">=") => Cmp::Ge,
            _ => return Ok(a),
        };
        let pos = self.pos(); self.nx();
        let b = self.sum()?;
        // Verse chains comparisons; Exp7 asks for one at a time, joined with and
        if matches!(self.pk(), Tok::P("=" | "<>" | "<" | "<=" | ">" | ">=")) { return self.err("one comparison at a time (join them with and)"); }
        Ok(Expr::Cmp(op, Box::new(a), Box::new(b), pos))
    }
    fn sum(&mut self) -> R<Expr> {
        let mut a = self.prod()?;
        loop {
            let op = match self.pk() { Tok::P("+") => Bin::Add, Tok::P("-") => Bin::Sub, _ => return Ok(a) };
            let pos = self.pos(); self.nx(); let b = self.prod()?; a = Expr::Bin(op, Box::new(a), Box::new(b), pos);
        }
    }
    fn prod(&mut self) -> R<Expr> {
        let mut a = self.unary()?;
        loop {
            let op = match self.pk() { Tok::P("*") => Bin::Mul, Tok::P("/") => Bin::Div, _ => return Ok(a) };
            let pos = self.pos(); self.nx(); let b = self.unary()?; a = Expr::Bin(op, Box::new(a), Box::new(b), pos);
        }
    }
    fn unary(&mut self) -> R<Expr> {
        if self.is_p("-") { let pos = self.pos(); self.nx(); self.nest()?; let e = self.unary()?; self.depth -= 1; return Ok(Expr::Neg(Box::new(e), pos)); }
        if self.is_kw("not") { let pos = self.pos(); self.nx(); self.nest()?; let e = self.unary()?; self.depth -= 1; return Ok(Expr::Not(Box::new(e), pos)); }
        self.postfix()
    }
    /// A call's arguments: positional ones, then named ones (`?N := value`).
    fn args(&mut self, close: &'static str) -> R<Args> {
        let (mut v, mut named) = (Vec::new(), Vec::new());
        if !self.is_p(close) {
            loop {
                if self.is_p("?") { self.nx(); let n = self.name()?; self.eat_p(":=")?; named.push((n, self.expr()?)); }
                else if named.is_empty() { v.push(self.expr()?); }
                else { return self.err("\"?\""); }
                if self.is_p(",") { self.nx(); } else { break; }
            }
        }
        self.eat_p(close)?;
        Ok((v, named))
    }
    fn postfix(&mut self) -> R<Expr> {
        let mut e = self.atom()?;
        loop {
            let pos = self.pos();
            if self.is_p(".") {
                self.nx(); let n = self.key()?;
                // .Length is always the length; a field named Length is read with ["Length"]
                if n == "Length" { e = Expr::Length(Box::new(e), pos); continue; }
                // .Await() waits for a task; it always has its ()
                if n == "Await" { self.eat_p("(")?; self.eat_p(")")?; e = Expr::Await(Box::new(e), pos); continue; }
                e = match e { Expr::At(r, mut s, p) => { s.push(Seg::Lit(n)); Expr::At(r, s, p) } x => Expr::Field(Box::new(x), n, pos) };
            } else if self.is_p("[") {
                // `f[...]` straight after a name is a call; after anything else it is an index. `M.F[...]` is read as a
                // call to module M's F; when M isn't a module it is the index it looks like (see `module`).
                if let Expr::Name(..) = e { break; }
                if let Some((q, at)) = qualified(&e) {
                    self.nx();
                    let (mut a, k) = self.args("]")?;
                    e = if a.len() == 1 && k.is_empty() { Expr::Index(Box::new(e), Box::new(a.remove(0)), pos) } else { Expr::Call(q, a, k, true, at) };
                    continue;
                }
                self.nx(); let i = self.expr()?; self.eat_p("]")?;
                e = match e { Expr::At(r, mut s, p) => { s.push(Seg::Ex(i)); Expr::At(r, s, p) } x => Expr::Index(Box::new(x), Box::new(i), pos) };
            } else if self.is_p("?") {
                self.nx(); e = Expr::Query(Box::new(e), pos);
            } else if self.is_p("(") {
                // `f(...)` straight after a name is a call; `M.F(...)` is a call to module M's F unless it is `X.Y(0)`, a
                // tuple's item; after anything else it reads a tuple's item
                if let Expr::Name(..) = e { break; }
                let item = matches!((self.t.get(self.i + 1).map(|x| &x.t), self.t.get(self.i + 2).map(|x| &x.t)), (Some(Tok::Int(_)), Some(Tok::P(")"))));
                if let (Some((q, at)), false) = (qualified(&e), item) { self.nx(); let (a, k) = self.args(")")?; e = Expr::Call(q, a, k, false, at); continue; }
                self.nx();
                let i = match self.pk() { Tok::Int(n) if (0..1_000_000_000).contains(n) => *n as usize, _ => return self.err("an int from 0") };
                self.nx(); self.eat_p(")")?;
                e = Expr::TupleGet(Box::new(e), i, pos);
            } else if self.is_p("{") && qualified(&e).is_some() {
                // `M.T{F := v}`: a struct of module M
                let (q, at) = qualified(&e).unwrap_or_default();
                e = self.construct(q, at)?;
            } else { break; }
        }
        Ok(e)
    }
    /// `X : List`, `I -> X : List` or `I := From..To`
    fn generator(&mut self) -> R<Gen> {
        let a = self.name()?;
        if self.is_p("->") {
            self.nx(); let var = self.name()?; self.eat_p(":")?; let list = self.expr()?;
            return Ok(Gen::Each { index: Some(a), var, list: Box::new(list) });
        }
        if self.is_p(":=") {
            self.nx(); let from = self.sum()?;
            if !self.is_p("..") { return self.err("\"..\""); }
            self.nx(); let to = self.sum()?;
            return Ok(Gen::Range { var: a, from: Box::new(from), to: Box::new(to) });
        }
        if !self.is_p(":") { return self.err("\":\", \"->\" or \":=\""); }
        self.nx();
        let list = self.expr()?;
        Ok(Gen::Each { index: None, var: a, list: Box::new(list) })
    }

    /// Text with `{...}` parts: each part is lexed and parsed where it sits in the line.
    fn interp(&mut self, parts: Vec<TPart>, pos: Pos) -> R<Expr> {
        self.nest()?;
        let mut v = Vec::new();
        for p in parts {
            match p {
                TPart::Lit(s) => v.push(IPart::Lit(s)),
                TPart::Code(code, at) => {
                    let mut q = P::new(lex_at(&code, at), self.depth);
                    let e = q.expr()?;
                    q.skip_nl();
                    if !matches!(q.pk(), Tok::Eof) { return q.err("\"}\" after the value put into text"); }
                    v.push(IPart::Ex(e));
                }
            }
        }
        self.depth -= 1;
        Ok(Expr::Interp(v, pos))
    }

    fn atom(&mut self) -> R<Expr> {
        let pos = self.pos();
        match self.pk().clone() {
            Tok::Int(n) => { self.nx(); Ok(Expr::Int(n)) }
            Tok::Float(n) => { self.nx(); Ok(Expr::Float(n)) }
            Tok::Str(s) => { self.nx(); Ok(Expr::Str(s)) }
            Tok::Tmpl(parts) => { self.nx(); self.interp(parts, pos) }
            Tok::Kw("true") => { self.nx(); Ok(Expr::Bool(true)) }
            Tok::Kw("false") => { self.nx(); Ok(Expr::Bool(false)) }
            Tok::P("(") => {
                self.nx();
                let e = self.expr()?;
                if !self.is_p(",") { self.eat_p(")")?; return Ok(e); }
                let mut v = vec![e];
                while self.is_p(",") { self.nx(); v.push(self.expr()?); }
                self.eat_p(")")?;
                Ok(Expr::Tuple(v, pos))
            }
            Tok::Kw("option") => { self.nx(); Ok(Expr::Opt(self.body()?, pos)) }
            Tok::Kw("block") => { self.nx(); Ok(Expr::Block(self.body()?)) }
            Tok::Kw("loop") => { self.nx(); Ok(Expr::Loop(self.body()?, pos)) }
            Tok::Kw("spawn") => { self.nx(); Ok(Expr::Spawn(self.body()?, pos)) }
            Tok::Kw("sync") => { self.nx(); Ok(Expr::Conc(Conc::Sync, self.body()?, pos)) }
            Tok::Kw("race") => { self.nx(); Ok(Expr::Conc(Conc::Race, self.body()?, pos)) }
            Tok::Kw("rush") => { self.nx(); Ok(Expr::Conc(Conc::Rush, self.body()?, pos)) }
            Tok::Kw("branch") => { self.nx(); Ok(Expr::Branch(self.body()?, pos)) }
            Tok::Kw("case") => self.case_form(pos),
            Tok::Kw("map") => self.map_form(pos),
            Tok::Kw("array") => self.array_form(pos),
            Tok::P("{") => Ok(Expr::Block(self.block()?)),
            Tok::Kw("Atlas") => { self.nx(); self.eat_p(".")?; let r = self.key()?; Ok(Expr::At(r, Vec::new(), pos)) }
            Tok::Name(n) => {
                self.nx();
                if self.is_p("(") { self.nx(); let (a, k) = self.args(")")?; return Ok(Expr::Call(n, a, k, false, pos)); }
                if self.is_p("[") { self.nx(); let (a, k) = self.args("]")?; return Ok(Expr::Call(n, a, k, true, pos)); }
                if self.is_p("{") { return self.construct(n, pos); }
                Ok(Expr::Name(n, pos))
            }
            Tok::Kw("if") => self.if_form(pos),
            Tok::Kw("for") | Tok::Kw("first") => self.for_form(pos),
            _ => self.err("a value"),
        }
    }
}

impl P {
    #[inline(never)]
    fn case_form(&mut self, pos: Pos) -> R<Expr> {
        self.nx();
        self.eat_p("(")?;
        let x = self.expr()?;
        self.eat_p(")")?;
        let arms = if self.is_p(":") { self.lines(|p, _| p.arm())? }
        else if self.is_p("{") {
            self.nest()?;
            self.nx();
            let mut v = Vec::new();
            loop {
                while matches!(self.pk(), Tok::Nl) || self.is_p(",") { self.nx(); }
                if self.is_p("}") { self.nx(); break; }
                v.push(self.arm()?);
                if !(matches!(self.pk(), Tok::Nl) || self.is_p(",") || self.is_p("}")) { return self.err("\",\", a new line or \"}\""); }
            }
            self.depth -= 1;
            v
        } else { return self.err("\"{\" or \":\""); };
        Ok(Expr::Case(Box::new(x), arms, pos))
    }
    #[inline(never)]
    fn map_form(&mut self, pos: Pos) -> R<Expr> {
        self.nx();
        if !self.is_p("{") { return self.err("\"{\" after map"); }
        self.nx(); self.skip_nl();
        let mut v = Vec::new();
        while !self.is_p("}") {
            let k = self.expr()?;
            self.eat_p("=>")?;
            let x = self.expr()?; self.skip_nl();
            v.push((k, x));
            if self.is_p(",") { self.nx(); self.skip_nl(); } else if !self.is_p("}") { return self.err("\",\" or \"}\""); }
        }
        self.nx();
        Ok(Expr::Map(v, pos))
    }
    #[inline(never)]
    fn array_form(&mut self, _pos: Pos) -> R<Expr> {
        self.nx();
        if !self.is_p("{") { return self.err("\"{\" after array"); }
        self.nx(); self.skip_nl();
        let mut v = Vec::new();
        while !self.is_p("}") {
            v.push(self.expr()?); self.skip_nl();
            if self.is_p(",") { self.nx(); self.skip_nl(); } else if !self.is_p("}") { return self.err("\",\" or \"}\""); }
        }
        self.nx();
        Ok(Expr::List(v))
    }
    #[inline(never)]
    fn if_form(&mut self, pos: Pos) -> R<Expr> {
        self.nx();
        let head = self.indent(pos.line);
        self.ifs.push(head);
        let r = self.if_arms(pos, head);
        self.ifs.pop();
        r
    }
    #[inline(never)]
    fn if_arms(&mut self, pos: Pos, head: u32) -> R<Expr> {
        let (mut arms, mut els) = (Vec::new(), None);
        loop {
            // `(c, d)` then a body, or `then` and one statement; or `:`, one condition a line, and `then`
            let (c, b, plain) = if self.is_p(":") {
                let c = self.lines(|p, _| p.stmt())?;
                self.lined_up("then", head)?;
                (c, self.body()?, false)
            } else {
                self.eat_p("(")?; let c = self.conds(")")?; self.eat_p(")")?;
                if self.is_kw("then") {
                    self.nx();
                    if self.is_p("{") || self.is_p(":") || self.is_p(".") { (c, self.body()?, false) } else { (c, vec![self.stmt()?], true) }
                } else { (c, self.body()?, false) }
            };
            arms.push((c, b));
            // `else` may start the next line, lined up with the if
            let save = self.i; self.skip_nl();
            if !self.is_kw("else") { self.i = save; break; }
            // an else lined up with an if further out is that if's (language 13: before, it was refused)
            let outer = self.ifs.len().saturating_sub(1);
            if self.starts_line() && self.pos().col < head && self.ifs[..outer].contains(&self.pos().col) { self.i = save; break; }
            if self.starts_line() && self.pos().col != head { return Err((self.pos(), "else isn't lined up with its if".into())); }
            self.nx();
            if self.is_kw("if") { self.nx(); continue; }
            els = Some(if self.is_p("{") || self.is_p(":") || self.is_p(".") { self.body()? }
                else if plain { vec![self.stmt()?] }
                else { return self.err("\"{\", \":\", \".\" or if"); });
            break;
        }
        Ok(Expr::If(arms, els, pos))
    }
    #[inline(never)]
    fn for_form(&mut self, pos: Pos) -> R<Expr> {
        let first = self.is_kw("first");
        self.nx();
        let head = self.indent(pos.line);
        let (g, filters) = if self.is_p(":") {
            // `for:`, the generator and then each filter on its own line, and `do`
            let (mut g, mut filters) = (None, Vec::new());
            self.lines(|p, k| { if k == 0 { g = Some(p.generator()?); } else { filters.push(p.stmt()?); } Ok(()) })?;
            self.lined_up("do", head)?;
            match g { Some(g) => (g, filters), None => return self.err("a generator") }
        } else {
            if !self.is_p("(") { return self.err("\"(\" or \":\""); }
            self.nx();
            let g = self.generator()?;
            let mut filters = Vec::new();
            if self.is_p(",") { self.nx(); self.skip_nl(); filters = self.conds(")")?; }
            self.eat_p(")")?;
            (g, filters)
        };
        let body = self.body()?;
        Ok(if first { Expr::First(g, filters, body, pos) } else { Expr::For(g, filters, body, pos) })
    }
}

impl P {
    /// `name{F := v, G := w}` (fields separated by commas or new lines)
    fn construct(&mut self, name: String, pos: Pos) -> R<Expr> {
        self.nest()?;
        self.eat_p("{")?;
        let mut v = Vec::new();
        loop {
            while matches!(self.pk(), Tok::Nl) || self.is_p(",") { self.nx(); }
            if self.is_p("}") { self.nx(); break; }
            let p = self.pos();
            let f = self.key()?;
            self.eat_p(":=")?;
            let e = self.expr()?;
            v.push((f, e, p));
            if !(matches!(self.pk(), Tok::Nl) || self.is_p(",") || self.is_p("}")) { return self.err("\",\", a new line or \"}\""); }
        }
        self.depth -= 1;
        Ok(Expr::Construct(name, v, pos))
    }
}

/// What a `set` changes, read from its target: `Atlas.a.b[K]`, or a var `X` with `.field` and `[index]` parts; `?` goes
/// into a full option (language 13).
fn lpath(e: Expr) -> Option<(Root, Vec<Seg>)> {
    match e {
        Expr::At(r, mut s, _) => { s.insert(0, Seg::Lit(r)); Some((Root::Atlas, s)) }
        Expr::Name(n, _) => Some((Root::Local(n), Vec::new())),
        // `X[I]` on a name parses as a bracket call
        Expr::Call(n, mut a, k, true, _) if a.len() == 1 && k.is_empty() => Some((Root::Local(n), vec![Seg::Ex(a.remove(0))])),
        // on the Atlas, `.f` and `[K]` are part of the place itself until a `?` (language 13)
        Expr::Field(a, f, _) => { let (r, mut s) = lpath(*a)?; if matches!(r, Root::Atlas) && !s.iter().any(|z| matches!(z, Seg::Opt)) { return None; } s.push(Seg::Lit(f)); Some((r, s)) }
        Expr::Index(a, i, _) => { let (r, mut s) = lpath(*a)?; if matches!(r, Root::Atlas) && !s.iter().any(|z| matches!(z, Seg::Opt)) { return None; } s.push(Seg::Ex(*i)); Some((r, s)) }
        Expr::Query(a, _) => { let (r, mut s) = lpath(*a)?; s.push(Seg::Opt); Some((r, s)) }
        _ => None,
    }
}
