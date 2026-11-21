//! Lexer. Newlines end statements, except inside ( ) and [ ], where they are spaces. `#` starts a comment.
//! A character the language doesn't know becomes a `Bad` token, so the parser fails only the declaration it is in.

#[derive(Clone, Debug, PartialEq)]
pub enum Tok {
    Num(f64),
    Str(String),
    Name(String),
    Kw(&'static str),
    P(&'static str),
    Nl,
    Bad(String),
    Eof,
}

#[derive(Clone, Copy, Debug, PartialEq, Default)]
pub struct Pos { pub line: u32, pub col: u32 }

#[derive(Clone, Debug)]
pub struct T { pub t: Tok, pub pos: Pos }

pub const KEYWORDS: &[&str] = &["score", "on", "fn", "when", "if", "else", "for", "set", "ref", "delta", "add", "remove", "and", "or", "not", "true", "false"];
const PUNCT: &[&str] = &[":=", "+=", "-=", "==", "!=", "<=", ">=", "+", "-", "*", "/", "(", ")", "[", "]", "{", "}", ",", ";", ":", "=", "<", ">", "@", ".", "?"];

/// Lexes `src`, whose first line is line `line0` of the file.
pub fn lex(src: &str, line0: u32) -> Vec<T> {
    let b = src.as_bytes();
    let (mut i, mut line, mut ls) = (0usize, line0, 0usize);
    let mut out: Vec<T> = Vec::new();
    let mut open: Vec<u8> = Vec::new();
    while i < b.len() {
        let c = b[i];
        let pos = Pos { line, col: (src[ls..i].chars().count() + 1) as u32 };
        if c == b'\n' {
            if !matches!(open.last(), Some(b'(') | Some(b'[')) { out.push(T { t: Tok::Nl, pos }); }
            i += 1; line += 1; ls = i; continue;
        }
        if c == b' ' || c == b'\t' || c == b'\r' { i += 1; continue; }
        if c == b'#' { while i < b.len() && b[i] != b'\n' { i += 1; } continue; }
        if c.is_ascii_digit() {
            let s = i;
            while i < b.len() && b[i].is_ascii_digit() { i += 1; }
            if i + 1 < b.len() && b[i] == b'.' && b[i + 1].is_ascii_digit() { i += 1; while i < b.len() && b[i].is_ascii_digit() { i += 1; } }
            let t = match src[s..i].parse::<f64>() { Ok(n) if n.is_finite() => Tok::Num(n), _ => Tok::Bad(format!("number {} is too large", &src[s..i])) };
            out.push(T { t, pos }); continue;
        }
        if c.is_ascii_alphabetic() || c == b'_' {
            let s = i;
            while i < b.len() && (b[i].is_ascii_alphanumeric() || b[i] == b'_') { i += 1; }
            let w = &src[s..i];
            let t = match KEYWORDS.iter().find(|k| **k == w) { Some(k) => Tok::Kw(k), None => Tok::Name(w.to_string()) };
            out.push(T { t, pos }); continue;
        }
        if c == b'"' {
            i += 1; let mut s = String::new(); let mut bad: Option<String> = None;
            loop {
                if i >= b.len() || b[i] == b'\n' { bad = Some("text has no closing quote".into()); break; }
                let ch = src[i..].chars().next().unwrap_or('\u{fffd}');
                if ch == '"' { i += 1; break; }
                if ch == '\\' {
                    i += 1;
                    match b.get(i) {
                        Some(b'"') => s.push('"'), Some(b'\\') => s.push('\\'), Some(b'n') => s.push('\n'), Some(b't') => s.push('\t'),
                        _ => { bad = Some("unknown escape in text".into()); }
                    }
                    i += 1; continue;
                }
                s.push(ch); i += ch.len_utf8();
            }
            out.push(T { t: match bad { Some(m) => Tok::Bad(m), None => Tok::Str(s) }, pos }); continue;
        }
        if let Some(p) = PUNCT.iter().find(|p| src[i..].starts_with(**p)) {
            match *p { "(" => open.push(b'('), "[" => open.push(b'['), "{" => open.push(b'{'), ")" | "]" | "}" => { open.pop(); } _ => {} }
            out.push(T { t: Tok::P(p), pos }); i += p.len(); continue;
        }
        let ch = src[i..].chars().next().unwrap_or('\u{fffd}');
        out.push(T { t: Tok::Bad(format!("unexpected character {:?}", ch)), pos });
        i += ch.len_utf8();
    }
    let pos = Pos { line, col: (src[ls..].chars().count() + 1) as u32 };
    out.push(T { t: Tok::Nl, pos });
    out.push(T { t: Tok::Eof, pos });
    out
}
