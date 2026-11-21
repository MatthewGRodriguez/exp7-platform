//! The circuit language's own tests: cargo test (in rust/lang). Fixtures are made-up data.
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
on paid(bill, amount) when amount > 0 {
  delta @joys.cash.value -= amount
  add @items[bill].notes "paid"
}

on pick(alt, opt) {
  @alts[alt].opts[opt]
  not @alts[alt].opts[opt].unavail?
  ref @alts[alt].pick = opt
}

on tick when @clock.on?, not @clock.paused? {
  j := @clock.joy
  delta @joys[j].value += 1
}
"#;

#[test]
fn doc_examples() {
    assert_eq!(run(DOC, "paid", r#"{"bill":"i7","amount":12}"#), vec![r#"delta joys/cash/value -12; add items/i7/notes "paid""#]);
    assert_eq!(run(DOC, "paid", r#"{"bill":"i7","amount":0}"#), vec!["skipped FALSE"]);
    assert_eq!(run(DOC, "pick", r#"{"alt":"car","opt":"lease"}"#), vec![r#"ref alts/car/pick "lease""#]);
    // an option that isn't there, or one ruled out: the rule fails and proposes nothing
    assert_eq!(run(DOC, "pick", r#"{"alt":"car","opt":"plane"}"#), vec!["failed MISSING"]);
    assert_eq!(run(DOC, "pick", r#"{"alt":"car","opt":"bike"}"#), vec!["failed NOT"]);
    assert_eq!(run(DOC, "tick", "{}"), vec!["delta joys/fun/value 1"]);
    assert_eq!(run(DOC, "nobody", "{}"), Vec::<String>::new());
}

#[test]
fn a_failed_rule_keeps_nothing_and_the_others_carry_on() {
    let src = r#"
on paid(bill) {
  delta @joys.cash.value -= 5
  add @items[bill].notes "paid"
  @items[bill].amount > 0
}
on paid(bill) {
  set @items[bill].name = "Paid"
}
"#;
    // i8 has no amount: the first rule fails after two ops and keeps neither; the second still runs
    assert_eq!(run(src, "paid", r#"{"bill":"i8"}"#), vec!["failed MISSING", r#"set items/i8/name "Paid""#]);
    assert_eq!(run(src, "paid", r#"{"bill":"i7"}"#)[0], r#"delta joys/cash/value -5; add items/i7/notes "paid""#);
}

#[test]
fn if_conditions_roll_back_their_writes() {
    let src = r#"
on go {
  if (set @joys.fun.value = 50, @joys.cash.value > 1000) {
    set @items.i7.name = "rich"
  } else if (set @joys.fun.value = 7, @joys.cash.value > 10) {
    set @items.i7.name = "fine"
  }
  delta @joys.fun.value += 1
}
"#;
    // the first condition's write is dropped when its comparison fails; the second's is kept and seen by the delta
    assert_eq!(run(src, "go", "{}"), vec![r#"set joys/fun/value 7; set items/i7/name "fine"; delta joys/fun/value 1"#]);
}

#[test]
fn reads_see_this_rules_writes() {
    let src = "on go {\n  set @joys.cash.value = 1\n  x := @joys.cash.value\n  set @items.i7.amount = x + 1\n  add @items.i7.notes \"a\"\n  remove @items.i7.notes \"a\"\n  y := @items.i7\n  len(y.notes) == 0\n}\n";
    assert_eq!(run(src, "go", "{}"), vec![r#"set joys/cash/value 1; set items/i7/amount 2; add items/i7/notes "a"; remove items/i7/notes "a""#]);
}

#[test]
fn for_filters_or_and_not() {
    let src = r#"
fn named(id) <decides> = { x := @items[id]; str[x.name] }
score names = for (id : keys(@items), n := named[id], n != "Gym") { n }
score pick_or = @items.i9.name or @items.i8.name
score amounts = for (id : keys(@items), a := num[@items[id].amount]) { a }
score never = not @clock.on?
"#;
    let c = load(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = atlas(); let e = j("{}");
    assert_eq!(score(&c, "names", &e, &a), Ok(j(r#"["Rent"]"#)));
    assert_eq!(score(&c, "pick_or", &e, &a), Ok(Val::Str("Gym".into())));
    assert_eq!(score(&c, "amounts", &e, &a), Ok(j("[12]")));
    assert_eq!(score(&c, "never", &e, &a).map_err(|f| f.code), Err("NOT"));
}

#[test]
fn failable_steps_only_inside_failure_contexts() {
    let src = r#"
fn half(x) = x / 2
fn ratio(a, b) = a / b
fn bad_read(id) = @items[id].name
fn ok_read(id) = if (n := @items[id].name) { n } else { "" }
fn safe(id) <decides> = @items[id].name
fn calls_wrong(id) = safe(id)
fn calls_right(id) = if (n := safe[id]) { n } else { "" }
score s = ratio(1, 2)
"#;
    let c = load(src);
    let bad: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(bad, vec![("ratio", "FAILABLE_OUTSIDE"), ("bad_read", "FAILABLE_OUTSIDE"), ("calls_wrong", "CALL_BRACKETS"), ("s", "CALLS_LEFT_OUT")]);
    let kept: Vec<&str> = c.decls.iter().map(|d| d.name()).collect();
    assert_eq!(kept, vec!["half", "ok_read", "safe", "calls_right"]);
}

#[test]
fn ops_only_in_rules_and_names_once() {
    let c = load("fn f(x) = { set @a = x }\nscore f = 1\nscore min = 2\nscore g(a, a) = 1\non e when set @a = 1 { }\non e2(x) { x := 1 }\n");
    let bad: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(bad, vec![("f", "OP_OUTSIDE"), ("f", "NAME_TAKEN"), ("min", "NAME_TAKEN"), ("g", "NAME_TAKEN"), ("e", "OP_IN_WHEN"), ("e2", "NAME_TAKEN")]);
}

#[test]
fn a_mistake_leaves_out_only_its_declaration() {
    let src = "score a = 1 +\nscore b = 2\n  oops\non ok {\n  set @joys.fun.value = 1\n}\non broken {\n  set @x = $\n}\n   stray\nscore c = \"unclosed\n";
    let c = load(src);
    let kept: Vec<&str> = c.decls.iter().map(|d| d.name()).collect();
    assert_eq!(kept, vec!["ok"]);
    let bad: Vec<(u32, &str)> = c.invalid.iter().map(|b| (b.pos.line, b.name.as_str())).collect();
    // line 10 is indented, so it belongs to `broken` above it, which is left out already
    assert_eq!(bad, vec![(1, "a"), (3, "b"), (8, "broken"), (11, "c")]);
    assert!(c.invalid.iter().all(|b| b.code == "PARSE"));
    // indented lines and a stray } with no declaration above them are reported; what follows loads
    let c = load("  x := 1
}
score ok = 1
");
    assert_eq!(c.invalid.iter().map(|b| (b.pos.line, b.code)).collect::<Vec<_>>(), vec![(1, "PARSE")]);
    assert_eq!(c.decls.len(), 1);
}

#[test]
fn faults_fail_the_whole_rule_but_not_its_neighbours() {
    let src = "on e {\n  x := if (\"a\" + 1 > 0) { 1 } else { 2 }\n}\non e {\n  set @joys.fun.value = 4\n}\n";
    // a type fault isn't a decision: the if doesn't take its else, the rule fails; the next rule runs
    assert_eq!(run(src, "e", "{}"), vec!["failed TYPE", "set joys/fun/value 4"]);
    assert_eq!(run("on e(a) { set @x = a }\n", "e", "{}"), vec!["failed ARG_MISSING"]);
}

#[test]
fn bounds_end_every_evaluation() {
    let c = load("fn loop(n) <decides> = loop[n + 1]\nscore s = loop[0]\nfn spin(n) = for (x : [1,2,3,4,5,6,7,8,9,10]) { for (y : [1,2,3,4,5,6,7,8,9,10]) { for (z : [1,2,3,4,5,6,7,8,9,10]) { for (w : [1,2,3,4,5,6,7,8,9,10]) { for (v : [1,2,3,4,5,6,7,8,9,10]) { v } } } } }\nscore t = spin(1)\n");
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let (a, e) = (atlas(), j("{}"));
    let f = score(&c, "s", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let f = score(&c, "t", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let deep = format!("score d = {}1{}\n", "(".repeat(200), ")".repeat(200));
    assert_eq!(load(&deep).invalid[0].code, "PARSE");
}

#[test]
fn missing_stays_missing() {
    // null in the atlas is missing; nothing fills it in
    let c = load("score s(id) = @items[id].amount\nscore t = len(@items.i8.notes)\n");
    let a = j(r#"{"items":{"i7":{"amount":null},"i8":{"notes":["x"]}}}"#);
    assert_eq!(score(&c, "s", &j(r#"{"id":"i7"}"#), &a).unwrap_err().code, "MISSING");
    assert_eq!(score(&c, "s", &j(r#"{"id":"i9"}"#), &a).unwrap_err().code, "MISSING");
    assert_eq!(score(&c, "t", &j("{}"), &a), Ok(Val::Num(1.0)));
    // writing under a parent that isn't there fails; nothing is created on the way
    assert_eq!(run("on e { set @items.i9.name = \"x\" }\n", "e", "{}"), vec!["failed MISSING"]);
    assert_eq!(run("on e { set @items.i7.extra = 1 }\n", "e", "{}"), vec!["set items/i7/extra 1"]);
    assert_eq!(run("on e { set @list[3] = 1 }\n", "e", "{}"), vec!["failed MISSING"]);
    assert_eq!(run("on e { set @list[2] = 9 }\n", "e", "{}"), vec!["set list/2 9"]);
}

#[test]
fn arithmetic_and_comparison() {
    let c = load("score a = 7 / 2\nscore b = 1 / 0\nscore c = \"a\" + \"b\"\nscore d = (3 > 2) + 1\nscore e = -(2 * 3) + clamp01(4) + round(2.5) + abs(-1)\nscore f = text(0.1 + 0.2)\n");
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let (a, e) = (atlas(), j("{}"));
    assert_eq!(score(&c, "a", &e, &a), Ok(Val::Num(3.5)));
    assert_eq!(score(&c, "b", &e, &a).unwrap_err().code, "DIV_ZERO");
    assert_eq!(score(&c, "c", &e, &a), Ok(Val::Str("ab".into())));
    assert_eq!(score(&c, "d", &e, &a), Ok(Val::Num(4.0)));
    assert_eq!(score(&c, "e", &e, &a), Ok(Val::Num(-1.0)));
    assert_eq!(score(&c, "f", &e, &a), Ok(Val::Str("0.30000000000000004".into())));
}

#[test]
fn json_requests() {
    let a = handle(r#"{"op":"check","src":"score s = 1\nfn f(x) <decides> = x > 1\nfn g(x) = x > 1\n"}"#);
    assert_eq!(a, r#"{"result":"done","decls":[{"kind":"score","name":"s","line":1,"params":[],"decides":true},{"kind":"fn","name":"f","line":2,"params":["x"],"decides":true}],"invalid":[{"code":"FAILABLE_OUTSIDE","kind":"fn","name":"g","line":3,"col":13,"detail":"a comparison can fail, so it belongs inside a failure context (if, for, when, a rule, a score or a <decides> function)"}]}"#);
    let f = handle(r#"{"op":"fire","src":"on e(x) when x > 1 {\n  set @a = x\n}\n","event":"e","args":{"x":2},"atlas":{"a":0}}"#);
    assert_eq!(f, r#"{"result":"done","invalid":[],"rules":[{"line":1,"result":"done","ops":[{"op":"set","path":"a","value":2}]}]}"#);
    let s = handle(r#"{"op":"score","src":"score s(x) = x * 2\n","name":"s","args":{"x":21},"atlas":{}}"#);
    assert_eq!(s, r#"{"result":"done","value":42}"#);
    let u = handle(r#"{"op":"score","src":"","name":"s","args":{},"atlas":{}}"#);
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
    let c = load("score broken = @a +\nscore uses = broken[] + 1\nscore fine = 2\n");
    let codes: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(codes, vec![("broken", "PARSE"), ("uses", "CALLS_LEFT_OUT")]);
    assert_eq!(c.decls.len(), 1);
}
