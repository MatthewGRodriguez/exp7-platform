//! Values and JSON. A value is what a circuit computes or reads from the atlas. JSON null is kept as `Null` so that
//! reading it fails (a missing value stays missing); `Unit` is the value of a statement that gives none and is never
//! written out. No dependencies: a small JSON reader and writer, bounded in depth.

use std::collections::BTreeMap;
use std::rc::Rc;

/// A record keeps its keys in the order they came, with an index so a key is found in log time however large it is.
/// Its keys and values are shared (`Rc`) between the copies of it, so a copy costs nothing; a change to one copy first
/// makes it its own (`Rc::make_mut`), so each copy still behaves as a value of its own (Exp7 1.8.244).
#[derive(Clone, Debug, Default)]
pub struct Rec(Rc<RecIn>);

#[derive(Clone, Debug, Default)]
struct RecIn { kv: Vec<(String, Val)>, idx: BTreeMap<String, usize> }

impl Rec {
    pub fn new() -> Self { Rec::default() }
    pub fn get(&self, k: &str) -> Option<&Val> { self.0.idx.get(k).map(|i| &self.0.kv[*i].1) }
    pub fn get_mut(&mut self, k: &str) -> Option<&mut Val> {
        let i = *self.0.idx.get(k)?;
        Some(&mut Rc::make_mut(&mut self.0).kv[i].1)
    }
    /// sets k, keeping its place when it is there already
    pub fn insert(&mut self, k: String, v: Val) {
        let r = Rc::make_mut(&mut self.0);
        match r.idx.get(&k) { Some(i) => r.kv[*i].1 = v, None => { r.idx.insert(k.clone(), r.kv.len()); r.kv.push((k, v)); } }
    }
    /// takes k out (an empty option field, phase O1); the others keep their order
    pub fn remove(&mut self, k: &str) -> Option<Val> {
        if !self.0.idx.contains_key(k) { return None; }
        let r = Rc::make_mut(&mut self.0);
        let i = r.idx.remove(k)?;
        let (_, v) = r.kv.remove(i);
        for j in r.idx.values_mut() { if *j > i { *j -= 1; } }
        Some(v)
    }
    /// takes k's value, leaving null in its place (a resident atlas moved out of its request, exp7 1.8.185)
    pub fn take(&mut self, k: &str) -> Option<Val> { self.get_mut(k).map(|v| std::mem::replace(v, Val::Null)) }
    pub fn len(&self) -> usize { self.0.kv.len() }
    pub fn is_empty(&self) -> bool { self.0.kv.is_empty() }
    pub fn iter(&self) -> impl Iterator<Item = &(String, Val)> { self.0.kv.iter() }
}

/// Two records are equal when they hold the same keys with equal values, in any order.
impl PartialEq for Rec {
    fn eq(&self, o: &Rec) -> bool { self.len() == o.len() && self.iter().all(|(k, v)| o.get(k) == Some(v)) }
}

#[derive(Clone, Debug, PartialEq)]
pub enum Val {
    Unit,
    Null,
    Bool(bool),
    /// an int (64 bits); written out only while it is within 2^53, which a JSON reader holds exactly
    Int(i64),
    /// a float; every number read from JSON is one, until it is read as its declared type
    Float(f64),
    /// a rational (numerator, denominator > 0, lowest terms): what dividing two ints gives. Never written out.
    Rat(i64, i64),
    Str(String),
    /// a list; its items are shared (`Rc`) between the copies of it as a record's are, and a change to one copy first
    /// makes it its own (Exp7 1.8.244)
    List(Rc<Vec<Val>>),
    Rec(Rec),
    /// an option holding a value (`option{5}`); the empty option is `false`. Only the language makes one; the atlas
    /// can't hold it.
    Opt(Box<Val>),
    /// `(A, B)`; only the language makes one; the atlas can't hold it.
    Tuple(Vec<Val>),
    /// a task `spawn` started, by its number in the run; only the language makes one; the atlas can't hold it.
    Task(u32),
}

impl Val {
    pub fn kind(&self) -> &'static str {
        match self {
            Val::Unit => "nothing",
            Val::Null => "null",
            Val::Bool(_) => "logic",
            Val::Int(_) => "int",
            Val::Float(_) => "float",
            Val::Rat(..) => "rational",
            Val::Str(_) => "text",
            Val::List(_) => "list",
            Val::Rec(_) => "record",
            Val::Opt(_) => "option",
            Val::Tuple(_) => "tuple",
            Val::Task(_) => "task",
        }
    }
    pub fn get(&self, key: &str) -> Option<&Val> {
        match self {
            Val::Rec(r) => r.get(key),
            Val::List(l) => index_of(key).and_then(|i| l.get(i)),
            _ => None,
        }
    }
    pub fn get_mut(&mut self, key: &str) -> Option<&mut Val> {
        match self {
            Val::Rec(r) => r.get_mut(key),
            Val::List(l) => match index_of(key) { Some(i) if i < l.len() => Rc::make_mut(l).get_mut(i), _ => None },
            _ => None,
        }
    }
}

/// A list value made from its items.
pub fn list(v: Vec<Val>) -> Val { Val::List(Rc::new(v)) }

/// A list index written as a path segment: digits only, no sign, no leading zero.
pub fn index_of(s: &str) -> Option<usize> {
    if s.is_empty() || s.len() > 9 || !s.bytes().all(|b| b.is_ascii_digit()) || (s.len() > 1 && s.starts_with('0')) { return None; }
    s.parse().ok()
}

const MAX_DEPTH: u32 = 256;

pub fn parse(src: &str) -> Option<Val> {
    let mut p = Reader { b: src.as_bytes(), i: 0 };
    let v = p.value(0)?;
    p.ws();
    if p.i == p.b.len() { Some(v) } else { None }
}

struct Reader<'a> { b: &'a [u8], i: usize }

impl<'a> Reader<'a> {
    fn ws(&mut self) { while self.i < self.b.len() && matches!(self.b[self.i], b' ' | b'\t' | b'\n' | b'\r') { self.i += 1; } }
    fn peek(&self) -> Option<u8> { self.b.get(self.i).copied() }
    fn lit(&mut self, s: &[u8]) -> Option<()> {
        if self.b.len() >= self.i + s.len() && &self.b[self.i..self.i + s.len()] == s { self.i += s.len(); Some(()) } else { None }
    }
    fn value(&mut self, depth: u32) -> Option<Val> {
        if depth > MAX_DEPTH { return None; }
        self.ws();
        match self.peek()? {
            b'{' => {
                self.i += 1; let mut kv = Rec::new(); self.ws();
                if self.peek()? == b'}' { self.i += 1; return Some(Val::Rec(kv)); }
                loop {
                    self.ws(); let k = self.string()?; self.ws(); if self.peek()? != b':' { return None; } self.i += 1;
                    let v = self.value(depth + 1)?;
                    // a repeated key keeps its last value, as JSON.parse does
                    kv.insert(k, v);
                    self.ws();
                    match self.peek()? { b',' => self.i += 1, b'}' => { self.i += 1; return Some(Val::Rec(kv)); } _ => return None }
                }
            }
            b'[' => {
                self.i += 1; let mut l = Vec::new(); self.ws();
                if self.peek()? == b']' { self.i += 1; return Some(Val::List(Rc::new(l))); }
                loop {
                    l.push(self.value(depth + 1)?); self.ws();
                    match self.peek()? { b',' => self.i += 1, b']' => { self.i += 1; return Some(Val::List(Rc::new(l))); } _ => return None }
                }
            }
            b'"' => self.string().map(Val::Str),
            b't' => self.lit(b"true").map(|_| Val::Bool(true)),
            b'f' => self.lit(b"false").map(|_| Val::Bool(false)),
            b'n' => self.lit(b"null").map(|_| Val::Null),
            _ => self.number(),
        }
    }
    fn number(&mut self) -> Option<Val> {
        let s = self.i;
        if self.peek() == Some(b'-') { self.i += 1; }
        let d0 = self.i;
        while matches!(self.peek(), Some(b'0'..=b'9')) { self.i += 1; }
        if self.i == d0 { return None; }
        if self.peek() == Some(b'.') { self.i += 1; let f = self.i; while matches!(self.peek(), Some(b'0'..=b'9')) { self.i += 1; } if self.i == f { return None; } }
        if matches!(self.peek(), Some(b'e' | b'E')) {
            self.i += 1; if matches!(self.peek(), Some(b'+' | b'-')) { self.i += 1; }
            let e = self.i; while matches!(self.peek(), Some(b'0'..=b'9')) { self.i += 1; } if self.i == e { return None; }
        }
        let t = core::str::from_utf8(&self.b[s..self.i]).ok()?;
        let n: f64 = t.parse().ok()?;
        if n.is_finite() { Some(Val::Float(n)) } else { None }
    }
    fn hex4(&mut self) -> Option<u32> {
        if self.i + 4 > self.b.len() { return None; }
        let t = core::str::from_utf8(&self.b[self.i..self.i + 4]).ok()?; self.i += 4;
        u32::from_str_radix(t, 16).ok()
    }
    fn string(&mut self) -> Option<String> {
        if self.peek()? != b'"' { return None; }
        self.i += 1; let mut out: Vec<u8> = Vec::new();
        loop {
            let c = self.peek()?; self.i += 1;
            match c {
                b'"' => return String::from_utf8(out).ok(),
                b'\\' => {
                    let e = self.peek()?; self.i += 1;
                    let ch: u32 = match e {
                        b'"' => 0x22, b'\\' => 0x5c, b'/' => 0x2f, b'b' => 8, b'f' => 12, b'n' => 10, b'r' => 13, b't' => 9,
                        b'u' => {
                            let h = self.hex4()?;
                            if (0xD800..0xDC00).contains(&h) {
                                self.lit(b"\\u")?; let l = self.hex4()?;
                                if !(0xDC00..0xE000).contains(&l) { return None; }
                                0x10000 + ((h - 0xD800) << 10) + (l - 0xDC00)
                            } else if (0xDC00..0xE000).contains(&h) { return None; } else { h }
                        }
                        _ => return None,
                    };
                    let mut buf = [0u8; 4]; out.extend_from_slice(char::from_u32(ch)?.encode_utf8(&mut buf).as_bytes());
                }
                c if c < 0x20 => return None,
                c => out.push(c),
            }
        }
    }
}

pub fn write(v: &Val, out: &mut String) {
    match v {
        Val::Unit | Val::Null => out.push_str("null"),
        Val::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
        Val::Int(i) => { use core::fmt::Write; let _ = write!(out, "{}", i); }
        Val::Float(n) => num(*n, out),
        Val::Str(s) => string(s, out),
        Val::List(l) => { out.push('['); for (i, x) in l.iter().enumerate() { if i > 0 { out.push(','); } write(x, out); } out.push(']'); }
        Val::Rec(r) => { out.push('{'); for (i, (k, x)) in r.iter().enumerate() { if i > 0 { out.push(','); } string(k, out); out.push(':'); write(x, out); } out.push('}'); }
        // the evaluator checks every value it writes out (`eval::unsaved`), so these never get here
        Val::Opt(_) | Val::Tuple(_) | Val::Rat(..) | Val::Task(_) => unreachable!("an option, a tuple, a rational or a task written out"),
    }
}

/// Shortest text that reads back as the same number (Rust's Display for f64), -0 written as 0.
pub fn num(n: f64, out: &mut String) {
    use core::fmt::Write;
    if n == 0.0 { out.push('0'); return; }
    let _ = write!(out, "{}", n);
}

pub fn string(s: &str, out: &mut String) {
    use core::fmt::Write;
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""), '\\' => out.push_str("\\\\"), '\n' => out.push_str("\\n"), '\r' => out.push_str("\\r"), '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => { let _ = write!(out, "\\u{:04x}", c as u32); }
            c => out.push(c),
        }
    }
    out.push('"');
}

pub fn to_string(v: &Val) -> String { let mut s = String::new(); write(v, &mut s); s }
