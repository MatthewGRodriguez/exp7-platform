//! Lexer. Newlines end statements, except inside ( ) and [ ], where they are spaces. A line's indent is spaces only. `#` starts a line comment and
//! `<# ... #>` is a block comment, which may sit inside a line or span lines and nests (blanked out before parsing, see
//! `blank_comments`). Text in double quotes may hold `{Expr}`, whose value is put into the text (interpolation).
//! A character the language doesn't know becomes a `Bad` token, so the parser fails only the declaration it is in.

#[derive(Clone, Debug, PartialEq)]
pub enum Tok {
    /// a whole number with no `.`: an int (64 bits)
    Int(i64),
    /// a number with a `.`: a float
    Float(f64),
    /// text with nothing to put in
    Str(String),
    /// text with `{Expr}` parts
    Tmpl(Vec<TPart>),
    Name(String),
    Kw(&'static str),
    P(&'static str),
    Nl,
    Bad(String),
    Eof,
}

#[derive(Clone, Debug, PartialEq)]
pub enum TPart { Lit(String), Code(String, Pos) }

#[derive(Clone, Copy, Debug, PartialEq, Default)]
pub struct Pos { pub line: u32, pub col: u32 }

#[derive(Clone, Debug)]
pub struct T { pub t: Tok, pub pos: Pos }

pub const KEYWORDS: &[&str] = &["if", "else", "for", "first", "array", "map", "option", "var", "set", "Atlas", "and", "or", "not", "true", "false",
    "struct", "enum", "then", "do", "case", "loop", "break", "return", "block", "defer", "spawn", "sync", "race", "rush", "branch",
    "module", "using"];
/// longest first, so `<>` is read before `<` and `..` before `.`
const PUNCT: &[&str] = &[":=", "+=", "-=", "*=", "/=", "=>", "<=", ">=", "<>", "->", "..", "+", "-", "*", "/", "(", ")", "[", "]", "{", "}", ",", ";", ":", "=", "<", ">", "@", ".", "?"];

/// Text nested inside `{...}` inside text is bounded like every other nesting.
const MAX_TEXT_NEST: u32 = 16;

/// Replaces every `<# ... #>` block comment (nested ones included) with spaces, keeping the newlines, so lines and
/// columns stay where they were. Text in quotes and `#` line comments are skipped over. A `<#` with no closing `#>` is
/// left as it is; the lexer then reports it for the declaration it is in, and only that declaration is left out.
pub fn blank_comments(src: &str) -> String {
    let b = src.as_bytes();
    let mut out = b.to_vec();
    let mut i = 0usize;
    while i < b.len() {
        match b[i] {
            b'"' => { i = skip_text(b, i, 0).unwrap_or_else(|| line_end(b, i)); }
            b'<' if b.get(i + 1) == Some(&b'#') => {
                match comment_end(b, i) {
                    Some(end) => { for c in &mut out[i..end] { if *c != b'\n' { *c = b' '; } } i = end; }
                    None => i = line_end(b, i),
                }
            }
            b'#' => i = line_end(b, i),
            _ => i += 1,
        }
    }
    // only ASCII bytes were replaced (by spaces), so the text is still UTF-8
    String::from_utf8(out).unwrap_or_else(|_| src.to_string())
}

fn line_end(b: &[u8], mut i: usize) -> usize { while i < b.len() && b[i] != b'\n' { i += 1; } i }

/// `i` is at a `<#`; returns the index just after its matching `#>`.
fn comment_end(b: &[u8], mut i: usize) -> Option<usize> {
    let mut depth = 0u32;
    while i < b.len() {
        if b[i] == b'<' && b.get(i + 1) == Some(&b'#') { depth += 1; i += 2; continue; }
        if b[i] == b'#' && b.get(i + 1) == Some(&b'>') { depth -= 1; i += 2; if depth == 0 { return Some(i); } continue; }
        i += 1;
    }
    None
}

/// `i` is at an opening `"`; returns the index just after the closing one, stepping over escapes and `{...}` parts
/// (which may hold text of their own). None when the text doesn't close on its line or nests too deep.
fn skip_text(b: &[u8], mut i: usize, nest: u32) -> Option<usize> {
    if nest > MAX_TEXT_NEST { return None; }
    i += 1;
    while i < b.len() && b[i] != b'\n' {
        match b[i] {
            b'"' => return Some(i + 1),
            b'\\' => i += 2,
            b'{' => i = skip_code(b, i, nest)?,
            _ => i += 1,
        }
    }
    None
}

/// `i` is at the `{` of a part inside text; returns the index just after its matching `}`.
fn skip_code(b: &[u8], mut i: usize, nest: u32) -> Option<usize> {
    let mut depth = 0u32;
    while i < b.len() && b[i] != b'\n' {
        match b[i] {
            b'{' => { depth += 1; i += 1; }
            b'}' => { depth -= 1; i += 1; if depth == 0 { return Some(i); } }
            b'"' => i = skip_text(b, i, nest + 1)?,
            _ => i += 1,
        }
    }
    None
}

/// Lexes `src`, whose first line is line `line0` of the file.
pub fn lex(src: &str, line0: u32) -> Vec<T> { lex_at(src, Pos { line: line0, col: 1 }) }

/// Lexes `src`, which starts at `at` in the file (a part inside text starts partway along its line).
pub fn lex_at(src: &str, at: Pos) -> Vec<T> {
    let b = src.as_bytes();
    let (mut i, mut line, mut ls) = (0usize, at.line, 0usize);
    let col0 = |line: u32| if line == at.line { at.col - 1 } else { 0 };
    let mut out: Vec<T> = Vec::new();
    let mut open: Vec<u8> = Vec::new();
    while i < b.len() {
        let c = b[i];
        let pos = Pos { line, col: (src[ls..i].chars().count() + 1) as u32 + col0(line) };
        if c == b'\n' {
            if !matches!(open.last(), Some(b'(') | Some(b'[')) { out.push(T { t: Tok::Nl, pos }); }
            i += 1; line += 1; ls = i; continue;
        }
        // a line's indent shapes its block (`:` blocks), so it is spaces only: a tab there would make its width a guess
        if c == b'\t' && src[ls..i].bytes().all(|x| x == b' ' || x == b'\t') {
            out.push(T { t: Tok::Bad("a tab in a line's indent".into()), pos });
            i += 1; continue;
        }
        if c == b' ' || c == b'\t' || c == b'\r' { i += 1; continue; }
        if c == b'<' && b.get(i + 1) == Some(&b'#') {
            // blank_comments removed every closed block comment, so this one never closes
            out.push(T { t: Tok::Bad("a <# comment with no closing #>".into()), pos });
            i = line_end(b, i); continue;
        }
        if c == b'#' { i = line_end(b, i); continue; }
        if c.is_ascii_digit() {
            let s = i;
            while i < b.len() && b[i].is_ascii_digit() { i += 1; }
            let float = i + 1 < b.len() && b[i] == b'.' && b[i + 1].is_ascii_digit();
            if float { i += 1; while i < b.len() && b[i].is_ascii_digit() { i += 1; } }
            let w = &src[s..i];
            let t = if float {
                match w.parse::<f64>() { Ok(n) if n.is_finite() => Tok::Float(n), _ => Tok::Bad(format!("number {} is too large", w)) }
            } else {
                match w.parse::<i64>() { Ok(n) => Tok::Int(n), _ => Tok::Bad(format!("number {} is too large for an int", w)) }
            };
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
            let (t, end) = text(src, i, pos);
            out.push(T { t, pos }); i = end; continue;
        }
        if let Some(p) = PUNCT.iter().find(|p| src[i..].starts_with(**p)) {
            match *p { "(" => open.push(b'('), "[" => open.push(b'['), "{" => open.push(b'{'), ")" | "]" | "}" => { open.pop(); } _ => {} }
            out.push(T { t: Tok::P(p), pos }); i += p.len(); continue;
        }
        let ch = src[i..].chars().next().unwrap_or('\u{fffd}');
        out.push(T { t: Tok::Bad(format!("unexpected character {:?}", ch)), pos });
        i += ch.len_utf8();
    }
    let pos = Pos { line, col: (src[ls..].chars().count() + 1) as u32 + col0(line) };
    out.push(T { t: Tok::Nl, pos });
    out.push(T { t: Tok::Eof, pos });
    out
}

/// Reads the text starting at the `"` at `i` (at `pos`). Returns the token and the index after it; a bad text
/// becomes one `Bad` token that runs to the end of the line.
fn text(src: &str, mut i: usize, pos: Pos) -> (Tok, usize) {
    let b = src.as_bytes();
    let start = i;
    let bad = |m: &str| (Tok::Bad(m.to_string()), line_end(b, start));
    i += 1;
    let mut parts: Vec<TPart> = Vec::new();
    let mut s = String::new();
    loop {
        if i >= b.len() || b[i] == b'\n' { return bad("text has no closing quote"); }
        let ch = src[i..].chars().next().unwrap_or('\u{fffd}');
        match ch {
            '"' => { i += 1; break; }
            '\\' => {
                let e = match b.get(i + 1) {
                    Some(b'"') => '"', Some(b'\\') => '\\', Some(b'n') => '\n', Some(b't') => '\t', Some(b'r') => '\r',
                    Some(b'\'') => '\'', Some(b'{') => '{', Some(b'}') => '}', Some(b'<') => '<', Some(b'>') => '>',
                    Some(b'&') => '&', Some(b'#') => '#', Some(b'~') => '~',
                    _ => return bad("unknown escape in text"),
                };
                s.push(e); i += 2;
            }
            '}' => return bad("a } in text is written \\}"),
            '<' if b.get(i + 1) == Some(&b'#') => return bad("<# in text starts a comment in Verse; write \\<# to keep it as text"),
            '{' => {
                let end = match skip_code(b, i, 0) { Some(e) => e, None => return bad("a { in text has no closing } on its line (write \\{ for a brace)") };
                let code = &src[i + 1..end - 1];
                if code.trim().is_empty() { return bad("an empty {} in text; write \\{\\} for braces"); }
                if !s.is_empty() { parts.push(TPart::Lit(std::mem::take(&mut s))); }
                let col = pos.col + src[start..i + 1].chars().count() as u32;
                parts.push(TPart::Code(code.to_string(), Pos { line: pos.line, col }));
                i = end;
            }
            _ => { s.push(ch); i += ch.len_utf8(); }
        }
    }
    if parts.is_empty() { return (Tok::Str(s), i); }
    if !s.is_empty() { parts.push(TPart::Lit(s)); }
    (Tok::Tmpl(parts), i)
}
