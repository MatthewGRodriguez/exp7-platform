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
        RuleOut::Failed(f) => format!("failed {}", f.code),
    }
}
fn run(src: &str, ev: &str, args: &str) -> Vec<String> {
    let c = load(src);
    assert!(c.invalid.is_empty(), "unexpected invalid: {:?}", c.invalid);
    fire(&c, ev, &j(args), &atlas()).iter().map(|(_, r)| ops(r)).collect()
}
/// A `<transacts><decides>` handler with this body, subscribed to E.
fn on_e(body: &str) -> String {
    let body: Vec<String> = body.lines().map(|l| format!("  {}", l)).collect();
    format!("H()<transacts><decides> = {{\n{}\n}}\nE.Subscribe(H)\n", body.join("\n"))
}

const DOC: &str = r#"
# the examples in docs/circuit-language.md
Over(X, Limit)<computes><decides> = X > Limit
Left(Joy)<reads><decides> = Atlas.joys[Joy].value - Atlas.joys[Joy].spent
Summary(Joy)<reads><decides> = "{Joy}: {Atlas.joys[Joy].value} left"
Scale(X, ?By)<computes> = X * By
Total(L)<computes> = {
  var T := 0
  for (X : L) { set T += X }
  T
}
Spent()<reads><decides> = for (Name -> Joy : Atlas.joys, Joy.spent > 0) { Name }
Tries(N)<computes> = {
  var T := N
  if (set T += 1, T > 9) { T } else { T }
}

PayBill(Bill, Amount)<transacts><decides> = {
  if (Amount > 0) {
    set Atlas.joys.cash.value -= Amount
    set Atlas.items[Bill].notes += array{"paid"}
  }
}
Paid.Subscribe(PayBill)

PickOption(Alt, Opt)<transacts><decides> = {
  Atlas.alts[Alt].opts[Opt]
  not Atlas.alts[Alt].opts[Opt].unavail?
  set Atlas.alts[Alt].pick = Opt
}
Pick.Subscribe(PickOption)

CountTick()<transacts><decides> = {
  if (Atlas.clock.on?, not Atlas.clock.paused?) {
    J := Atlas.clock.joy
    set Atlas.joys[J].value += 1
  }
}
Tick.Subscribe(CountTick)
"#;

#[test]
fn doc_examples() {
    assert_eq!(run(DOC, "Paid", r#"{"Bill":"i7","Amount":12}"#), vec![r#"delta joys/cash/value -12; add items/i7/notes "paid""#]);
    // the if's condition fails, so the handler works and proposes nothing
    assert_eq!(run(DOC, "Paid", r#"{"Bill":"i7","Amount":0}"#), vec![""]);
    assert_eq!(run(DOC, "Pick", r#"{"Alt":"car","Opt":"lease"}"#), vec![r#"set alts/car/pick "lease""#]);
    // an option that isn't there, or one ruled out: the handler fails and proposes nothing
    assert_eq!(run(DOC, "Pick", r#"{"Alt":"car","Opt":"plane"}"#), vec!["failed MISSING"]);
    assert_eq!(run(DOC, "Pick", r#"{"Alt":"car","Opt":"bike"}"#), vec!["failed NOT"]);
    assert_eq!(run(DOC, "Tick", "{}"), vec!["delta joys/fun/value 1"]);
    assert_eq!(run(DOC, "Nobody", "{}"), Vec::<String>::new());
    assert_eq!(score_of(DOC, "Total", r#"{"L":[1,2,3]}"#), Ok("6".into()));
    assert_eq!(score_of(DOC, "Summary", r#"{"Joy":"fun"}"#), Ok(r#""fun: 3 left""#.into()));
    assert_eq!(score_of(DOC, "Left", r#"{"Joy":"fun"}"#).map_err(|e| e.1), Err("MISSING"));
    assert_eq!(score_of(DOC, "Spent", "{}"), Ok("[]".into()));
    // the rollback example: the condition fails, so T is put back before the else arm reads it
    assert_eq!(score_of(DOC, "Tries", r#"{"N":3}"#), Ok("3".into()));
    assert_eq!(score_of(DOC, "Tries", r#"{"N":9}"#), Ok("10".into()));
}

#[test]
fn a_failed_handler_keeps_nothing_and_the_others_carry_on() {
    let src = r#"
Note(Bill)<transacts><decides> = {
  set Atlas.joys.cash.value -= 5
  set Atlas.items[Bill].notes += array{"paid"}
  Atlas.items[Bill].amount > 0
}
Rename(Bill)<transacts><decides> = {
  set Atlas.items[Bill].name = "Paid"
}
Paid.Subscribe(Note)
Paid.Subscribe(Rename)
"#;
    // i8 has no amount: the first handler fails after two ops and keeps neither; the second still runs
    assert_eq!(run(src, "Paid", r#"{"Bill":"i8"}"#), vec!["failed MISSING", r#"set items/i8/name "Paid""#]);
    assert_eq!(run(src, "Paid", r#"{"Bill":"i7"}"#)[0], r#"delta joys/cash/value -5; add items/i7/notes "paid""#);
}

#[test]
fn if_conditions_roll_back_their_writes() {
    let src = on_e(r#"
  if (set Atlas.joys.fun.value = 50, Atlas.joys.cash.value > 1000) {
    set Atlas.items.i7.name = "rich"
  } else if (set Atlas.joys.fun.value = 7, Atlas.joys.cash.value > 10) {
    set Atlas.items.i7.name = "fine"
  }
  set Atlas.joys.fun.value += 1"#);
    // the first condition's write is dropped when its comparison fails; the second's is kept and seen by the delta
    assert_eq!(run(&src, "E", "{}"), vec![r#"set joys/fun/value 7; set items/i7/name "fine"; delta joys/fun/value 1"#]);
}

#[test]
fn reads_see_this_handlers_writes() {
    let src = on_e("  set Atlas.joys.cash.value = 1\n  X := Atlas.joys.cash.value\n  set Atlas.items.i7.amount = X + 1\n  set Atlas.items.i7.notes += array{\"a\"}\n  set Atlas.items.i7.notes -= array{\"a\"}\n  Y := Atlas.items.i7\n  Y.notes.Length = 0");
    assert_eq!(run(&src, "E", "{}"), vec![r#"set joys/cash/value 1; set items/i7/amount 2; add items/i7/notes "a"; remove items/i7/notes "a""#]);
}

#[test]
fn for_filters_or_and_not() {
    let src = r#"
Named(Id)<reads><decides> = { X := Atlas.items[Id]; AsString[X.name] }
Names()<reads><decides> = for (Id : Keys(Atlas.items), N := Named[Id], N <> "Gym") { N }
PickOr()<reads><decides> = Atlas.items.i9.name or Atlas.items.i8.name
Amounts()<reads><decides> = for (Id : Keys(Atlas.items), A := AsNumber[Atlas.items[Id].amount]) { A }
Never()<reads><decides> = not Atlas.clock.on?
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
Half(X)<computes> = X / 2
Ratio(A, B)<computes> = A / B
BadRead(Id)<reads> = Atlas.items[Id].name
OkRead(Id)<reads> = if (N := Atlas.items[Id].name) { N } else { "" }
Safe(Id)<reads><decides> = Atlas.items[Id].name
CallsWrong(Id)<reads> = Safe(Id)
CallsRight(Id)<reads> = if (N := Safe[Id]) { N } else { "" }
FloorOutside(X)<computes> = Floor[X]
FirstOutside(L)<computes> = first(X : L, X > 1) { X }
S()<reads><decides> = Ratio(1, 2)
"#;
    let c = load(src);
    let bad: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(bad, vec![("Ratio", "FAILABLE_OUTSIDE"), ("BadRead", "FAILABLE_OUTSIDE"), ("CallsWrong", "CALL_BRACKETS"),
        ("FloorOutside", "FAILABLE_OUTSIDE"), ("FirstOutside", "FAILABLE_OUTSIDE"), ("S", "CALLS_LEFT_OUT")]);
    let kept: Vec<&str> = c.decls.iter().map(|d| d.name()).collect();
    assert_eq!(kept, vec!["Half", "OkRead", "Safe", "CallsRight"]);
}

#[test]
fn ops_only_in_transacts_and_names_once() {
    let c = load("F(X)<reads> = { set Atlas.a = X }\nF()<reads><decides> = 1\nMin()<reads><decides> = 2\nG(A, A)<reads><decides> = 1\nK(A, ?A)<computes> = A\nE2(X)<transacts><decides> = { X := 1 }\nBare()<transacts> = { set Atlas.a = 1 }\n");
    let bad: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(bad, vec![("F", "EFFECT"), ("F", "NAME_TAKEN"), ("Min", "NAME_TAKEN"), ("G", "NAME_TAKEN"), ("K", "NAME_TAKEN"), ("E2", "NAME_TAKEN"), ("Bare", "FAILABLE_OUTSIDE")]);
    assert_eq!(c.invalid[0].detail, "F is <reads> and changes the Atlas with set");
    // F1: an op can fail, and a function without <decides> is not a failure context
    assert_eq!(c.invalid[6].detail, "set on the Atlas can fail outside a failure context");
}

#[test]
fn a_mistake_leaves_out_only_its_declaration() {
    let src = "A()<reads><decides> = 1 +\nB()<reads><decides> = 2\n  oops\nOk()<transacts><decides> = {\n  set Atlas.joys.fun.value = 1\n}\nBroken()<transacts><decides> = {\n  set Atlas.x = $\n}\n   stray\nC()<reads><decides> = \"unclosed\n";
    let c = load(src);
    let kept: Vec<&str> = c.decls.iter().map(|d| d.name()).collect();
    assert_eq!(kept, vec!["Ok"]);
    let bad: Vec<(u32, &str)> = c.invalid.iter().map(|b| (b.pos.line, b.name.as_str())).collect();
    // line 10 is indented, so it belongs to `Broken` above it, which is left out already
    assert_eq!(bad, vec![(1, "A"), (3, "B"), (8, "Broken"), (11, "C")]);
    assert!(c.invalid.iter().all(|b| b.code == "PARSE" && b.kind == "function"));
    // indented lines and a stray } with no declaration above them are reported; what follows loads
    let c = load("  X := 1
}
Ok()<reads><decides> = 1
");
    assert_eq!(c.invalid.iter().map(|b| (b.pos.line, b.code)).collect::<Vec<_>>(), vec![(1, "PARSE")]);
    assert_eq!(c.decls.len(), 1);
}

#[test]
fn faults_fail_the_whole_handler_but_not_its_neighbours() {
    let src = "A()<transacts><decides> = {\n  X := if (\"a\" + 1 > 0) { 1 } else { 2 }\n}\nB()<transacts><decides> = {\n  set Atlas.joys.fun.value = 4\n}\nE.Subscribe(A)\nE.Subscribe(B)\n";
    // a type fault isn't a decision: the if doesn't take its else, the handler fails; the next one runs
    assert_eq!(run(src, "E", "{}"), vec!["failed TYPE", "set joys/fun/value 4"]);
    assert_eq!(run("H(A)<transacts><decides> = { set Atlas.x = A }\nE.Subscribe(H)\n", "E", "{}"), vec!["failed ARG_MISSING"]);
}

#[test]
fn bounds_end_every_evaluation() {
    let c = load("Loop(N)<reads><decides> = Loop[N + 1]\nS()<reads><decides> = Loop[0]\nSpin(N)<reads> = for (X := 1..10) { for (Y := 1..10) { for (Z := 1..10) { for (W := 1..10) { for (V := 1..10) { V } } } } }\nT()<reads><decides> = Spin(1)\nHuge()<reads><decides> = for (I := 0..1000000) { I }\nEmpty()<reads><decides> = for (I := 0..10000000, I < 0) { I }\n");
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let (a, e) = (atlas(), j("{}"));
    let f = score(&c, "S", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let f = score(&c, "T", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    // a range longer than the step bound is refused before it starts, and a long run with nothing in it still counts steps
    let f = score(&c, "Huge", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let f = score(&c, "Empty", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let deep = format!("D()<reads><decides> = {}1{}\n", "(".repeat(200), ")".repeat(200));
    assert_eq!(load(&deep).invalid[0].code, "PARSE");
    let deep_text = format!("D()<reads><decides> = {}1{}\n", "\"{".repeat(40), "}\"".repeat(40));
    assert_eq!(load(&deep_text).invalid[0].code, "PARSE");
}

#[test]
fn missing_stays_missing() {
    // null in the atlas is missing; nothing fills it in
    let c = load("S(Id)<reads><decides> = Atlas.items[Id].amount\nT()<reads><decides> = Atlas.items.i8.notes.Length\n");
    let a = j(r#"{"items":{"i7":{"amount":null},"i8":{"notes":["x"]}}}"#);
    assert_eq!(score(&c, "S", &j(r#"{"Id":"i7"}"#), &a).unwrap_err().code, "MISSING");
    assert_eq!(score(&c, "S", &j(r#"{"Id":"i9"}"#), &a).unwrap_err().code, "MISSING");
    assert_eq!(score(&c, "T", &j("{}"), &a), Ok(Val::Num(1.0)));
    // writing under a parent that isn't there fails; nothing is created on the way
    assert_eq!(run(&on_e("set Atlas.items.i9.name = \"x\""), "E", "{}"), vec!["failed MISSING"]);
    assert_eq!(run(&on_e("set Atlas.items.i7.extra = 1"), "E", "{}"), vec!["set items/i7/extra 1"]);
    assert_eq!(run(&on_e("set Atlas.list[3] = 1"), "E", "{}"), vec!["failed MISSING"]);
    assert_eq!(run(&on_e("set Atlas.list[2] = 9"), "E", "{}"), vec!["set list/2 9"]);
}

#[test]
fn arithmetic_and_comparison() {
    let c = load("A()<reads><decides> = 7 / 2\nB()<reads><decides> = 1 / 0\nC()<reads><decides> = \"a\" + \"b\"\nD()<reads><decides> = (3 > 2) + 1\nE()<reads><decides> = -(2 * 3) + Clamp01(4) + Abs(-1) + Min(2, 5) + Max(-1, -4)\nF()<reads><decides> = ToString(0.1 + 0.2)\nG()<reads><decides> = 2 = 2\nH()<reads><decides> = 2 <> 2\nL()<reads><decides> = array{1, 2} + array{3}\n");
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
    let src = "A()<reads><decides> = 1 == 1\nB()<reads><decides> = 1 != 2\nC()<reads><decides> = [1, 2]\nD()<reads><decides> = len(Atlas.list)\nE()<reads><decides> = min(1, 2)\nF()<reads><decides> = first[Atlas.list]\nG()<reads><decides> = text(1)\nOk()<reads><decides> = 1 = 1\n";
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
    let c = load("A(X)<reads><decides> = not X = 1\nB(X)<reads><decides> = not (X = 1)\nC(X)<reads><decides> = not X + 1\nD()<reads><decides> = not Atlas.clock.paused?\n");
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
    let src = "A()<reads><decides> = 2 <# two #> * 3 <# six #>\n<# a note\nGone()<reads><decides> = 1\n  <# nested #> still the note\n#>\nB()<reads><decides> = \"a\\<#b\"\nC()<reads><decides> = \"<# not a comment\"\nD()<reads><decides> = 1 <# never closed\nE()<reads><decides> = 5\n";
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
L()<reads><decides> = array{
  1,
  2, 3,
}
Empty()<reads><decides> = array{}
N()<reads><decides> = L[].Length
Text()<reads><decides> = "héllo".Length
Count()<reads><decides> = Atlas.items.Length
Pairs()<reads><decides> = for (I -> X : array{"a", "b", "c"}, I > 0) { ToString(I) + X }
Range()<reads><decides> = for (I := 2..5) { I * 10 }
Backward()<reads><decides> = for (I := 5..2) { I }
Bad()<reads><decides> = for (I := 0.5..2) { I }
Last()<reads><decides> = { L := Atlas.list; L[L.Length - 1] }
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
Big(Min)<reads><decides> = first(X : Atlas.list, X > Min) { X * 100 }
Where(Want)<reads><decides> = first(I -> X : Atlas.list, X = Want) { I }
Pick()<reads><decides> = if (N := first(Id : Keys(Atlas.items), Atlas.items[Id].amount > 5) { Atlas.items[Id].name }) { N } else { "none" }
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
    let src = "R(X)<reads><decides> = Round[X]\nF(X)<reads><decides> = Floor[X]\nC(X)<reads><decides> = Ceil[X]\nI(X)<reads><decides> = Int[X]\n";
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
A(N)<reads><decides> = "Score: {N}!"
B(Name)<reads><decides> = "{Name} has {Atlas.joys.cash.value + 1} \{cash\}"
C()<reads><decides> = "{"inner {1 + 1}"}"
D(Flag)<reads><decides> = "flag {Flag}"
E()<reads><decides> = "{Atlas.nope}"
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
    let bad = load("A()<reads><decides> = \"a {} b\"\nB()<reads><decides> = \"a } b\"\nC()<reads><decides> = \"a {1 b\"\nD()<reads><decides> = \"{1 +}\"\nOk()<reads><decides> = \"\\{\\}\"\n");
    assert_eq!(bad.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect::<Vec<_>>(), vec![("A", "PARSE"), ("B", "PARSE"), ("C", "PARSE"), ("D", "PARSE")]);
    // the reason points into the part, where it sits on the line
    assert_eq!(bad.invalid[3].pos.col, 28);
    assert_eq!(score(&bad, "Ok", &j("{}"), &a), Ok(Val::Str("{}".into())));
}

#[test]
fn json_requests() {
    let a = handle(r#"{"op":"check","src":"S()<computes> = 1\nF(X, ?Y)<computes><decides> = X > Y\nG(X)<computes> = X > 1\nE.Subscribe(H)\nH()<transacts> = {}\n"}"#);
    assert_eq!(a, r#"{"result":"done","decls":[{"kind":"function","name":"S","line":1,"params":[],"named":[],"effects":["computes"],"decides":false},{"kind":"function","name":"F","line":2,"params":["X"],"named":["Y"],"effects":["computes","decides"],"decides":true},{"kind":"subscribe","name":"E","line":4,"event":"E","handler":"H"},{"kind":"function","name":"H","line":5,"params":[],"named":[],"effects":["transacts"],"decides":false}],"invalid":[{"code":"FAILABLE_OUTSIDE","kind":"function","name":"G","line":3,"col":20,"detail":"a comparison can fail outside a failure context"}]}"#);
    let f = handle(r#"{"op":"fire","src":"H(X)<transacts><decides> = {\n  X > 1\n  set Atlas.a = X\n}\nE.Subscribe(H)\n","event":"E","args":{"X":2},"atlas":{"a":0}}"#);
    assert_eq!(f, r#"{"result":"done","invalid":[],"rules":[{"line":5,"result":"done","ops":[{"op":"set","path":"a","value":2}]}]}"#);
    let f = handle(r#"{"op":"fire","src":"H(X)<transacts><decides> = {\n  X > 1\n  set Atlas.a = X\n}\nE.Subscribe(H)\n","event":"E","args":{"X":0},"atlas":{"a":0}}"#);
    assert!(f.contains(r#""result":"failed","failure":{"code":"FALSE""#) && !f.contains("skipped"), "{}", f);
    let s = handle(r#"{"op":"score","src":"S(X)<reads><decides> = X * 2\n","name":"S","args":{"X":21},"atlas":{}}"#);
    assert_eq!(s, r#"{"result":"done","value":42}"#);
    let u = handle(r#"{"op":"score","src":"","name":"S","args":{},"atlas":{}}"#);
    assert!(u.contains(r#""code":"UNKNOWN_SCORE""#), "{}", u);
    // a <transacts> function isn't run as a score
    let t = handle(r#"{"op":"score","src":"T()<transacts> = 1\n","name":"T","args":{},"atlas":{}}"#);
    assert!(t.contains(r#""code":"UNKNOWN_SCORE""#) && t.contains("T is <transacts>"), "{}", t);
    assert!(handle("[").contains(r#""code":"REQUEST""#));
    assert!(handle(r#"{"op":"run","src":""}"#).contains(r#""code":"REQUEST""#));
    // JSON: escapes, unicode, numbers keep their value
    let v = j(r#"{"s":"a\"b\\cé😀","n":[1e3,-0.5,0]}"#);
    assert_eq!(json::to_string(&v), "{\"s\":\"a\\\"b\\\\cé😀\",\"n\":[1000,-0.5,0]}");
    assert!(json::parse("{\"a\":1,}").is_none() && json::parse("[1 2]").is_none() && json::parse("01x").is_none());
}

#[test]
fn calls_to_unparsed_are_left_out() {
    let c = load("Broken()<reads><decides> = Atlas.a +\nUses()<reads><decides> = Broken[] + 1\nFine()<reads><decides> = 2\n");
    let codes: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(codes, vec![("Broken", "PARSE"), ("Uses", "CALLS_LEFT_OUT")]);
    assert_eq!(c.decls.len(), 1);
}

// ---------- V2: Verse's declarations ----------

#[test]
fn old_declarations_just_fail() {
    // score, fn, on and when are gone: each old form fails to parse with a plain message and the rest of the file loads
    let src = "score S = 1\nfn F(X) <decides> = X > 1\non Paid(Bill) {\n  set Atlas.a = Bill\n}\non Tick when Atlas.clock.on? {\n  set Atlas.a = 1\n}\nOk()<computes> = 1\n";
    let c = load(src);
    let bad: Vec<(u32, &str, &str)> = c.invalid.iter().map(|b| (b.pos.line, b.code, b.kind.as_str())).collect();
    assert_eq!(bad, vec![(1, "PARSE", ""), (2, "PARSE", ""), (3, "PARSE", ""), (6, "PARSE", "")]);
    for b in &c.invalid {
        for now in ["Subscribe", "<", "function", "effect", "written", "write", "instead", "use "] { assert!(!b.detail.contains(now), "{:?}", b.detail); }
    }
    assert_eq!(c.invalid[0].detail, "expected \"(\", found S");
    // a named parameter with a default value fails to parse
    let c = load("Scale(X, ?By = 1)<computes> = X * By\n");
    assert_eq!((c.invalid[0].code, c.invalid[0].name.as_str()), ("PARSE", "Scale"));
    assert_eq!(c.decls.len(), 0);
}

#[test]
fn effects_are_required_and_checked_at_load() {
    let src = r#"
NoEffect(X) = X
Twice(X)<reads><reads> = X
Both(X)<reads><transacts> = X
Writes(X)<writes> = X
Unknown(X)<pure> = X
OnlyDecides(X)<decides> = X > 1
Pure(X)<computes> = X * 2
ReadsInComputes(Id)<computes><decides> = Atlas.items[Id].name
WritesInReads()<reads><decides> = { set Atlas.a = 1 }
CallsUp()<reads> = Pure(1) + Up(2)
Up(X)<transacts> = X
Fine()<reads><decides> = Atlas.joys.cash.value + Pure(1)
DecidesFirst()<decides><reads> = Atlas.joys.cash.value
UsesNoEffect()<computes> = NoEffect(1)
"#;
    let c = load(src);
    let bad: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(bad, vec![
        ("NoEffect", "EFFECT", "NoEffect has no <computes>, <reads> or <transacts>"),
        ("Twice", "EFFECT", "<reads> is given twice"),
        ("Both", "EFFECT", "Both is <reads> and <transacts>"),
        ("Writes", "EFFECT", "<writes> isn't an Exp7 effect"),
        ("Unknown", "EFFECT", "there is no effect <pure>"),
        ("OnlyDecides", "EFFECT", "OnlyDecides has no <computes>, <reads> or <transacts>"),
        ("ReadsInComputes", "EFFECT", "ReadsInComputes is <computes> and reads the Atlas"),
        ("WritesInReads", "EFFECT", "WritesInReads is <reads> and changes the Atlas with set"),
        ("CallsUp", "EFFECT", "CallsUp is <reads> and calls Up, which is <transacts>"),
        ("UsesNoEffect", "CALLS_LEFT_OUT", "calls NoEffect, which was left out"),
    ]);
    for e in ["allocates", "suspends", "converges", "predicts"] {
        let c = load(&format!("F()<computes><{}> = 1\n", e));
        assert_eq!(c.invalid[0].detail, format!("<{}> isn't an Exp7 effect", e));
    }
    let c = load(src);
    let kept: Vec<&str> = c.decls.iter().map(|d| d.name()).collect();
    assert_eq!(kept, vec!["Pure", "Up", "Fine", "DecidesFirst"]);
    let (a, e) = (atlas(), j("{}"));
    assert_eq!(score(&c, "Fine", &e, &a), Ok(Val::Num(102.0)));
    assert_eq!(score(&c, "Pure", &j(r#"{"X":4}"#), &a), Ok(Val::Num(8.0)));
}

#[test]
fn named_parameters_are_always_given_and_have_no_defaults() {
    let src = r#"
Scale(X, ?By)<computes> = X * By
Ok()<computes> = Scale(2, ?By := 3)
Missing()<computes> = Scale(2)
Twice()<computes> = Scale(2, ?By := 3, ?By := 4)
Extra()<computes> = Scale(2, ?By := 3, ?To := 4)
OnBuiltin()<computes> = Min(1, 2, ?X := 3)
Order()<computes> = Scale(?By := 3, 2)
Swap(?By, X)<computes> = X
"#;
    let c = load(src);
    let bad: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(bad, vec![
        ("Missing", "ARITY", "?By isn't given"),
        ("Twice", "ARITY", "?By is given twice"),
        ("Extra", "ARITY", "Scale has no ?To"),
        ("OnBuiltin", "ARITY", "Min has no ?X"),
        ("Order", "PARSE", "expected \"?\", found 2"),
        ("Swap", "PARSE", "expected \"?\", found X"),
    ]);
    let a = atlas();
    assert_eq!(score(&c, "Ok", &j("{}"), &a), Ok(Val::Num(6.0)));
    // run as a score, named parameters come by name from the arguments, and every one has to be there
    assert_eq!(score(&c, "Scale", &j(r#"{"X":2,"By":5}"#), &a), Ok(Val::Num(10.0)));
    assert_eq!(score(&c, "Scale", &j(r#"{"X":2}"#), &a).unwrap_err().code, "ARG_MISSING");
}

#[test]
fn subscriptions_run_transacts_handlers_in_file_order() {
    let src = r#"
Bump()<transacts><decides> = { set Atlas.joys.fun.value += 1 }
Look()<reads><decides> = Atlas.joys.fun.value
Reset()<transacts><decides> = { if (Atlas.joys.fun.value > 0) { set Atlas.joys.fun.value = 0 } }
Broken()<transacts> = Atlas.a +
Go.Subscribe(Bump)
Go.Subscribe(Reset)
Go.Subscribe(Bump)
Go.Subscribe(Look)
Go.Subscribe(Nobody)
Go.Subscribe(Broken)
Other.Subscribe(Bump)
"#;
    let c = load(src);
    let bad: Vec<(u32, &str, &str, &str)> = c.invalid.iter().map(|b| (b.pos.line, b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(bad, vec![
        (5, "Broken", "PARSE", "expected a value, found the end of the line"),
        (8, "Go", "NAME_TAKEN", "Bump already subscribes to Go"),
        (9, "Go", "EFFECT", "Look is <reads>, not <transacts>"),
        (10, "Go", "UNKNOWN_FUNCTION", "there is no function Nobody"),
        (11, "Go", "CALLS_LEFT_OUT", "calls Broken, which was left out"),
    ]);
    // each handler runs against the same snapshot; the line is the subscription's
    let out: Vec<(u32, String)> = fire(&c, "Go", &j("{}"), &atlas()).iter().map(|(l, r)| (*l, ops(r))).collect();
    assert_eq!(out, vec![(6, "delta joys/fun/value 1".to_string()), (7, "set joys/fun/value 0".to_string())]);
    let out: Vec<String> = fire(&c, "Other", &j("{}"), &atlas()).iter().map(|(_, r)| ops(r)).collect();
    assert_eq!(out, vec!["delta joys/fun/value 1"]);
}

// ---------- V3: state like Verse ----------

fn score_of(src: &str, name: &str, args: &str) -> Result<String, (String, &'static str)> {
    let c = load(src);
    assert!(c.invalid.is_empty(), "unexpected invalid: {:?}", c.invalid);
    score(&c, name, &j(args), &atlas()).map(|v| json::to_string(&v)).map_err(|f| (f.detail, f.code))
}

#[test]
fn old_atlas_reads_and_ops_just_fail() {
    // @ and the ops delta, add, remove and ref are gone: each fails to parse with a plain message, the rest loads
    let src = "A()<reads><decides> = @joys.fun.value\nB()<transacts><decides> = { delta Atlas.joys.fun.value += 1 }\nC()<transacts><decides> = { add Atlas.list 4 }\nD()<transacts><decides> = { remove Atlas.list 1 }\nE()<transacts><decides> = { ref Atlas.alts.car.pick = \"bike\" }\nF()<transacts><decides> = { set @joys.fun.value = 1 }\nOk()<reads><decides> = Atlas.joys.fun.value\n";
    let c = load(src);
    let bad: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(bad, vec![("A", "PARSE"), ("B", "PARSE"), ("C", "PARSE"), ("D", "PARSE"), ("E", "PARSE"), ("F", "PARSE")]);
    for b in &c.invalid {
        for now in ["set ", "+=", "array", "instead", "use ", "write"] { assert!(!b.detail.contains(now), "{:?}", b.detail); }
    }
    assert_eq!(c.invalid[0].detail, "expected a value, found @");
    assert_eq!(c.decls.len(), 1);
}

#[test]
fn set_on_the_atlas_proposes_ops() {
    assert_eq!(run(&on_e("set Atlas.joys.fun.value += 2\nset Atlas.joys.cash.value -= 30"), "E", "{}"), vec!["delta joys/fun/value 2; delta joys/cash/value -30"]);
    assert_eq!(run(&on_e("set Atlas.joys.fun.value *= 2\nset Atlas.joys.cash.value /= 4"), "E", "{}"), vec!["set joys/fun/value 6; set joys/cash/value 25"]);
    assert_eq!(run(&on_e("set Atlas.joys.fun.value /= 0"), "E", "{}"), vec!["failed DIV_ZERO"]);
    assert_eq!(run(&on_e("set Atlas.items.i8.notes += array{\"a\", \"b\"}"), "E", "{}"), vec![r#"add items/i8/notes "a"; add items/i8/notes "b""#]);
    assert_eq!(run(&on_e("set Atlas.items.i8.notes -= array{\"old\"}"), "E", "{}"), vec![r#"remove items/i8/notes "old""#]);
    // stricter than Verse: an item already in the list, or one not there to take out, fails
    assert_eq!(run(&on_e("set Atlas.items.i8.notes += array{\"old\"}"), "E", "{}"), vec!["failed IN_LIST"]);
    assert_eq!(run(&on_e("set Atlas.items.i8.notes -= array{\"new\"}"), "E", "{}"), vec!["failed MISSING"]);
    assert_eq!(run(&on_e("set Atlas.items.i8.name += \" club\""), "E", "{}"), vec![r#"set items/i8/name "Gym club""#]);
    assert_eq!(run(&on_e("set Atlas.alts.car.pick = \"bike\""), "E", "{}"), vec![r#"set alts/car/pick "bike""#]);
    // a set on a place that isn't there fails; a wrong kind is a fault
    assert_eq!(run(&on_e("set Atlas.joys.nope.value += 1"), "E", "{}"), vec!["failed MISSING"]);
    assert_eq!(run(&on_e("set Atlas.joys.fun.value += \"x\""), "E", "{}"), vec!["failed TYPE"]);
    // the Atlas holds JSON only: no option or tuple goes into it
    assert_eq!(run(&on_e("set Atlas.joys.fun.value = option{1}"), "E", "{}"), vec!["failed TYPE"]);
    assert_eq!(run(&on_e("set Atlas.joys.fun.value = (1, 2)"), "E", "{}"), vec!["failed TYPE"]);
    // a later read sees the change
    assert_eq!(run(&on_e("set Atlas.joys.fun.value += 2\nAtlas.joys.fun.value = 5\nset Atlas.list[0] = Atlas.joys.fun.value"), "E", "{}"), vec!["delta joys/fun/value 2; set list/0 5"]);
}

#[test]
fn vars_change_with_set_and_other_names_do_not() {
    let src = r#"
Total(L)<computes> = {
  var T := 0
  for (X : L) { set T += X }
  T
}
Twice(X)<computes> = { var Y := X; set Y *= 2; Y }
Joined(L)<computes> = { var S := ""; for (I -> X : L) { set S += "{I}:{X} " }; S }
Put(K)<computes><decides> = { var M := map{"a" => 1}; set M[K] = 2; set M["a"] += 10; M }
Swap()<computes><decides> = { var L := array{1, 2, 3}; set L[0] = 9; set L[2] -= 1; L }
Deep()<computes><decides> = { var R := map{"in" => map{"n" => 1}}; set R["in"].n += 1; R }
"#;
    assert_eq!(score_of(src, "Total", r#"{"L":[1,2,3.5]}"#), Ok("6.5".into()));
    assert_eq!(score_of(src, "Twice", r#"{"X":4}"#), Ok("8".into()));
    assert_eq!(score_of(src, "Joined", r#"{"L":["a","b"]}"#), Ok(r#""0:a 1:b ""#.into()));
    assert_eq!(score_of(src, "Put", r#"{"K":"b"}"#), Ok(r#"{"a":11,"b":2}"#.into()));
    assert_eq!(score_of(src, "Swap", "{}"), Ok("[9,2,2]".into()));
    assert_eq!(score_of(src, "Deep", "{}"), Ok(r#"{"in":{"n":2}}"#.into()));
    let bad = "OutOfRange()<computes><decides> = { var L := array{1}; set L[3] = 0; L }\n";
    assert_eq!(score_of(bad, "OutOfRange", "{}").map_err(|e| e.1), Err("MISSING"));
    // only a var changes: not a parameter, a := name, an unknown name; a part of a var only in a failure context
    let c = load("A(X)<computes> = { set X = 1; X }\nB()<computes> = { Y := 1; set Y = 2; Y }\nC()<computes> = { set Z = 1; 0 }\nD()<computes> = { var M := map{}; set M[\"a\"] = 1; M }\nE()<computes> = { var N := 4; set N /= N; N }\nF()<computes> = { var var := 1; 0 }\nOk()<computes> = { var V := 1; set V /= 2; V }\n");
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("A", "NOT_VAR", "X isn't a var"),
        ("B", "NOT_VAR", "Y isn't a var"),
        ("C", "UNKNOWN_NAME", "Z isn't a parameter or a name bound with := or var"),
        ("D", "FAILABLE_OUTSIDE", "set on a part of M can fail outside a failure context"),
        ("E", "FAILABLE_OUTSIDE", "dividing (by zero fails) can fail outside a failure context"),
        ("F", "PARSE", "expected a name, found var"),
    ]);
    // changing a var needs no effect beyond <computes>; changing the Atlas needs <transacts>
    let c = load("R()<reads><decides> = { set Atlas.joys.fun.value = 1 }\n");
    assert_eq!(c.invalid[0].detail, "R is <reads> and changes the Atlas with set");
    // a set in a for filter is refused
    let c = load("S()<computes> = { var T := 0; for (X : array{1}, set T = X) { X } }\n");
    assert_eq!((c.invalid[0].code, c.invalid[0].detail.as_str()), ("SET_IN_FILTER", "a set in a for filter"));
}

#[test]
fn a_failed_context_rolls_back_its_vars() {
    let src = r#"
IfBack()<computes> = { var X := 1; if (set X = 5, X > 10) { 0 } else { X } }
IfKeep()<computes> = { var X := 1; if (set X = 5, X > 2) { X } else { 0 } }
OrBack()<computes> = { var X := 1; Y := { set X = 7; 1 = 2 } or 0; X + Y }
NotBack()<computes> = { var X := 1; if (not { set X = 7; 1 }) { 0 } else { X } }
NotAlways()<computes> = { var X := 1; if (not { set X = 7; 1 = 2 }) { X } else { 0 } }
OptBack()<computes> = { var X := 1; O := option{ set X = 9; 1 = 2 }; X }
Nested()<computes> = { var X := 1; if (set X = 2, option{ set X = 3; 1 }?, X = 4) { 0 } else { X } }
"#;
    let src_ok = src;
    assert_eq!(score_of(src_ok, "IfBack", "{}"), Ok("1".into()));
    assert_eq!(score_of(src_ok, "IfKeep", "{}"), Ok("5".into()));
    assert_eq!(score_of(src_ok, "OrBack", "{}"), Ok("1".into()));
    assert_eq!(score_of(src_ok, "NotBack", "{}"), Ok("1".into()));
    assert_eq!(score_of(src_ok, "NotAlways", "{}"), Ok("1".into()));
    assert_eq!(score_of(src_ok, "OptBack", "{}"), Ok("1".into()));
    assert_eq!(score_of(src_ok, "Nested", "{}"), Ok("1".into()));
    // the Atlas journal and the vars roll back together
    assert_eq!(run(&on_e("var N := 0\nif (set N = 1, set Atlas.joys.fun.value = 50, N > 1) { 0 }\nset Atlas.list[0] = N"), "E", "{}"), vec!["set list/0 0"]);
    // a for body is not a context: a var changed there stays changed
    let s = "Sum3()<computes> = { var T := 0; for (I := 1..3) { set T += I }; T }\n";
    assert_eq!(score_of(s, "Sum3", "{}"), Ok("6".into()));
}

#[test]
fn options_and_option_as_a_failure_context() {
    let src = r#"
Some()<computes><decides> = option{5}?
None()<computes><decides> = option{1 = 2}?
Fallse()<computes><decides> = false?
Name(Id)<reads> = { O := option{Atlas.items[Id].name}; if (N := O?) { N } else { "none" } }
Inner()<computes><decides> = option{false}?
"#;
    assert_eq!(score_of(src, "Some", "{}"), Ok("5".into()));
    assert_eq!(score_of(src, "None", "{}").map_err(|e| e.1), Err("FALSE"));
    assert_eq!(score_of(src, "Fallse", "{}").map_err(|e| e.1), Err("FALSE"));
    assert_eq!(score_of(src, "Name", r#"{"Id":"i7"}"#), Ok(r#""Rent""#.into()));
    assert_eq!(score_of(src, "Name", r#"{"Id":"i9"}"#), Ok(r#""none""#.into()));
    // an option holding false is not the empty option
    assert_eq!(score_of(src, "Inner", "{}"), Ok("false".into()));
    // a score can't give an option or a tuple, and option{} needs a value
    let c = "O()<computes> = option{1}\nT()<computes> = (1, \"a\")\nE()<computes> = option{ var Y := 1 }\n";
    assert_eq!(score_of(c, "O", "{}"), Err(("O gives an option, which a score can't give".into(), "TYPE")));
    assert_eq!(score_of(c, "T", "{}"), Err(("T gives a tuple, which a score can't give".into(), "TYPE")));
    assert_eq!(score_of(c, "E", "{}"), Err(("option{} is given nothing".into(), "TYPE")));
    // a fault inside option{} is not caught
    assert_eq!(score_of("F()<computes> = option{\"a\" + 1}\n", "F", "{}").map_err(|e| e.1), Err("TYPE"));
}

#[test]
fn maps_and_tuples() {
    let src = r#"
Get(K)<computes><decides> = map{"a" => 1, "b" => 2}[K]
Pairs()<computes> = for (K -> V : map{"x" => 1, "y" => 2}) { "{K}={V}" }
Values()<reads><decides> = for (J : Atlas.joys) { J.value }
Names()<reads><decides> = for (Id -> I : Atlas.items) { "{Id} {I.name}" }
Size()<computes> = map{"a" => 1}.Length
Pick()<computes> = { T := (1, "a", array{2}); T(1) }
Second()<computes> = (3, 4)(1)
Twice()<computes> = map{"a" => 1, "a" => 2}
NumKey()<computes> = map{1 => 2}
Far()<computes> = (3, 4)(2)
"#;
    assert_eq!(score_of(src, "Get", r#"{"K":"b"}"#), Ok("2".into()));
    assert_eq!(score_of(src, "Get", r#"{"K":"c"}"#).map_err(|e| e.1), Err("MISSING"));
    assert_eq!(score_of(src, "Pairs", "{}"), Ok(r#"["x=1","y=2"]"#.into()));
    assert_eq!(score_of(src, "Values", "{}"), Ok("[100,3]".into()));
    assert_eq!(score_of(src, "Names", "{}"), Ok(r#"["i7 Rent","i8 Gym"]"#.into()));
    assert_eq!(score_of(src, "Size", "{}"), Ok("1".into()));
    assert_eq!(score_of(src, "Pick", "{}"), Ok(r#""a""#.into()));
    assert_eq!(score_of(src, "Second", "{}"), Ok("4".into()));
    assert_eq!(score_of(src, "Twice", "{}"), Err((r#"the key "a" is given twice"#.into(), "KEY_TWICE")));
    assert_eq!(score_of(src, "NumKey", "{}"), Err(("a map key is text, not number".into(), "TYPE")));
    assert_eq!(score_of(src, "Far", "{}"), Err(("the tuple has 2 items".into(), "TYPE")));
    // a tuple's item is read with a whole number written in the code
    let c = load("A()<computes> = { T := (1, 2); I := 0; T(I) }\nB()<computes> = (1, 2)(0.5)\n");
    let got: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(got, vec![("A", "NOT_A_FUNCTION"), ("B", "PARSE")]);
}
