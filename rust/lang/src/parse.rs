//! Parser. A circuit file is a list of declarations, each starting at the first column of a line with `score`, `fn` or
//! `on`; its other lines are indented (a closing `}` may sit in the first column). Each declaration is cut out and
//! parsed on its own, so a mistake in one is reported for that one and the rest of the file still loads.
//!
//! Operator precedence follows Verse, tightest first: `.` `[ ]` `?` (postfix); `-` and `not` (prefix); `*` `/`;
//! `+` `-`; comparisons `=` `<>` `<` `<=` `>` `>=` (one at a time); `and`; `or`. So `not A = B` is `(not A) = B`, which
//! the checker refuses; write `not (A = B)`.

use crate::lex::{blank_comments, lex, lex_at, Pos, TPart, Tok, T};

#[derive(Clone, Debug)]
pub enum Seg { Lit(String), Ex(Expr) }

/// A part of text with `{...}` in it.
#[derive(Clone, Debug)]
pub enum IPart { Lit(String), Ex(Expr) }

/// What a `for` or `first` goes through.
#[derive(Clone, Debug)]
pub enum Gen {
    /// `X : List` or `I -> X : List`
    Each { index: Option<String>, var: String, list: Box<Expr> },
    /// `I := From..To`, whole numbers, both ends included
    Range { var: String, from: Box<Expr>, to: Box<Expr> },
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Bin { Add, Sub, Mul, Div }

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Cmp { Eq, Ne, Lt, Le, Gt, Ge }

#[derive(Clone, Debug)]
pub enum Expr {
    Num(f64),
    Str(String),
    Bool(bool),
    Name(String, Pos),
    /// `@root.a[b]`: a read of the atlas at a path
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
    /// `f(a)` (brackets false) or `f[a]` (brackets true): a call, or for `x[i]` on a local, an index
    Call(String, Vec<Expr>, bool, Pos),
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
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum OpKind { Set, Ref, Delta, Add, Remove }

impl OpKind {
    pub fn name(self) -> &'static str {
        match self { OpKind::Set => "set", OpKind::Ref => "ref", OpKind::Delta => "delta", OpKind::Add => "add", OpKind::Remove => "remove" }
    }
}

#[derive(Clone, Debug)]
pub enum Stmt {
    Bind(String, Expr, Pos),
    /// kind, target (an `At` expression), minus (delta -=), value
    Op(OpKind, Expr, bool, Expr, Pos),
    Ex(Expr),
}

#[derive(Clone, Debug)]
pub enum Decl {
    Score { name: String, params: Vec<String>, body: Expr, pos: Pos },
    Fn { name: String, params: Vec<String>, decides: bool, body: Expr, pos: Pos },
    Rule { event: String, params: Vec<String>, when: Vec<Stmt>, body: Vec<Stmt>, pos: Pos },
}

impl Decl {
    pub fn kind(&self) -> &'static str { match self { Decl::Score { .. } => "score", Decl::Fn { .. } => "fn", Decl::Rule { .. } => "on" } }
    pub fn name(&self) -> &str { match self { Decl::Score { name, .. } | Decl::Fn { name, .. } => name, Decl::Rule { event, .. } => event } }
    pub fn pos(&self) -> Pos { match self { Decl::Score { pos, .. } | Decl::Fn { pos, .. } | Decl::Rule { pos, .. } => *pos } }
}

/// A declaration left out: where, why, and what it was if that much could be read.
#[derive(Clone, Debug)]
pub struct Invalid { pub code: &'static str, pub pos: Pos, pub detail: String, pub kind: String, pub name: String }

pub const MAX_NEST: u32 = 64;

/// Splits the file into declarations and parses each one alone.
pub fn parse_file(src: &str) -> (Vec<Decl>, Vec<Invalid>) {
    let src = blank_comments(src);
    let mut decls = Vec::new();
    let mut bad = Vec::new();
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
            let col = (l.len() - l.trim_start().len() + 1) as u32;
            bad.push(Invalid { code: "PARSE", pos: Pos { line: i as u32 + 1, col }, kind: String::new(), name: String::new(),
                detail: if first == Some(b'}') { "a } with no declaration above it".into() } else { "a declaration starts in the first column with score, fn or on".into() } });
            i = j; continue;
        }
        let mut j = i + 1;
        while j < lines.len() && !starts(lines[j]) { j += 1; }
        let chunk = lines[i..j].join("\n");
        let toks = lex(&chunk, i as u32 + 1);
        let mut p = P { t: toks, i: 0, depth: 0 };
        match p.decl() {
            Ok(d) => decls.push(d),
            Err((pos, detail)) => {
                let (kind, name) = head(l);
                bad.push(Invalid { code: "PARSE", pos, detail, kind, name });
            }
        }
        i = j;
    }
    (decls, bad)
}

/// What a declaration's first line says it is, for a report about one that didn't parse.
fn head(l: &str) -> (String, String) {
    let mut w = l.split(|c: char| !(c.is_ascii_alphanumeric() || c == '_')).filter(|s| !s.is_empty());
    let k = w.next().unwrap_or("").to_string();
    let n = w.next().unwrap_or("").to_string();
    if k == "score" || k == "fn" || k == "on" { (k, n) } else { (String::new(), String::new()) }
}

type R<X> = Result<X, (Pos, String)>;

struct P { t: Vec<T>, i: usize, depth: u32 }

fn show(t: &Tok) -> String {
    match t {
        Tok::Num(n) => { let mut s = String::new(); crate::json::num(*n, &mut s); s }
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
    /// a field or atlas key: any name, keywords included (@clock.on)
    fn key(&mut self) -> R<String> { match self.pk().clone() { Tok::Name(n) => { self.nx(); Ok(n) } Tok::Kw(k) => { self.nx(); Ok(k.to_string()) } _ => self.err("a name") } }
    fn skip_nl(&mut self) { while matches!(self.pk(), Tok::Nl) { self.nx(); } }
    fn nest(&mut self) -> R<()> {
        self.depth += 1;
        if self.depth > MAX_NEST { Err((self.pos(), format!("nested more than {} deep", MAX_NEST))) } else { Ok(()) }
    }

    fn params(&mut self) -> R<Vec<String>> {
        let mut v = Vec::new();
        if !self.is_p("(") { return Ok(v); }
        self.nx();
        if !self.is_p(")") { loop { v.push(self.name()?); if self.is_p(",") { self.nx(); } else { break; } } }
        self.eat_p(")")?;
        Ok(v)
    }

    fn decl(&mut self) -> R<Decl> {
        let pos = self.pos();
        let d = match self.pk().clone() {
            Tok::Kw("score") => {
                self.nx(); let name = self.name()?; let params = self.params()?; self.eat_p("=")?; self.skip_nl();
                let body = self.expr()?; Decl::Score { name, params, body, pos }
            }
            Tok::Kw("fn") => {
                self.nx(); let name = self.name()?;
                if !self.is_p("(") { return self.err("\"(\" after the function's name"); }
                let params = self.params()?;
                let mut decides = false;
                if self.is_p("<") {
                    self.nx();
                    match self.nx() { Tok::Name(n) if n == "decides" => {} _ => { self.i -= 1; return self.err("\"decides\""); } }
                    self.eat_p(">")?; decides = true;
                }
                self.eat_p("=")?; self.skip_nl();
                let body = self.expr()?; Decl::Fn { name, params, decides, body, pos }
            }
            Tok::Kw("on") => {
                self.nx(); let event = self.name()?; let params = self.params()?;
                let mut when = Vec::new();
                if self.is_kw("when") { self.nx(); when = self.conds("{")?; }
                let body = self.block()?;
                Decl::Rule { event, params, when, body, pos }
            }
            _ => return self.err("score, fn or on"),
        };
        self.skip_nl();
        if !matches!(self.pk(), Tok::Eof) { return self.err("the end of the declaration"); }
        Ok(d)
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

    fn stmt(&mut self) -> R<Stmt> {
        let pos = self.pos();
        if let Tok::Name(n) = self.pk().clone() {
            if matches!(self.t.get(self.i + 1).map(|t| &t.t), Some(Tok::P(":="))) {
                self.nx(); self.nx(); let e = self.expr()?; return Ok(Stmt::Bind(n, e, pos));
            }
        }
        let kind = match self.pk() {
            Tok::Kw("set") => Some(crate::parse::OpKind::Set), Tok::Kw("ref") => Some(OpKind::Ref), Tok::Kw("delta") => Some(OpKind::Delta),
            Tok::Kw("add") => Some(OpKind::Add), Tok::Kw("remove") => Some(OpKind::Remove), _ => None,
        };
        if let Some(k) = kind {
            self.nx();
            if !self.is_p("@") { return self.err("\"@\" and the atlas path the op writes"); }
            let target = self.postfix()?;
            if !matches!(target, Expr::At(..)) { return Err((pos, "an op writes an atlas path such as @items[id].name".into())); }
            let mut minus = false;
            match k {
                OpKind::Set | OpKind::Ref => self.eat_p("=")?,
                OpKind::Delta => { if self.is_p("+=") { self.nx(); } else if self.is_p("-=") { self.nx(); minus = true; } else { return self.err("\"+=\" or \"-=\""); } }
                OpKind::Add | OpKind::Remove => {}
            }
            let v = self.expr()?;
            return Ok(Stmt::Op(k, target, minus, v, pos));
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
    fn args(&mut self, close: &'static str) -> R<Vec<Expr>> {
        let mut v = Vec::new();
        if !self.is_p(close) { loop { v.push(self.expr()?); if self.is_p(",") { self.nx(); } else { break; } } }
        self.eat_p(close)?;
        Ok(v)
    }
    fn postfix(&mut self) -> R<Expr> {
        let mut e = self.atom()?;
        loop {
            let pos = self.pos();
            if self.is_p(".") {
                self.nx(); let n = self.key()?;
                // .Length is always the length; a field named Length is read with ["Length"]
                if n == "Length" { e = Expr::Length(Box::new(e), pos); continue; }
                e = match e { Expr::At(r, mut s, p) => { s.push(Seg::Lit(n)); Expr::At(r, s, p) } x => Expr::Field(Box::new(x), n, pos) };
            } else if self.is_p("[") {
                // `f[...]` straight after a name is a call; after anything else it is an index
                if let Expr::Name(..) = e { break; }
                self.nx(); let i = self.expr()?; self.eat_p("]")?;
                e = match e { Expr::At(r, mut s, p) => { s.push(Seg::Ex(i)); Expr::At(r, s, p) } x => Expr::Index(Box::new(x), Box::new(i), pos) };
            } else if self.is_p("?") {
                self.nx(); e = Expr::Query(Box::new(e), pos);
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
            if !self.is_p("..") { return self.err("\"..\": a for over numbers is written for (I := From..To)"); }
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
                    let mut q = P { t: lex_at(&code, at), i: 0, depth: self.depth };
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
            Tok::Num(n) => { self.nx(); Ok(Expr::Num(n)) }
            Tok::Str(s) => { self.nx(); Ok(Expr::Str(s)) }
            Tok::Tmpl(parts) => { self.nx(); self.interp(parts, pos) }
            Tok::Kw("true") => { self.nx(); Ok(Expr::Bool(true)) }
            Tok::Kw("false") => { self.nx(); Ok(Expr::Bool(false)) }
            Tok::P("(") => { self.nx(); let e = self.expr()?; self.eat_p(")")?; Ok(e) }
            Tok::P("[") => Err((pos, "a list is written array{A, B}".into())),
            Tok::Kw("array") => {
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
            Tok::P("{") => Ok(Expr::Block(self.block()?)),
            Tok::P("@") => { self.nx(); let r = self.key()?; Ok(Expr::At(r, Vec::new(), pos)) }
            Tok::Name(n) => {
                self.nx();
                if self.is_p("(") { self.nx(); let a = self.args(")")?; return Ok(Expr::Call(n, a, false, pos)); }
                if self.is_p("[") { self.nx(); let a = self.args("]")?; return Ok(Expr::Call(n, a, true, pos)); }
                Ok(Expr::Name(n, pos))
            }
            Tok::Kw("if") => {
                self.nx(); let mut arms = Vec::new(); let mut els = None;
                loop {
                    self.eat_p("(")?; let c = self.conds(")")?; self.eat_p(")")?;
                    let b = self.block()?; arms.push((c, b));
                    // `else` may start the next line
                    let save = self.i; self.skip_nl();
                    if !self.is_kw("else") { self.i = save; break; }
                    self.nx();
                    if self.is_kw("if") { self.nx(); continue; }
                    els = Some(self.block()?); break;
                }
                Ok(Expr::If(arms, els, pos))
            }
            Tok::Kw("for") | Tok::Kw("first") => {
                let first = self.is_kw("first");
                self.nx();
                if !self.is_p("(") { return self.err(if first { "\"(\": first is written first(X : List, Filters) { Body }" } else { "\"(\"" }); }
                self.nx();
                let g = self.generator()?;
                let mut filters = Vec::new();
                if self.is_p(",") { self.nx(); self.skip_nl(); filters = self.conds(")")?; }
                self.eat_p(")")?;
                let body = self.block()?;
                Ok(if first { Expr::First(g, filters, body, pos) } else { Expr::For(g, filters, body, pos) })
            }
            _ => self.err("a value"),
        }
    }
}
