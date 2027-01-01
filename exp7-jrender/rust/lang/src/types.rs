//! Types, as Verse has them (phase V4). Every value has a type known when the circuit loads:
//!
//! - `int` (64 bits; going past it is a fault), `float`, `rational` (what dividing two ints gives), `logic`, `string`;
//! - `[]t` a list, `[string]t` a map (text keys only), `?t` an option, `tuple(a, b)` a tuple;
//! - a struct (`name := struct{F:t, ...}`) or an enum (`name := enum{A, B}`) declared in the circuit;
//! - `void`, the result of a function that gives nothing (a handler);
//! - `task(t)`, a task `spawn` started, whose `Await()` gives a `t` (phase V6).
//!
//! The Atlas has the shape of the struct named `atlas`. Values cross the JSON boundary (the Atlas, a request's arguments)
//! only as their declared type: `from_json` reads JSON as a type, and a value that doesn't fit isn't there.
//!
//! Option fields (phase O1, language 10): a struct's field may be an option, `F:?t`, as in Verse. Saved, an empty option
//! is a missing key and a full one is its value: `{}` and `{"F": 5}` for `struct{F:?int}`. A key that is there and
//! doesn't fit `t` (null included) doesn't fit, as any field: there is no upgrade and no default. Only a struct's own
//! field may be an option when saved: a list, a map or another option can't hold one, since JSON has no place for an
//! empty item.

use crate::json::Val;

#[derive(Clone, Debug, PartialEq)]
pub enum Ty {
    Int,
    Float,
    Rat,
    Logic,
    Str,
    Void,
    List(Box<Ty>),
    /// `[string]t`
    Map(Box<Ty>),
    Opt(Box<Ty>),
    Tuple(Vec<Ty>),
    /// a struct or an enum declared in the circuit
    Named(String),
    /// `task(t)`: what `spawn` gives
    Task(Box<Ty>),
    /// the item type of `array{}` and the value type of `map{}`: fits every type
    Empty,
    /// the type of `false`: fits `logic` and every option (`false` is the empty option)
    False,
}

/// Built-in type names; a struct or enum can't take one.
pub const TYPE_NAMES: &[&str] = &["int", "float", "rational", "logic", "string", "void", "tuple", "task", "char", "any", "comparable", "type"];

impl Ty {
    pub fn show(&self) -> String {
        match self {
            Ty::Int => "int".into(), Ty::Float => "float".into(), Ty::Rat => "rational".into(), Ty::Logic => "logic".into(),
            Ty::Str => "string".into(), Ty::Void => "void".into(),
            Ty::List(t) => format!("[]{}", t.show()),
            Ty::Map(t) => format!("[string]{}", t.show()),
            Ty::Opt(t) => format!("?{}", t.show()),
            Ty::Tuple(l) => format!("tuple({})", l.iter().map(|t| t.show()).collect::<Vec<_>>().join(", ")),
            Ty::Named(n) => n.clone(),
            Ty::Task(t) => format!("task({})", t.show()),
            Ty::Empty => "an empty value".into(),
            Ty::False => "false".into(),
        }
    }
}

/// A value of type `a` may be used where `b` is wanted.
pub fn fits(a: &Ty, b: &Ty) -> bool {
    match (a, b) {
        (Ty::Empty, _) => true,
        (Ty::False, Ty::Logic) | (Ty::False, Ty::Opt(_)) | (Ty::False, Ty::False) => true,
        (Ty::List(x), Ty::List(y)) | (Ty::Map(x), Ty::Map(y)) | (Ty::Opt(x), Ty::Opt(y)) | (Ty::Task(x), Ty::Task(y)) => fits(x, y),
        (Ty::Tuple(x), Ty::Tuple(y)) => x.len() == y.len() && x.iter().zip(y).all(|(p, q)| fits(p, q)),
        _ => a == b,
    }
}

/// The type both may be used as (the larger one), or None.
pub fn join(a: &Ty, b: &Ty) -> Option<Ty> {
    if fits(a, b) { return Some(b.clone()); }
    if fits(b, a) { return Some(a.clone()); }
    match (a, b) {
        (Ty::List(x), Ty::List(y)) => join(x, y).map(|t| Ty::List(Box::new(t))),
        (Ty::Map(x), Ty::Map(y)) => join(x, y).map(|t| Ty::Map(Box::new(t))),
        (Ty::Opt(x), Ty::Opt(y)) => join(x, y).map(|t| Ty::Opt(Box::new(t))),
        (Ty::Tuple(x), Ty::Tuple(y)) if x.len() == y.len() => x.iter().zip(y).map(|(p, q)| join(p, q)).collect::<Option<Vec<_>>>().map(Ty::Tuple),
        _ => None,
    }
}

/// `false` on its own is a logic value; elsewhere the type stays as it is.
pub fn settle(t: Ty) -> Ty { if t == Ty::False { Ty::Logic } else { t } }

/// The structs and enums a circuit declares.
#[derive(Clone, Debug, Default)]
pub struct Types { pub structs: Vec<(String, Vec<(String, Ty)>)>, pub enums: Vec<(String, Vec<String>)> }

impl Types {
    pub fn fields(&self, n: &str) -> Option<&[(String, Ty)]> { self.structs.iter().find(|s| s.0 == n).map(|s| s.1.as_slice()) }
    pub fn values(&self, n: &str) -> Option<&[String]> { self.enums.iter().find(|s| s.0 == n).map(|s| s.1.as_slice()) }
    pub fn field(&self, n: &str, f: &str) -> Option<&Ty> { self.fields(n)?.iter().find(|x| x.0 == f).map(|x| &x.1) }

    /// The first part of `t` that JSON can't carry (the Atlas, a request's arguments, a score's value), if any.
    pub fn unsaved(&self, t: &Ty, depth: u32) -> Option<String> { self.unsaved_in(t, depth, &mut Vec::new()) }
    /// `unsaved`, with the structs already looked at: a struct that holds itself (through a list, a map or an option)
    /// is looked at once.
    fn unsaved_in(&self, t: &Ty, depth: u32, seen: &mut Vec<String>) -> Option<String> {
        if depth > 64 { return Some("a type nested too deep".into()); }
        match t {
            Ty::Rat | Ty::Opt(_) | Ty::Tuple(_) | Ty::Void | Ty::Empty | Ty::False | Ty::Task(_) => Some(t.show()),
            Ty::List(x) | Ty::Map(x) => self.unsaved_in(x, depth + 1, seen),
            Ty::Named(n) if seen.contains(n) => None,
            Ty::Named(n) => match self.fields(n) {
                // an option field is saved as its value, or as a missing key when empty
                Some(f) => { seen.push(n.clone()); f.iter().find_map(|(_, x)| match x {
                    Ty::Opt(y) if matches!(**y, Ty::Opt(_)) => Some(x.show()),
                    Ty::Opt(y) => self.unsaved_in(y, depth + 1, seen),
                    _ => self.unsaved_in(x, depth + 1, seen),
                }) }
                None => None,
            },
            _ => None,
        }
    }

    /// Every part of the JSON value `v` is read as type `t` (language 13): it fits, no map entry is left out for not
    /// fitting, and no record has a key its struct doesn't name. A set doesn't write over a place that holds more than
    /// this, since the circuit can't read what it would lose.
    pub fn covers(&self, v: &Val, t: &Ty, depth: u32) -> bool {
        if depth > 256 { return false; }
        match (t, v) {
            (Ty::Opt(x), y) => self.covers(y, x, depth + 1),
            (Ty::List(x), Val::List(l)) => l.iter().all(|y| self.covers(y, x, depth + 1)),
            (Ty::Map(x), Val::Rec(r)) => r.iter().all(|(_, y)| self.covers(y, x, depth + 1)),
            (Ty::Named(n), Val::Rec(r)) => match self.fields(n) {
                Some(fields) => r.iter().all(|(k, y)| match fields.iter().find(|f| f.0 == *k) { Some((_, x)) => self.covers(y, x, depth + 1), None => false })
                    && fields.iter().all(|(f, x)| matches!(x, Ty::Opt(_)) || r.get(f).is_some()),
                None => false,
            },
            _ => self.from_json(v, t, depth).is_some(),
        }
    }

    /// Reads a JSON value as type `t`. None when it doesn't fit. An entry of a map that doesn't fit is left out of the
    /// map, as if it weren't there; a list with an item that doesn't fit, or a struct with a field missing or wrong,
    /// doesn't fit as a whole. Extra keys in a record read as a struct are not part of it.
    pub fn from_json(&self, v: &Val, t: &Ty, depth: u32) -> Option<Val> {
        if depth > 256 { return None; }
        match (t, v) {
            (Ty::Int, Val::Int(i)) => Some(Val::Int(*i)),
            (Ty::Int, Val::Float(x)) if x.fract() == 0.0 && x.abs() <= crate::eval::MAX_WHOLE => Some(Val::Int(*x as i64)),
            (Ty::Float, Val::Float(x)) => Some(Val::Float(*x)),
            (Ty::Logic, Val::Bool(b)) => Some(Val::Bool(*b)),
            (Ty::Str, Val::Str(s)) => Some(Val::Str(s.clone())),
            (Ty::List(x), Val::List(l)) => l.iter().map(|y| self.from_json(y, x, depth + 1)).collect::<Option<Vec<_>>>().map(crate::json::list),
            (Ty::Map(x), Val::Rec(r)) => {
                let mut out = crate::json::Rec::new();
                for (k, y) in r.iter() { if let Some(z) = self.from_json(y, x, depth + 1) { out.insert(k.clone(), z); } }
                Some(Val::Rec(out))
            }
            (Ty::Named(n), Val::Str(s)) => match self.values(n) { Some(vals) if vals.contains(s) => Some(Val::Str(s.clone())), _ => None },
            (Ty::Named(n), Val::Rec(r)) => {
                let fields = self.fields(n)?;
                let mut out = crate::json::Rec::new();
                for (f, x) in fields {
                    match (x, r.get(f)) {
                        // an option field: a missing key is the empty option
                        (Ty::Opt(_), None) => { out.insert(f.clone(), Val::Bool(false)); }
                        (_, None) => return None,
                        (_, Some(y)) => { out.insert(f.clone(), self.from_json(y, x, depth + 1)?); }
                    }
                }
                Some(Val::Rec(out))
            }
            // a full option field's value (an empty one is a missing key, which never gets here)
            (Ty::Opt(x), y) => self.from_json(y, x, depth + 1).map(|z| Val::Opt(Box::new(z))),
            _ => None,
        }
    }

    /// `saved`, or the value as it is when it doesn't fit (the caller's check then refuses it).
    pub fn saved_or(&self, v: Val, t: &Ty) -> Val { self.saved(&v, t, 0).unwrap_or(v) }

    /// A value as JSON carries it for type `t`: each option field of a struct becomes its value, or no key when it is
    /// empty. None when the value doesn't fit `t`; the caller then writes nothing.
    pub fn saved(&self, v: &Val, t: &Ty, depth: u32) -> Option<Val> {
        if depth > 256 { return None; }
        match (t, v) {
            (Ty::List(x), Val::List(l)) => l.iter().map(|y| self.saved(y, x, depth + 1)).collect::<Option<Vec<_>>>().map(crate::json::list),
            (Ty::Map(x), Val::Rec(r)) => {
                let mut out = crate::json::Rec::new();
                for (k, y) in r.iter() { out.insert(k.clone(), self.saved(y, x, depth + 1)?); }
                Some(Val::Rec(out))
            }
            (Ty::Named(n), Val::Rec(r)) => {
                let fields = self.fields(n)?;
                let mut out = crate::json::Rec::new();
                for (f, x) in fields {
                    match (x, r.get(f)?) {
                        (Ty::Opt(_), Val::Bool(false)) => {}
                        (Ty::Opt(y), Val::Opt(z)) => { out.insert(f.clone(), self.saved(z, y, depth + 1)?); }
                        (Ty::Opt(_), _) => return None,
                        (_, z) => { out.insert(f.clone(), self.saved(z, x, depth + 1)?); }
                    }
                }
                Some(Val::Rec(out))
            }
            (Ty::Opt(_), _) => None,
            _ => Some(v.clone()),
        }
    }

    /// The type of the place in the Atlas at `path` (keys as written in the path), or None.
    pub fn path_ty(&self, path: &[String]) -> Option<Ty> {
        let mut t = Ty::Named("atlas".into());
        for k in path {
            // a full option is saved as its value, so a key below one reads inside it (language 13)
            while let Ty::Opt(x) = t { t = *x; }
            t = match &t {
                Ty::Named(n) => self.field(n, k)?.clone(),
                Ty::Map(x) | Ty::List(x) => (**x).clone(),
                _ => return None,
            };
        }
        Some(t)
    }
}
