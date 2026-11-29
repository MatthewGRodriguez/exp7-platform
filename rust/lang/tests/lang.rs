//! The circuit language's own tests: cargo test (in rust/lang). Fixtures are made-up data. The tests are Exp7's own,
//! written for this language; none are copied from Verse's.
use exp7_circuit::eval::RuleOut;
use exp7_circuit::json::{self, Val};
use exp7_circuit::{fire, handle, load, score};

fn j(s: &str) -> Val { json::parse(s).expect("fixture JSON") }
fn atlas() -> Val {
    j(r#"{"joys":{"cash":{"value":100},"fun":{"value":3}},
          "items":{"i7":{"name":"Rent","amount":12,"notes":[]},"i8":{"name":"Gym","notes":["old"]}},
          "alts":{"car":{"pick":"used","opts":{"lease":{"unavail":false},"used":{"unavail":false},"bike":{"unavail":true}}}},
          "clock":{"on":true,"paused":false,"joy":"fun"},
          "list":[1,2,3]}"#)
}
fn ops(r: &RuleOut) -> String {
    match r {
        RuleOut::Done(o) => o.iter().map(|o| format!("{} {} {}", o.op, o.path.join("/"), json::to_string(&o.value))).collect::<Vec<_>>().join("; "),
        RuleOut::Skipped(f) => format!("skipped {}", f.code),
        RuleOut::Failed(f) => format!("failed {}", f.code),
    }
}
fn run(src: &str, ev: &str, args: &str) -> Vec<String> {
    let c = load(src);
    assert!(c.invalid.is_empty(), "unexpected invalid: {:?}", c.invalid);
    fire(&c, ev, &j(args), &atlas()).iter().map(|(_, r)| ops(r)).collect()
}

const DOC: &str = r#"
# the examples in docs/circuit-language.md
on Paid(Bill, Amount) when Amount > 0 {
  delta @joys.cash.value -= Amount
  add @items[Bill].notes "paid"
}

on Pick(Alt, Opt) {
  @alts[Alt].opts[Opt]
  not @alts[Alt].opts[Opt].unavail?
  ref @alts[Alt].pick = Opt
}

on Tick when @clock.on?, not @clock.paused? {
  J := @clock.joy
  delta @joys[J].value += 1
}
"#;

#[test]
fn doc_examples() {
    assert_eq!(run(DOC, "Paid", r#"{"Bill":"i7","Amount":12}"#), vec![r#"delta joys/cash/value -12; add items/i7/notes "paid""#]);
    assert_eq!(run(DOC, "Paid", r#"{"Bill":"i7","Amount":0}"#), vec!["skipped FALSE"]);
    assert_eq!(run(DOC, "Pick", r#"{"Alt":"car","Opt":"lease"}"#), vec![r#"ref alts/car/pick "lease""#]);
    // an option that isn't there, or one ruled out: the rule fails and proposes nothing
    assert_eq!(run(DOC, "Pick", r#"{"Alt":"car","Opt":"plane"}"#), vec!["failed MISSING"]);
    assert_eq!(run(DOC, "Pick", r#"{"Alt":"car","Opt":"bike"}"#), vec!["failed NOT"]);
    assert_eq!(run(DOC, "Tick", "{}"), vec!["delta joys/fun/value 1"]);
    assert_eq!(run(DOC, "Nobody", "{}"), Vec::<String>::new());
}

#[test]
fn a_failed_rule_keeps_nothing_and_the_others_carry_on() {
    let src = r#"
on Paid(Bill) {
  delta @joys.cash.value -= 5
  add @items[Bill].notes "paid"
  @items[Bill].amount > 0
}
on Paid(Bill) {
  set @items[Bill].name = "Paid"
}
"#;
    // i8 has no amount: the first rule fails after two ops and keeps neither; the second still runs
    assert_eq!(run(src, "Paid", r#"{"Bill":"i8"}"#), vec!["failed MISSING", r#"set items/i8/name "Paid""#]);
    assert_eq!(run(src, "Paid", r#"{"Bill":"i7"}"#)[0], r#"delta joys/cash/value -5; add items/i7/notes "paid""#);
}

#[test]
fn if_conditions_roll_back_their_writes() {
    let src = r#"
on Go {
  if (set @joys.fun.value = 50, @joys.cash.value > 1000) {
    set @items.i7.name = "rich"
  } else if (set @joys.fun.value = 7, @joys.cash.value > 10) {
    set @items.i7.name = "fine"
  }
  delta @joys.fun.value += 1
}
"#;
    // the first condition's write is dropped when its comparison fails; the second's is kept and seen by the delta
    assert_eq!(run(src, "Go", "{}"), vec![r#"set joys/fun/value 7; set items/i7/name "fine"; delta joys/fun/value 1"#]);
}

#[test]
fn reads_see_this_rules_writes() {
    let src = "on Go {\n  set @joys.cash.value = 1\n  X := @joys.cash.value\n  set @items.i7.amount = X + 1\n  add @items.i7.notes \"a\"\n  remove @items.i7.notes \"a\"\n  Y := @items.i7\n  Y.notes.Length = 0\n}\n";
    assert_eq!(run(src, "Go", "{}"), vec![r#"set joys/cash/value 1; set items/i7/amount 2; add items/i7/notes "a"; remove items/i7/notes "a""#]);
}

#[test]
fn for_filters_or_and_not() {
    let src = r#"
fn Named(Id) <decides> = { X := @items[Id]; AsString[X.name] }
score Names = for (Id : Keys(@items), N := Named[Id], N <> "Gym") { N }
score PickOr = @items.i9.name or @items.i8.name
score Amounts = for (Id : Keys(@items), A := AsNumber[@items[Id].amount]) { A }
score Never = not @clock.on?
"#;
    let c = load(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = atlas(); let e = j("{}");
    assert_eq!(score(&c, "Names", &e, &a), Ok(j(r#"["Rent"]"#)));
    assert_eq!(score(&c, "PickOr", &e, &a), Ok(Val::Str("Gym".into())));
    assert_eq!(score(&c, "Amounts", &e, &a), Ok(j("[12]")));
    assert_eq!(score(&c, "Never", &e, &a).map_err(|f| f.code), Err("NOT"));
}

#[test]
fn failable_steps_only_inside_failure_contexts() {
    let src = r#"
fn Half(X) = X / 2
fn Ratio(A, B) = A / B
fn BadRead(Id) = @items[Id].name
fn OkRead(Id) = if (N := @items[Id].name) { N } else { "" }
fn Safe(Id) <decides> = @items[Id].name
fn CallsWrong(Id) = Safe(Id)
fn CallsRight(Id) = if (N := Safe[Id]) { N } else { "" }
fn FloorOutside(X) = Floor[X]
fn FirstOutside(L) = first(X : L, X > 1) { X }
score S = Ratio(1, 2)
"#;
    let c = load(src);
    let bad: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(bad, vec![("Ratio", "FAILABLE_OUTSIDE"), ("BadRead", "FAILABLE_OUTSIDE"), ("CallsWrong", "CALL_BRACKETS"),
        ("FloorOutside", "FAILABLE_OUTSIDE"), ("FirstOutside", "FAILABLE_OUTSIDE"), ("S", "CALLS_LEFT_OUT")]);
    let kept: Vec<&str> = c.decls.iter().map(|d| d.name()).collect();
    assert_eq!(kept, vec!["Half", "OkRead", "Safe", "CallsRight"]);
}

#[test]
fn ops_only_in_rules_and_names_once() {
    let c = load("fn F(X) = { set @a = X }\nscore F = 1\nscore Min = 2\nscore G(A, A) = 1\non E when set @a = 1 { }\non E2(X) { X := 1 }\n");
    let bad: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(bad, vec![("F", "OP_OUTSIDE"), ("F", "NAME_TAKEN"), ("Min", "NAME_TAKEN"), ("G", "NAME_TAKEN"), ("E", "OP_IN_WHEN"), ("E2", "NAME_TAKEN")]);
}

#[test]
fn a_mistake_leaves_out_only_its_declaration() {
    let src = "score A = 1 +\nscore B = 2\n  oops\non Ok {\n  set @joys.fun.value = 1\n}\non Broken {\n  set @x = $\n}\n   stray\nscore C = \"unclosed\n";
    let c = load(src);
    let kept: Vec<&str> = c.decls.iter().map(|d| d.name()).collect();
    assert_eq!(kept, vec!["Ok"]);
    let bad: Vec<(u32, &str)> = c.invalid.iter().map(|b| (b.pos.line, b.name.as_str())).collect();
    // line 10 is indented, so it belongs to `Broken` above it, which is left out already
    assert_eq!(bad, vec![(1, "A"), (3, "B"), (8, "Broken"), (11, "C")]);
    assert!(c.invalid.iter().all(|b| b.code == "PARSE"));
    // indented lines and a stray } with no declaration above them are reported; what follows loads
    let c = load("  X := 1
}
score Ok = 1
");
    assert_eq!(c.invalid.iter().map(|b| (b.pos.line, b.code)).collect::<Vec<_>>(), vec![(1, "PARSE")]);
    assert_eq!(c.decls.len(), 1);
}

#[test]
fn faults_fail_the_whole_rule_but_not_its_neighbours() {
    let src = "on E {\n  X := if (\"a\" + 1 > 0) { 1 } else { 2 }\n}\non E {\n  set @joys.fun.value = 4\n}\n";
    // a type fault isn't a decision: the if doesn't take its else, the rule fails; the next rule runs
    assert_eq!(run(src, "E", "{}"), vec!["failed TYPE", "set joys/fun/value 4"]);
    assert_eq!(run("on E(A) { set @x = A }\n", "E", "{}"), vec!["failed ARG_MISSING"]);
}

#[test]
fn bounds_end_every_evaluation() {
    let c = load("fn Loop(N) <decides> = Loop[N + 1]\nscore S = Loop[0]\nfn Spin(N) = for (X := 1..10) { for (Y := 1..10) { for (Z := 1..10) { for (W := 1..10) { for (V := 1..10) { V } } } } }\nscore T = Spin(1)\nscore Huge = for (I := 0..1000000) { I }\nscore Empty = for (I := 0..10000000, I < 0) { I }\n");
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let (a, e) = (atlas(), j("{}"));
    let f = score(&c, "S", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let f = score(&c, "T", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    // a range longer than the step bound is refused before it starts, and a long run with nothing in it still counts steps
    let f = score(&c, "Huge", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let f = score(&c, "Empty", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let deep = format!("score D = {}1{}\n", "(".repeat(200), ")".repeat(200));
    assert_eq!(load(&deep).invalid[0].code, "PARSE");
    let deep_text = format!("score D = {}1{}\n", "\"{".repeat(40), "}\"".repeat(40));
    assert_eq!(load(&deep_text).invalid[0].code, "PARSE");
}

#[test]
fn missing_stays_missing() {
    // null in the atlas is missing; nothing fills it in
    let c = load("score S(Id) = @items[Id].amount\nscore T = @items.i8.notes.Length\n");
    let a = j(r#"{"items":{"i7":{"amount":null},"i8":{"notes":["x"]}}}"#);
    assert_eq!(score(&c, "S", &j(r#"{"Id":"i7"}"#), &a).unwrap_err().code, "MISSING");
    assert_eq!(score(&c, "S", &j(r#"{"Id":"i9"}"#), &a).unwrap_err().code, "MISSING");
    assert_eq!(score(&c, "T", &j("{}"), &a), Ok(Val::Num(1.0)));
    // writing under a parent that isn't there fails; nothing is created on the way
    assert_eq!(run("on E { set @items.i9.name = \"x\" }\n", "E", "{}"), vec!["failed MISSING"]);
    assert_eq!(run("on E { set @items.i7.extra = 1 }\n", "E", "{}"), vec!["set items/i7/extra 1"]);
    assert_eq!(run("on E { set @list[3] = 1 }\n", "E", "{}"), vec!["failed MISSING"]);
    assert_eq!(run("on E { set @list[2] = 9 }\n", "E", "{}"), vec!["set list/2 9"]);
}

#[test]
fn arithmetic_and_comparison() {
    let c = load("score A = 7 / 2\nscore B = 1 / 0\nscore C = \"a\" + \"b\"\nscore D = (3 > 2) + 1\nscore E = -(2 * 3) + Clamp01(4) + Abs(-1) + Min(2, 5) + Max(-1, -4)\nscore F = ToString(0.1 + 0.2)\nscore G = 2 = 2\nscore H = 2 <> 2\nscore L = array{1, 2} + array{3}\n");
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let (a, e) = (atlas(), j("{}"));
    assert_eq!(score(&c, "A", &e, &a), Ok(Val::Num(3.5)));
    assert_eq!(score(&c, "B", &e, &a).unwrap_err().code, "DIV_ZERO");
    assert_eq!(score(&c, "C", &e, &a), Ok(Val::Str("ab".into())));
    assert_eq!(score(&c, "D", &e, &a), Ok(Val::Num(4.0)));
    assert_eq!(score(&c, "E", &e, &a), Ok(Val::Num(-3.0)));
    assert_eq!(score(&c, "F", &e, &a), Ok(Val::Str("0.30000000000000004".into())));
    assert_eq!(score(&c, "G", &e, &a), Ok(Val::Num(2.0)));
    assert_eq!(score(&c, "H", &e, &a).unwrap_err().code, "FALSE");
    assert_eq!(score(&c, "L", &e, &a), Ok(j("[1,2,3]")));
}

// ---------- V1: Verse's surface syntax ----------

#[test]
fn old_spellings_fail_to_parse() {
    // no second spelling and no hint: each old form just fails, its declaration is left out, and the rest of the file loads
    let src = "score A = 1 == 1\nscore B = 1 != 2\nscore C = [1, 2]\nscore D = len(@list)\nscore E = min(1, 2)\nscore F = first[@list]\nscore G = text(1)\nscore Ok = 1 = 1\n";
    let c = load(src);
    let bad: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(bad, vec![("A", "PARSE"), ("B", "PARSE"), ("C", "PARSE"), ("D", "UNKNOWN_FUNCTION"), ("E", "UNKNOWN_FUNCTION"), ("F", "PARSE"), ("G", "UNKNOWN_FUNCTION")]);
    let say: Vec<&str> = c.invalid.iter().map(|b| b.detail.as_str()).collect();
    // nothing names the new spelling
    for (d, now) in say.iter().zip(["<>", "<>", "array", "Length", "Min", "first(", "ToString"]) {
        assert!(!d.contains(now) && !d.contains("written") && !d.contains("write"), "{:?}", say);
    }
    assert_eq!(say[3], "there is no function len");
    assert_eq!(c.decls.iter().map(|d| d.name()).collect::<Vec<_>>(), vec!["Ok"]);
}

#[test]
fn not_binds_tighter_than_comparisons() {
    let c = load("score A(X) = not X = 1\nscore B(X) = not (X = 1)\nscore C(X) = not X + 1\nscore D = not @clock.paused?\n");
    let bad: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(bad, vec![("A", "NOT_OPERAND"), ("C", "NOT_OPERAND")]);
    let (a, e) = (atlas(), j("{}"));
    // not succeeds with no value, so a score made of it alone is a fault; its operand succeeding makes not fail
    assert_eq!(score(&c, "B", &j(r#"{"X":2}"#), &a).unwrap_err().code, "TYPE");
    assert_eq!(score(&c, "B", &j(r#"{"X":1}"#), &a).unwrap_err().code, "NOT");
    assert!(score(&c, "D", &e, &a).is_err());
}

#[test]
fn block_comments_inline_nested_and_across_lines() {
    let src = "score A = 2 <# two #> * 3 <# six #>\n<# a note\nscore Gone = 1\n  <# nested #> still the note\n#>\nscore B = \"a\\<#b\"\nscore C = \"<# not a comment\"\nscore D = 1 <# never closed\nscore E = 5\n";
    let c = load(src);
    let (a, e) = (atlas(), j("{}"));
    assert_eq!(score(&c, "A", &e, &a), Ok(Val::Num(6.0)));
    assert_eq!(score(&c, "B", &e, &a), Ok(Val::Str("a<#b".into())));
    // the declaration inside the comment is not there at all; an unclosed comment leaves out only its own declaration
    assert!(c.decls.iter().all(|d| d.name() != "Gone"));
    let bad: Vec<(u32, &str)> = c.invalid.iter().map(|b| (b.pos.line, b.name.as_str())).collect();
    assert_eq!(bad, vec![(7, "C"), (8, "D")]);
    assert_eq!(score(&c, "E", &e, &a), Ok(Val::Num(5.0)));
}

#[test]
fn arrays_length_and_index_for() {
    let src = r#"
score L = array{
  1,
  2, 3,
}
score Empty = array{}
score N = L[].Length
score Text = "héllo".Length
score Count = @items.Length
score Pairs = for (I -> X : array{"a", "b", "c"}, I > 0) { ToString(I) + X }
score Range = for (I := 2..5) { I * 10 }
score Backward = for (I := 5..2) { I }
score Bad = for (I := 0.5..2) { I }
score Last = { L := @list; L[L.Length - 1] }
"#;
    let c = load(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let (a, e) = (atlas(), j("{}"));
    assert_eq!(score(&c, "L", &e, &a), Ok(j("[1,2,3]")));
    assert_eq!(score(&c, "Empty", &e, &a), Ok(j("[]")));
    assert_eq!(score(&c, "N", &e, &a), Ok(Val::Num(3.0)));
    assert_eq!(score(&c, "Text", &e, &a), Ok(Val::Num(5.0)));
    assert_eq!(score(&c, "Count", &e, &a), Ok(Val::Num(2.0)));
    assert_eq!(score(&c, "Pairs", &e, &a), Ok(j(r#"["1b","2c"]"#)));
    assert_eq!(score(&c, "Range", &e, &a), Ok(j("[20,30,40,50]")));
    assert_eq!(score(&c, "Backward", &e, &a), Ok(j("[]")));
    let f = score(&c, "Bad", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("TYPE", true));
    assert_eq!(score(&c, "Last", &e, &a), Ok(Val::Num(3.0)));
}

#[test]
fn first_gives_the_first_item_that_passes_or_fails() {
    let src = r#"
score Big(Min) = first(X : @list, X > Min) { X * 100 }
score Where(Want) = first(I -> X : @list, X = Want) { I }
score Pick = if (N := first(Id : Keys(@items), @items[Id].amount > 5) { @items[Id].name }) { N } else { "none" }
"#;
    let c = load(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = atlas();
    assert_eq!(score(&c, "Big", &j(r#"{"Min":1}"#), &a), Ok(Val::Num(200.0)));
    assert_eq!(score(&c, "Big", &j(r#"{"Min":9}"#), &a).unwrap_err().code, "NONE");
    assert_eq!(score(&c, "Where", &j(r#"{"Want":3}"#), &a), Ok(Val::Num(2.0)));
    assert_eq!(score(&c, "Pick", &j("{}"), &a), Ok(Val::Str("Rent".into())));
}

#[test]
fn floor_ceil_round_int_can_fail_and_round_ties_to_even() {
    let src = "score R(X) = Round[X]\nscore F(X) = Floor[X]\nscore C(X) = Ceil[X]\nscore I(X) = Int[X]\n";
    let c = load(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = atlas();
    let r = |name: &str, x: &str| score(&c, name, &j(&format!(r#"{{"X":{}}}"#, x)), &a);
    for (x, want) in [("0.5", 0.0), ("1.5", 2.0), ("2.5", 2.0), ("-1.5", -2.0), ("-0.5", 0.0), ("1.4", 1.0), ("2.6", 3.0)] {
        assert_eq!(r("R", x), Ok(Val::Num(want)), "Round[{}]", x);
    }
    assert_eq!(r("F", "-1.5"), Ok(Val::Num(-2.0)));
    assert_eq!(r("C", "-1.5"), Ok(Val::Num(-1.0)));
    assert_eq!(r("I", "-1.5"), Ok(Val::Num(-1.0)));
    assert_eq!(r("I", "7.9"), Ok(Val::Num(7.0)));
    // beyond 2^53 a number can't hold every whole number, so the conversion fails rather than give a near one
    assert_eq!(r("F", "1e300").unwrap_err().code, "NUMBER");
    assert_eq!(r("F", "\"7\"").unwrap_err().code, "TYPE");
}

#[test]
fn text_interpolation() {
    let src = r#"
score A(N) = "Score: {N}!"
score B(Name) = "{Name} has {@joys.cash.value + 1} \{cash\}"
score C = "{"inner {1 + 1}"}"
score D(Flag) = "flag {Flag}"
score E = "{@nope}"
"#;
    let c = load(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = atlas();
    assert_eq!(score(&c, "A", &j(r#"{"N":2.5}"#), &a), Ok(Val::Str("Score: 2.5!".into())));
    assert_eq!(score(&c, "B", &j(r#"{"Name":"Ann"}"#), &a), Ok(Val::Str("Ann has 101 {cash}".into())));
    assert_eq!(score(&c, "C", &j("{}"), &a), Ok(Val::Str("inner 2".into())));
    // only numbers and text go into text (as Verse's ToString); a logic value is a fault, not "true"
    let f = score(&c, "D", &j(r#"{"Flag":true}"#), &a).unwrap_err(); assert_eq!((f.code, f.hard), ("TYPE", true));
    // a part that fails makes the text fail; nothing is put in its place
    assert_eq!(score(&c, "E", &j("{}"), &a).unwrap_err().code, "MISSING");
    let bad = load("score A = \"a {} b\"\nscore B = \"a } b\"\nscore C = \"a {1 b\"\nscore D = \"{1 +}\"\nscore Ok = \"\\{\\}\"\n");
    assert_eq!(bad.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect::<Vec<_>>(), vec![("A", "PARSE"), ("B", "PARSE"), ("C", "PARSE"), ("D", "PARSE")]);
    // the reason points into the part, where it sits on the line
    assert_eq!(bad.invalid[3].pos.col, 16);
    assert_eq!(score(&bad, "Ok", &j("{}"), &a), Ok(Val::Str("{}".into())));
}

#[test]
fn json_requests() {
    let a = handle(r#"{"op":"check","src":"score S = 1\nfn F(X) <decides> = X > 1\nfn G(X) = X > 1\n"}"#);
    assert_eq!(a, r#"{"result":"done","decls":[{"kind":"score","name":"S","line":1,"params":[],"decides":true},{"kind":"fn","name":"F","line":2,"params":["X"],"decides":true}],"invalid":[{"code":"FAILABLE_OUTSIDE","kind":"fn","name":"G","line":3,"col":13,"detail":"a comparison can fail, so it belongs inside a failure context (if, for, when, a rule, a score or a <decides> function)"}]}"#);
    let f = handle(r#"{"op":"fire","src":"on E(X) when X > 1 {\n  set @a = X\n}\n","event":"E","args":{"X":2},"atlas":{"a":0}}"#);
    assert_eq!(f, r#"{"result":"done","invalid":[],"rules":[{"line":1,"result":"done","ops":[{"op":"set","path":"a","value":2}]}]}"#);
    let s = handle(r#"{"op":"score","src":"score S(X) = X * 2\n","name":"S","args":{"X":21},"atlas":{}}"#);
    assert_eq!(s, r#"{"result":"done","value":42}"#);
    let u = handle(r#"{"op":"score","src":"","name":"S","args":{},"atlas":{}}"#);
    assert!(u.contains(r#""code":"UNKNOWN_SCORE""#), "{}", u);
    assert!(handle("[").contains(r#""code":"REQUEST""#));
    assert!(handle(r#"{"op":"run","src":""}"#).contains(r#""code":"REQUEST""#));
    // JSON: escapes, unicode, numbers keep their value
    let v = j(r#"{"s":"a\"b\\cé😀","n":[1e3,-0.5,0]}"#);
    assert_eq!(json::to_string(&v), "{\"s\":\"a\\\"b\\\\cé😀\",\"n\":[1000,-0.5,0]}");
    assert!(json::parse("{\"a\":1,}").is_none() && json::parse("[1 2]").is_none() && json::parse("01x").is_none());
}

#[test]
fn calls_to_unparsed_are_left_out() {
    let c = load("score Broken = @a +\nscore Uses = Broken[] + 1\nscore Fine = 2\n");
    let codes: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(codes, vec![("Broken", "PARSE"), ("Uses", "CALLS_LEFT_OUT")]);
    assert_eq!(c.decls.len(), 1);
}
