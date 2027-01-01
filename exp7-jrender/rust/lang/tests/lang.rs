//! The circuit language's own tests: cargo test (in rust/lang). Fixtures are made-up data. The tests are Exp7's own,
//! written for this language; none are copied from Verse's.
use exp7_circuit::eval::RuleOut;
use exp7_circuit::json::{self, Val};
use exp7_circuit::parse::Decl;
use exp7_circuit::{fire, handle, load, load_app, load_with, score, Circuit, Lib};

fn j(s: &str) -> Val { json::parse(s).expect("fixture JSON") }
fn atlas() -> Val {
    j(r#"{"joys":{"cash":{"value":100,"spent":0},"fun":{"value":3,"spent":0}},
          "items":{"i7":{"name":"Rent","amount":12,"notes":[]},"i8":{"name":"Gym","notes":["old"]}},
          "alts":{"car":{"pick":"used","opts":{"lease":{"unavail":false},"used":{"unavail":false},"bike":{"unavail":true}}}},
          "clock":{"on":true,"paused":false,"joy":"fun"},
          "list":[1,2,3],
          "rate":1.5}"#)
}
/// The shape of the fixture atlas, put at the end of a circuit so its line numbers stay as written. i8 has no amount,
/// so it doesn't fit `item`: a read of the whole items map leaves it out, and a read of a part of it still works.
const SHAPE: &str = "
joy := struct{value:int, spent:int}
item := struct{name:string, amount:int, notes:[]string}
opt := struct{unavail:logic}
alt := struct{pick:string, opts:[string]opt}
clock := struct{on:logic, paused:logic, joy:string}
atlas := struct{
  joys:[string]joy
  items:[string]item
  alts:[string]alt
  clock:clock
  list:[]int
  rate:float
}
";
/// The fixture atlas's parts, which the circuits in these tests own (phase A1).
const PARTS: &[&str] = &["joys", "items", "alts", "clock", "list", "rate"];
fn parts(l: &[&str]) -> Vec<String> { l.iter().map(|p| p.to_string()).collect() }
fn ld(src: &str) -> Circuit { load_app(&format!("{}\n{}", src, SHAPE), &parts(PARTS), &[], &[]) }
/// A circuit that owns these parts of the Atlas.
fn own(src: &str, l: &[&str]) -> Circuit { load_app(src, &parts(l), &[], &[]) }
/// The functions a circuit kept, in order.
fn fns(c: &Circuit) -> Vec<&str> { c.decls.iter().filter(|d| matches!(d, Decl::Func { .. })).map(|d| d.name()).collect() }
fn bad(c: &Circuit) -> Vec<(&str, &str)> { c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect() }
fn ops(r: &RuleOut) -> String {
    match r {
        RuleOut::Done(o, failed) => {
            let mut t = o.iter().map(|o| format!("{} {} {}", o.op, o.path.join("/"), json::to_string(&o.value))).collect::<Vec<_>>().join("; ");
            // tasks that failed alone (phase V6), after the ops
            if !failed.is_empty() { t += &format!(" | failed {}", failed.iter().map(|f| format!("{}@{}", f.code, f.pos.line)).collect::<Vec<_>>().join(", ")); }
            t
        }
        RuleOut::Failed(f) => format!("failed {}", f.code),
    }
}
fn run(src: &str, ev: &str, args: &str) -> Vec<String> {
    let c = ld(src);
    assert!(c.invalid.is_empty(), "unexpected invalid: {:?}", c.invalid);
    fire(&c, ev, &j(args), &atlas()).iter().map(|(_, r)| ops(r)).collect()
}
/// A `<transacts><decides>` handler with this body, subscribed to E.
fn on_e(body: &str) -> String {
    let body: Vec<String> = body.lines().map(|l| format!("  {}", l)).collect();
    format!("H()<transacts><decides>:void = {{\n{}\n}}\nE.Subscribe(H)\n", body.join("\n"))
}
fn score_of(src: &str, name: &str, args: &str) -> Result<String, (String, &'static str)> {
    let c = ld(src);
    assert!(c.invalid.is_empty(), "unexpected invalid: {:?}", c.invalid);
    score(&c, name, &j(args), &atlas()).map(|v| json::to_string(&v)).map_err(|f| (f.detail, f.code))
}
fn code_of(src: &str, name: &str, args: &str) -> Result<String, &'static str> { score_of(src, name, args).map_err(|e| e.1) }

const DOC: &str = r#"
# the examples in docs/circuit-language.md
Over(X:int, Limit:int)<computes><decides>:int = X > Limit
Left(Joy:string)<reads><decides>:int = Atlas.joys[Joy].value - Atlas.joys[Joy].spent
Summary(Joy:string)<reads><decides>:string = "{Joy}: {Left[Joy]} left"
Scale(X:float, ?By:float)<computes>:float = X * By
Total(L:[]int)<computes>:int = {
  var T:int = 0
  for (X : L) { set T += X }
  T
}
Spent()<reads><decides>:[]string = for (Name -> Joy : Atlas.joys, Joy.spent > 0) { Name }
Tries(N:int)<computes>:int = {
  var T:int = N
  if (set T += 1, T > 9) { T } else { T }
}
Half(N:int)<computes><decides>:int = Floor[N / 2]
Share(Total:int, People:int)<computes><decides>:float = (Total * 1.0) / (People * 1.0)
mood := enum{calm, busy}
day := struct{mood:mood, hours:int}
Busy(D:day)<computes><decides>:day = { D.mood = mood.busy; D }
Rest(Hours:int)<computes>:day = day{mood := mood.calm, hours := Hours}

PayBill(Bill:string, Amount:int)<transacts><decides>:void = {
  if (Amount > 0) {
    set Atlas.joys["cash"].value -= Amount
    set Atlas.items[Bill].notes += array{"paid"}
  }
}
Paid.Subscribe(PayBill)

PickOption(Alt:string, Opt:string)<transacts><decides>:void = {
  Atlas.alts[Alt].opts[Opt]
  not Atlas.alts[Alt].opts[Opt].unavail?
  set Atlas.alts[Alt].pick = Opt
}
Pick.Subscribe(PickOption)

CountTick()<transacts><decides>:void = {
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
    // an int argument is a whole number
    assert_eq!(fire(&ld(DOC), "Paid", &j(r#"{"Bill":"i7","Amount":1.5}"#), &atlas()).iter().map(|(_, r)| ops(r)).collect::<Vec<_>>(), vec!["failed ARG_TYPE"]);
    assert_eq!(run(DOC, "Pick", r#"{"Alt":"car","Opt":"lease"}"#), vec![r#"set alts/car/pick "lease""#]);
    // an option that isn't there, or one ruled out: the handler fails and proposes nothing
    assert_eq!(run(DOC, "Pick", r#"{"Alt":"car","Opt":"plane"}"#), vec!["failed MISSING"]);
    assert_eq!(run(DOC, "Pick", r#"{"Alt":"car","Opt":"bike"}"#), vec!["failed NOT"]);
    assert_eq!(run(DOC, "Tick", "{}"), vec!["delta joys/fun/value 1"]);
    assert_eq!(run(DOC, "Nobody", "{}"), Vec::<String>::new());
    assert_eq!(score_of(DOC, "Total", r#"{"L":[1,2,3]}"#), Ok("6".into()));
    assert_eq!(score_of(DOC, "Summary", r#"{"Joy":"fun"}"#), Ok(r#""fun: 3 left""#.into()));
    assert_eq!(code_of(DOC, "Left", r#"{"Joy":"gym"}"#), Err("MISSING"));
    assert_eq!(score_of(DOC, "Spent", "{}"), Ok("[]".into()));
    // the rollback example: the condition fails, so T is put back before the else arm reads it
    assert_eq!(score_of(DOC, "Tries", r#"{"N":3}"#), Ok("3".into()));
    assert_eq!(score_of(DOC, "Tries", r#"{"N":9}"#), Ok("10".into()));
    assert_eq!(score_of(DOC, "Half", r#"{"N":7}"#), Ok("3".into()));
    assert_eq!(score_of(DOC, "Share", r#"{"Total":7,"People":2}"#), Ok("3.5".into()));
    assert_eq!(code_of(DOC, "Share", r#"{"Total":7,"People":0}"#), Err("DIV_ZERO"));
    assert_eq!(score_of(DOC, "Scale", r#"{"X":2,"By":1.5}"#), Ok("3".into()));
    assert_eq!(score_of(DOC, "Rest", r#"{"Hours":8}"#), Ok(r#"{"mood":"calm","hours":8}"#.into()));
    assert_eq!(score_of(DOC, "Busy", r#"{"D":{"mood":"busy","hours":9}}"#), Ok(r#"{"mood":"busy","hours":9}"#.into()));
    assert_eq!(code_of(DOC, "Busy", r#"{"D":{"mood":"calm","hours":9}}"#), Err("FALSE"));
    assert_eq!(code_of(DOC, "Busy", r#"{"D":{"mood":"sleepy","hours":9}}"#), Err("ARG_TYPE"));
}

#[test]
fn a_failed_handler_keeps_nothing_and_the_others_carry_on() {
    let src = r#"
Note(Bill:string)<transacts><decides>:void = {
  set Atlas.joys["cash"].value -= 5
  set Atlas.items[Bill].notes += array{"paid"}
  Atlas.items[Bill].amount > 0
}
Rename(Bill:string)<transacts><decides>:void = {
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
  if (set Atlas.joys["fun"].value = 50, Atlas.joys["cash"].value > 1000) {
    set Atlas.items["i7"].name = "rich"
  } else if (set Atlas.joys["fun"].value = 7, Atlas.joys["cash"].value > 10) {
    set Atlas.items["i7"].name = "fine"
  }
  set Atlas.joys["fun"].value += 1"#);
    // the first condition's write is dropped when its comparison fails; the second's is kept and seen by the delta
    assert_eq!(run(&src, "E", "{}"), vec![r#"set joys/fun/value 7; set items/i7/name "fine"; delta joys/fun/value 1"#]);
}

#[test]
fn reads_see_this_handlers_writes() {
    let src = on_e("set Atlas.joys[\"cash\"].value = 1\nX := Atlas.joys[\"cash\"].value\nset Atlas.items[\"i7\"].amount = X + 1\nset Atlas.items[\"i7\"].notes += array{\"a\"}\nset Atlas.items[\"i7\"].notes -= array{\"a\"}\nY := Atlas.items[\"i7\"]\nY.notes.Length = 0");
    assert_eq!(run(&src, "E", "{}"), vec![r#"set joys/cash/value 1; set items/i7/amount 2; add items/i7/notes "a"; remove items/i7/notes "a""#]);
}

#[test]
fn for_filters_or_and_not() {
    let src = r#"
Named(Id:string)<reads><decides>:string = { X := Atlas.items[Id]; X.name }
Names()<reads><decides>:[]string = for (Id : Keys(Atlas.items), N := Named[Id], N <> "Gym") { N }
PickOr()<reads><decides>:string = Atlas.items["i9"].name or Atlas.items["i8"].name
Amounts()<reads><decides>:[]int = for (Id -> I : Atlas.items, A := I.amount, A > 1) { A }
Never()<reads><decides>:void = not Atlas.clock.on?
"#;
    let c = ld(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = atlas(); let e = j("{}");
    assert_eq!(score(&c, "Names", &e, &a), Ok(j(r#"["Rent"]"#)));
    assert_eq!(score(&c, "PickOr", &e, &a), Ok(Val::Str("Gym".into())));
    assert_eq!(score(&c, "Amounts", &e, &a), Ok(json::list(vec![Val::Int(12)])));
    assert_eq!(score(&c, "Never", &e, &a).map_err(|f| f.code), Err("NOT"));
}

#[test]
fn failable_steps_only_inside_failure_contexts() {
    let src = r#"
Half(X:float)<computes>:float = X / 2.0
Ratio(A:float, B:float)<computes>:float = A / B
BadRead(Id:string)<reads>:string = Atlas.items[Id].name
OkRead(Id:string)<reads>:string = if (N := Atlas.items[Id].name) { N } else { "" }
Safe(Id:string)<reads><decides>:string = Atlas.items[Id].name
CallsWrong(Id:string)<reads>:string = Safe(Id)
CallsRight(Id:string)<reads>:string = if (N := Safe[Id]) { N } else { "" }
FloorOutside(X:float)<computes>:int = Floor[X]
FirstOutside(L:[]int)<computes>:int = first(X : L, X > 1) { X }
S()<reads><decides>:float = Ratio(1.0, 2.0)
IntDivide(X:int)<computes>:rational = X / 2
"#;
    let c = ld(src);
    assert_eq!(bad(&c), vec![("Ratio", "FAILABLE_OUTSIDE"), ("BadRead", "FAILABLE_OUTSIDE"), ("CallsWrong", "CALL_BRACKETS"),
        ("FloorOutside", "FAILABLE_OUTSIDE"), ("FirstOutside", "FAILABLE_OUTSIDE"), ("S", "CALLS_LEFT_OUT"), ("IntDivide", "FAILABLE_OUTSIDE")]);
    assert_eq!(fns(&c), vec!["Half", "OkRead", "Safe", "CallsRight"]);
}

#[test]
fn ops_only_in_transacts_and_names_once() {
    let c = ld("F(X:int)<reads>:void = { set Atlas.list[0] = X }\nF()<reads><decides>:int = 1\nMin()<reads><decides>:int = 2\nG(A:int, A:int)<reads><decides>:int = 1\nK(A:int, ?A:int)<computes>:int = A\nE2(X:int)<transacts><decides>:void = { X := 1 }\nBare()<transacts>:void = { set Atlas.list[0] = 1 }\n");
    assert_eq!(bad(&c), vec![("F", "EFFECT"), ("F", "NAME_TAKEN"), ("Min", "NAME_TAKEN"), ("G", "NAME_TAKEN"), ("K", "NAME_TAKEN"), ("E2", "NAME_TAKEN"), ("Bare", "FAILABLE_OUTSIDE")]);
    assert_eq!(c.invalid[0].detail, "F is <reads> and changes the Atlas with set");
    // F1: an op can fail, and a function without <decides> is not a failure context
    assert_eq!(c.invalid[6].detail, "set on the Atlas can fail outside a failure context");
}

#[test]
fn a_mistake_leaves_out_only_its_declaration() {
    let src = "A()<reads><decides>:int = 1 +\nB()<reads><decides>:int = 2\n  oops\nOk()<transacts><decides>:void = {\n  set Atlas.joys[\"fun\"].value = 1\n}\nBroken()<transacts><decides>:void = {\n  set Atlas.list[0] = $\n}\n   stray\nC()<reads><decides>:string = \"unclosed\n";
    let c = ld(src);
    assert_eq!(fns(&c), vec!["Ok"]);
    let b: Vec<(u32, &str)> = c.invalid.iter().map(|b| (b.pos.line, b.name.as_str())).collect();
    // line 10 is indented, so it belongs to `Broken` above it, which is left out already
    assert_eq!(b, vec![(1, "A"), (3, "B"), (8, "Broken"), (11, "C")]);
    assert!(c.invalid.iter().all(|b| b.code == "PARSE" && b.kind == "function"));
    // indented lines and a stray } with no declaration above them are reported; what follows loads
    let c = load("  X := 1
}
Ok()<reads><decides>:int = 1
");
    assert_eq!(c.invalid.iter().map(|b| (b.pos.line, b.code)).collect::<Vec<_>>(), vec![(1, "PARSE")]);
    assert_eq!(c.decls.len(), 1);
}

#[test]
fn faults_fail_the_whole_handler_but_not_its_neighbours() {
    let src = "A()<transacts><decides>:void = {\n  X := if (9223372036854775807 + 1 > 0) { 1 } else { 2 }\n}\nB()<transacts><decides>:void = {\n  set Atlas.joys[\"fun\"].value = 4\n}\nE.Subscribe(A)\nE.Subscribe(B)\n";
    // a fault isn't a decision: the if doesn't take its else, the handler fails; the next one runs
    assert_eq!(run(src, "E", "{}"), vec!["failed OVERFLOW", "set joys/fun/value 4"]);
    let h = "H(A:int)<transacts><decides>:void = { set Atlas.list[0] = A }\nE.Subscribe(H)\n";
    assert_eq!(run(h, "E", "{}"), vec!["failed ARG_MISSING"]);
    assert_eq!(run(h, "E", r#"{"A":"1"}"#), vec!["failed ARG_TYPE"]);
    assert_eq!(run(h, "E", r#"{"A":4}"#), vec!["set list/0 4"]);
}

#[test]
fn bounds_end_every_evaluation() {
    let c = ld("Loop(N:int)<reads><decides>:int = Loop[N + 1]\nS()<reads><decides>:int = Loop[0]\nSpin(N:int)<reads>:[][][][][]int = for (X := 1..10) { for (Y := 1..10) { for (Z := 1..10) { for (W := 1..10) { for (V := 1..10) { V } } } } }\nT()<reads><decides>:[][][][][]int = Spin(1)\nHuge()<reads><decides>:[]int = for (I := 0..1000000) { I }\nEmpty()<reads><decides>:[]int = for (I := 0..10000000, I < 0) { I }\n");
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let (a, e) = (atlas(), j("{}"));
    let f = score(&c, "S", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let f = score(&c, "T", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    // a range longer than the step bound is refused before it starts, and a long run with nothing in it still counts steps
    let f = score(&c, "Huge", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let f = score(&c, "Empty", &e, &a).unwrap_err(); assert_eq!((f.code, f.hard), ("LIMIT", true));
    let deep = format!("D()<reads><decides>:int = {}1{}\n", "(".repeat(200), ")".repeat(200));
    assert_eq!(load(&deep).invalid[0].code, "PARSE");
    let deep_text = format!("D()<reads><decides>:string = {}1{}\n", "\"{".repeat(40), "}\"".repeat(40));
    assert_eq!(load(&deep_text).invalid[0].code, "PARSE");
    let deep_type = format!("D(X:{}int)<computes>:int = 1\n", "[]".repeat(100));
    assert_eq!(load(&deep_type).invalid[0].code, "PARSE");
}

#[test]
fn missing_stays_missing() {
    // null in the atlas is missing; nothing fills it in
    let c = ld("S(Id:string)<reads><decides>:int = Atlas.items[Id].amount\nT()<reads><decides>:int = Atlas.items[\"i8\"].notes.Length\n");
    let a = j(r#"{"items":{"i7":{"amount":null},"i8":{"notes":["x"]}}}"#);
    assert_eq!(score(&c, "S", &j(r#"{"Id":"i7"}"#), &a).unwrap_err().code, "MISSING");
    assert_eq!(score(&c, "S", &j(r#"{"Id":"i9"}"#), &a).unwrap_err().code, "MISSING");
    assert_eq!(score(&c, "T", &j("{}"), &a), Ok(Val::Int(1)));
    // writing under a parent that isn't there fails; nothing is created on the way
    assert_eq!(run(&on_e("set Atlas.items[\"i9\"].name = \"x\""), "E", "{}"), vec!["failed MISSING"]);
    assert_eq!(run(&on_e("set Atlas.items[\"i8\"].amount = 1"), "E", "{}"), vec!["set items/i8/amount 1"]);
    assert_eq!(run(&on_e("set Atlas.list[3] = 1"), "E", "{}"), vec!["failed MISSING"]);
    assert_eq!(run(&on_e("set Atlas.list[2] = 9"), "E", "{}"), vec!["set list/2 9"]);
}

#[test]
fn arithmetic_and_comparison() {
    let c = ld("A()<computes><decides>:int = Floor[7 / 2]\nB()<computes><decides>:rational = 1 / 0\nC()<computes>:string = \"a\" + \"b\"\nD()<computes><decides>:int = (3 > 2) + 1\nE()<computes>:float = -(2.0 * 3.0) + Clamp01(4.0) + Abs(-1.0) + Min(2.0, 5.0) + Max(-1.0, -4.0)\nF()<computes>:string = ToString(0.1 + 0.2)\nG()<computes><decides>:int = 2 = 2\nH()<computes><decides>:int = 2 <> 2\nL()<computes>:[]int = array{1, 2} + array{3}\nM()<computes>:float = 3 * 1.5\nN()<computes>:int = Abs(-4) + Min(2, 5) + Max(-1, -4)\n");
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let (a, e) = (atlas(), j("{}"));
    assert_eq!(score(&c, "A", &e, &a), Ok(Val::Int(3)));
    assert_eq!(score(&c, "B", &e, &a).unwrap_err().code, "DIV_ZERO");
    assert_eq!(score(&c, "C", &e, &a), Ok(Val::Str("ab".into())));
    assert_eq!(score(&c, "D", &e, &a), Ok(Val::Int(4)));
    assert_eq!(score(&c, "E", &e, &a), Ok(Val::Float(-3.0)));
    assert_eq!(score(&c, "F", &e, &a), Ok(Val::Str("0.30000000000000004".into())));
    assert_eq!(score(&c, "G", &e, &a), Ok(Val::Int(2)));
    assert_eq!(score(&c, "H", &e, &a).unwrap_err().code, "FALSE");
    assert_eq!(score(&c, "L", &e, &a), Ok(json::list(vec![Val::Int(1), Val::Int(2), Val::Int(3)])));
    assert_eq!(score(&c, "M", &e, &a), Ok(Val::Float(4.5)));
    assert_eq!(score(&c, "N", &e, &a), Ok(Val::Int(5)));
}

#[test]
fn calendar_days() {
    // language 15: a day is an int, the days since 1970-01-01; Day and DayText can fail, the others can't
    let c = ld("D(S:string)<computes><decides>:int = Day[S]\nT(N:int)<computes><decides>:string = DayText[N]\nW(N:int)<computes>:int = Weekday(N)\nM(N:int)<computes>:int = MonthDay(N)\nL(N:int)<computes>:int = MonthLength(N)\nNext(S:string)<computes><decides>:string = DayText[Day[S] + 1]\nOn(S:string)<computes><decides>:int = MonthLength(Day[\"{S}-01\"])\nBad1()<computes>:int = Day[\"2026-01-01\"]\nBad2()<computes><decides>:int = Day(\"2026-01-01\")\nBad3()<computes><decides>:int = Day[3]\nBad4()<computes>:int = Weekday(\"x\")\n");
    assert_eq!(bad(&c), vec![("Bad1", "FAILABLE_OUTSIDE"), ("Bad2", "CALL_BRACKETS"), ("Bad3", "TYPE"), ("Bad4", "TYPE")], "{:?}", c.invalid);
    let (a, e) = (atlas(), j("{}"));
    let s = |x: &str| j(&format!("{{\"S\":{:?}}}", x));
    let n = |x: i64| j(&format!("{{\"N\":{}}}", x));
    assert_eq!(score(&c, "D", &s("1970-01-01"), &a), Ok(Val::Int(0)));
    assert_eq!(score(&c, "D", &s("2026-12-13"), &a), Ok(Val::Int(20800)));
    assert_eq!(score(&c, "D", &s("1969-12-31"), &a), Ok(Val::Int(-1)));
    assert_eq!(score(&c, "D", &s("0000-01-01"), &a), Ok(Val::Int(-719528)));
    assert_eq!(score(&c, "D", &s("9999-12-31"), &a), Ok(Val::Int(2932896)));
    assert_eq!(score(&c, "D", &s("2024-02-29"), &a), Ok(Val::Int(19782)));
    for x in ["2026-02-29", "1900-02-29", "2026-13-01", "2026-00-10", "2026-04-31", "2026-1-01", "2026-01-01T00", " 2026-01-01", "2026/01/01", "", "abcd-ef-gh", "+026-01-01"] {
        assert_eq!(score(&c, "D", &s(x), &a).unwrap_err().code, "DATE", "{}", x);
    }
    assert_eq!(score(&c, "T", &n(20800), &a), Ok(Val::Str("2026-12-13".into())));
    assert_eq!(score(&c, "T", &n(-719528), &a), Ok(Val::Str("0000-01-01".into())));
    assert_eq!(score(&c, "T", &n(2932896), &a), Ok(Val::Str("9999-12-31".into())));
    assert_eq!(score(&c, "T", &n(2932897), &a).unwrap_err().code, "DATE");
    assert_eq!(score(&c, "T", &n(-719529), &a).unwrap_err().code, "DATE");
    // every day of 1600 to 2400 goes there and back
    for d in -135140..156398 {
        let t = match score(&c, "T", &n(d), &a) { Ok(Val::Str(t)) => t, x => panic!("{:?}", x) };
        assert_eq!(score(&c, "D", &s(&t), &a), Ok(Val::Int(d)));
    }
    // 1970-01-01 was a Thursday; Sunday is 0
    assert_eq!(score(&c, "W", &n(0), &a), Ok(Val::Int(4)));
    assert_eq!(score(&c, "W", &n(20800), &a), Ok(Val::Int(0)));
    assert_eq!(score(&c, "W", &n(-1), &a), Ok(Val::Int(3)));
    assert_eq!(score(&c, "M", &n(20800), &a), Ok(Val::Int(13)));
    assert_eq!(score(&c, "L", &n(20800), &a), Ok(Val::Int(31)));
    assert_eq!(score(&c, "L", &n(19782), &a), Ok(Val::Int(29)));
    // any int has its day, far past 9999 too
    let far = ld("W()<computes>:int = Weekday(9223372036854775807) + Weekday(-9223372036854775807 - 1)\nM()<computes>:int = MonthDay(9223372036854775807) + MonthDay(-9223372036854775807 - 1)\nL()<computes>:int = MonthLength(9223372036854775807) + MonthLength(-9223372036854775807 - 1)\n");
    assert!(far.invalid.is_empty(), "{:?}", far.invalid);
    for f in ["W", "M", "L"] { assert!(matches!(score(&far, f, &e, &a), Ok(Val::Int(_))), "{}", f); }
    assert_eq!(score(&c, "Next", &s("2026-02-28"), &a), Ok(Val::Str("2026-03-01".into())));
    assert_eq!(score(&c, "Next", &s("2028-02-28"), &a), Ok(Val::Str("2028-02-29".into())));
    assert_eq!(score(&c, "Next", &s("9999-12-31"), &a).unwrap_err().code, "DATE");
    assert_eq!(score(&c, "On", &s("2026-02"), &a), Ok(Val::Int(28)));
    assert_eq!(score(&c, "On", &s("2026-2"), &a).unwrap_err().code, "DATE");
    let _ = e;
}

// ---------- V1: Verse's surface syntax ----------

#[test]
fn old_spellings_fail_to_parse() {
    // no second spelling and no hint: each old form just fails, its declaration is left out, and the rest of the file loads
    let src = "A()<reads><decides>:int = 1 == 1\nB()<reads><decides>:int = 1 != 2\nC()<reads><decides>:[]int = [1, 2]\nD()<reads><decides>:int = len(Atlas.list)\nE()<reads><decides>:int = min(1, 2)\nF()<reads><decides>:int = first[Atlas.list]\nG()<reads><decides>:string = text(1)\nOk()<reads><decides>:int = 1 = 1\n";
    let c = ld(src);
    assert_eq!(bad(&c), vec![("A", "PARSE"), ("B", "PARSE"), ("C", "PARSE"), ("D", "UNKNOWN_FUNCTION"), ("E", "UNKNOWN_FUNCTION"), ("F", "PARSE"), ("G", "UNKNOWN_FUNCTION")]);
    let say: Vec<&str> = c.invalid.iter().map(|b| b.detail.as_str()).collect();
    // nothing names the new spelling
    for (d, now) in say.iter().zip(["<>", "<>", "array", "Length", "Min", "first(", "ToString"]) {
        assert!(!d.contains(now) && !d.contains("written") && !d.contains("write"), "{:?}", say);
    }
    assert_eq!(say[3], "there is no function len");
    assert_eq!(fns(&c), vec!["Ok"]);
}

#[test]
fn not_binds_tighter_than_comparisons() {
    let c = ld("A(X:int)<reads><decides>:void = not X = 1\nB(X:int)<reads><decides>:void = not (X = 1)\nC(X:int)<reads><decides>:void = not X + 1\nD()<reads><decides>:void = not Atlas.clock.paused?\n");
    assert_eq!(bad(&c), vec![("A", "NOT_OPERAND"), ("C", "NOT_OPERAND")]);
    let (a, e) = (atlas(), j("{}"));
    // not succeeds with no value, so a score made of it alone is a fault; its operand succeeding makes not fail
    assert_eq!(score(&c, "B", &j(r#"{"X":2}"#), &a).unwrap_err().code, "TYPE");
    assert_eq!(score(&c, "B", &j(r#"{"X":1}"#), &a).unwrap_err().code, "NOT");
    assert!(score(&c, "D", &e, &a).is_err());
}

#[test]
fn block_comments_inline_nested_and_across_lines() {
    let src = "A()<reads><decides>:int = 2 <# two #> * 3 <# six #>\n<# a note\nGone()<reads><decides>:int = 1\n  <# nested #> still the note\n#>\nB()<reads><decides>:string = \"a\\<#b\"\nC()<reads><decides>:string = \"<# not a comment\"\nD()<reads><decides>:int = 1 <# never closed\nE()<reads><decides>:int = 5\n";
    let c = load(src);
    let (a, e) = (atlas(), j("{}"));
    assert_eq!(score(&c, "A", &e, &a), Ok(Val::Int(6)));
    assert_eq!(score(&c, "B", &e, &a), Ok(Val::Str("a<#b".into())));
    // the declaration inside the comment is not there at all; an unclosed comment leaves out only its own declaration
    assert!(c.decls.iter().all(|d| d.name() != "Gone"));
    let b: Vec<(u32, &str)> = c.invalid.iter().map(|b| (b.pos.line, b.name.as_str())).collect();
    assert_eq!(b, vec![(7, "C"), (8, "D")]);
    assert_eq!(score(&c, "E", &e, &a), Ok(Val::Int(5)));
}

#[test]
fn arrays_length_and_index_for() {
    let src = r#"
L()<reads><decides>:[]int = array{
  1,
  2, 3,
}
Empty()<reads><decides>:[]int = array{}
N()<reads><decides>:int = L[].Length
Text()<reads><decides>:int = "héllo".Length
Count()<reads><decides>:int = Atlas.joys.Length
Pairs()<reads><decides>:[]string = for (I -> X : array{"a", "b", "c"}, I > 0) { ToString(I) + X }
Range()<reads><decides>:[]int = for (I := 2..5) { I * 10 }
Backward()<reads><decides>:[]int = for (I := 5..2) { I }
Last()<reads><decides>:int = { L := Atlas.list; L[L.Length - 1] }
"#;
    let c = ld(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let (a, e) = (atlas(), j("{}"));
    assert_eq!(score(&c, "L", &e, &a), Ok(json::list(vec![Val::Int(1), Val::Int(2), Val::Int(3)])));
    assert_eq!(score(&c, "Empty", &e, &a), Ok(j("[]")));
    assert_eq!(score(&c, "N", &e, &a), Ok(Val::Int(3)));
    assert_eq!(score(&c, "Text", &e, &a), Ok(Val::Int(5)));
    assert_eq!(score(&c, "Count", &e, &a), Ok(Val::Int(2)));
    assert_eq!(score(&c, "Pairs", &e, &a), Ok(j(r#"["1b","2c"]"#)));
    assert_eq!(score(&c, "Range", &e, &a).map(|v| json::to_string(&v)), Ok("[20,30,40,50]".into()));
    assert_eq!(score(&c, "Backward", &e, &a), Ok(j("[]")));
    assert_eq!(score(&c, "Last", &e, &a), Ok(Val::Int(3)));
    // a range runs between ints
    assert_eq!(bad(&load("Bad()<computes>:[]float = for (I := 0.5..2) { I * 1.0 }\n")), vec![("Bad", "TYPE")]);
}

#[test]
fn first_gives_the_first_item_that_passes_or_fails() {
    let src = r#"
Big(Min:int)<reads><decides>:int = first(X : Atlas.list, X > Min) { X * 100 }
Where(Want:int)<reads><decides>:int = first(I -> X : Atlas.list, X = Want) { I }
Pick()<reads><decides>:string = if (N := first(Id : Keys(Atlas.items), Atlas.items[Id].amount > 5) { Atlas.items[Id].name }) { N } else { "none" }
"#;
    let c = ld(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = atlas();
    assert_eq!(score(&c, "Big", &j(r#"{"Min":1}"#), &a), Ok(Val::Int(200)));
    assert_eq!(score(&c, "Big", &j(r#"{"Min":9}"#), &a).unwrap_err().code, "NONE");
    assert_eq!(score(&c, "Where", &j(r#"{"Want":3}"#), &a), Ok(Val::Int(2)));
    assert_eq!(score(&c, "Pick", &j("{}"), &a), Ok(Val::Str("Rent".into())));
}

#[test]
fn floor_ceil_round_int_can_fail_and_round_ties_to_even() {
    let src = "R(X:float)<reads><decides>:int = Round[X]\nF(X:float)<reads><decides>:int = Floor[X]\nC(X:float)<reads><decides>:int = Ceil[X]\nI(X:float)<reads><decides>:int = Int[X]\n";
    let c = load(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = atlas();
    let r = |name: &str, x: &str| score(&c, name, &j(&format!(r#"{{"X":{}}}"#, x)), &a);
    for (x, want) in [("0.5", 0), ("1.5", 2), ("2.5", 2), ("-1.5", -2), ("-0.5", 0), ("1.4", 1), ("2.6", 3), ("2", 2)] {
        assert_eq!(r("R", x), Ok(Val::Int(want)), "Round[{}]", x);
    }
    assert_eq!(r("F", "-1.5"), Ok(Val::Int(-2)));
    assert_eq!(r("C", "-1.5"), Ok(Val::Int(-1)));
    assert_eq!(r("I", "-1.5"), Ok(Val::Int(-1)));
    assert_eq!(r("I", "7.9"), Ok(Val::Int(7)));
    // past 64 bits a float isn't an int, so the conversion fails rather than give a near one
    assert_eq!(r("F", "1e300").unwrap_err().code, "NUMBER");
    assert_eq!(r("F", "\"7\"").unwrap_err().code, "ARG_TYPE");
}

#[test]
fn text_interpolation() {
    let src = r#"
A(N:float)<reads><decides>:string = "Score: {N}!"
B(Name:string)<reads><decides>:string = "{Name} has {Atlas.joys["cash"].value + 1} \{cash\}"
C()<reads><decides>:string = "{"inner {1 + 1}"}"
E()<reads><decides>:string = "{Atlas.items["i8"].amount}"
"#;
    let c = ld(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = atlas();
    assert_eq!(score(&c, "A", &j(r#"{"N":2.5}"#), &a), Ok(Val::Str("Score: 2.5!".into())));
    // a float is written with its point, as Verse writes one
    assert_eq!(score(&c, "A", &j(r#"{"N":2}"#), &a), Ok(Val::Str("Score: 2.0!".into())));
    assert_eq!(score(&c, "B", &j(r#"{"Name":"Ann"}"#), &a), Ok(Val::Str("Ann has 101 {cash}".into())));
    assert_eq!(score(&c, "C", &j("{}"), &a), Ok(Val::Str("inner 2".into())));
    // a part that fails makes the text fail; nothing is put in its place
    assert_eq!(score(&c, "E", &j("{}"), &a).unwrap_err().code, "MISSING");
    // only ints, floats and strings go into text (as Verse's ToString); a logic value is refused at load
    let flag = load("D(Flag:logic)<reads><decides>:string = \"flag {Flag}\"\n");
    assert_eq!((flag.invalid[0].code, flag.invalid[0].detail.as_str()), ("TYPE", "{} in text takes an int, a float or a string, not logic"));
    let b = load("A()<reads><decides>:string = \"a {} b\"\nB()<reads><decides>:string = \"a } b\"\nC()<reads><decides>:string = \"a {1 b\"\nD()<reads><decides>:string = \"{1 +}\"\nOk()<reads><decides>:string = \"\\{\\}\"\n");
    assert_eq!(bad(&b), vec![("A", "PARSE"), ("B", "PARSE"), ("C", "PARSE"), ("D", "PARSE")]);
    // the reason points into the part, where it sits on the line
    assert_eq!(b.invalid[3].pos.col, 35);
    assert_eq!(score(&b, "Ok", &j("{}"), &a), Ok(Val::Str("{}".into())));
}

#[test]
fn json_requests() {
    let a = handle(r#"{"op":"check","owns":[],"listed":[],"libs":{},"src":"S()<computes>:int = 1\nF(X:int, ?Y:[]string)<computes><decides>:int = X > Y.Length\nG(X:int)<computes>:int = X > 1\nE.Subscribe(H)\nH()<transacts>:void = {}\npt := struct{x:float, y:float}\nside := enum{left, right}\n"}"#);
    assert_eq!(a, r#"{"result":"done","decls":[{"kind":"function","name":"S","line":1,"params":[],"types":[],"named":[],"named_types":[],"result":"int","effects":["computes"],"decides":false},{"kind":"function","name":"F","line":2,"params":["X"],"types":["int"],"named":["Y"],"named_types":["[]string"],"result":"int","effects":["computes","decides"],"decides":true},{"kind":"subscribe","name":"E","line":4,"event":"E","handler":"H"},{"kind":"function","name":"H","line":5,"params":[],"types":[],"named":[],"named_types":[],"result":"void","effects":["transacts"],"decides":false},{"kind":"struct","name":"pt","line":6,"fields":["x:float","y:float"]},{"kind":"enum","name":"side","line":7,"values":["left","right"]}],"invalid":[{"code":"FAILABLE_OUTSIDE","kind":"function","name":"G","line":3,"col":28,"detail":"a comparison can fail outside a failure context"}]}"#);
    let src = r#"H(X:int)<transacts><decides>:void = {\n  X > 1\n  set Atlas.a = X\n}\nE.Subscribe(H)\natlas := struct{a:int}\n"#;
    let f = handle(&format!(r#"{{"op":"fire","owns":["a"],"listed":[],"libs":{{}},"src":"{}","event":"E","args":{{"X":2}},"atlas":{{"a":0}}}}"#, src));
    assert_eq!(f, r#"{"result":"done","invalid":[],"rules":[{"line":5,"result":"done","ops":[{"op":"set","path":"a","value":2}],"failed_tasks":[]}]}"#);
    let f = handle(&format!(r#"{{"op":"fire","owns":["a"],"listed":[],"libs":{{}},"src":"{}","event":"E","args":{{"X":0}},"atlas":{{"a":0}}}}"#, src));
    assert!(f.contains(r#""result":"failed","failure":{"code":"FALSE""#) && !f.contains("skipped"), "{}", f);
    let s = handle(r#"{"op":"score","owns":[],"listed":[],"libs":{},"src":"S(X:int)<reads><decides>:int = X * 2\n","name":"S","args":{"X":21},"atlas":{}}"#);
    assert_eq!(s, r#"{"result":"done","value":42,"failed_tasks":[]}"#);
    let s = handle(r#"{"op":"score","owns":[],"listed":[],"libs":{},"src":"S(X:float)<computes>:float = X * 2.0\n","name":"S","args":{"X":0.25},"atlas":{}}"#);
    assert_eq!(s, r#"{"result":"done","value":0.5,"failed_tasks":[]}"#);
    let u = handle(r#"{"op":"score","owns":[],"listed":[],"libs":{},"src":"","name":"S","args":{},"atlas":{}}"#);
    assert!(u.contains(r#""code":"UNKNOWN_SCORE""#), "{}", u);
    // a <transacts> function isn't run as a score
    let t = handle(r#"{"op":"score","owns":[],"listed":[],"libs":{},"src":"T()<transacts>:int = 1\n","name":"T","args":{},"atlas":{}}"#);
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
    let c = ld("Broken()<reads><decides>:int = Atlas.list[0] +\nUses()<reads><decides>:int = Broken[] + 1\nFine()<reads><decides>:int = 2\n");
    assert_eq!(bad(&c), vec![("Broken", "PARSE"), ("Uses", "CALLS_LEFT_OUT")]);
    assert_eq!(fns(&c), vec!["Fine"]);
}

// ---------- V2: Verse's declarations ----------

#[test]
fn old_declarations_just_fail() {
    // score, fn, on and when are gone: each old form fails to parse with a plain message and the rest of the file loads
    let src = "score S = 1\nfn F(X) <decides> = X > 1\non Paid(Bill) {\n  set Atlas.a = Bill\n}\non Tick when Atlas.clock.on? {\n  set Atlas.a = 1\n}\nOk()<computes>:int = 1\n";
    let c = load(src);
    let b: Vec<(u32, &str, &str)> = c.invalid.iter().map(|b| (b.pos.line, b.code, b.kind.as_str())).collect();
    assert_eq!(b, vec![(1, "PARSE", ""), (2, "PARSE", ""), (3, "PARSE", ""), (6, "PARSE", "")]);
    for b in &c.invalid {
        for now in ["Subscribe", "<", "function", "effect", "written", "write", "instead", "use "] { assert!(!b.detail.contains(now), "{:?}", b.detail); }
    }
    assert_eq!(c.invalid[0].detail, "expected \"(\", found S");
    // a named parameter with a default value fails to parse
    let c = load("Scale(X:float, ?By:float = 1.0)<computes>:float = X * By\n");
    assert_eq!((c.invalid[0].code, c.invalid[0].name.as_str()), ("PARSE", "Scale"));
    assert_eq!(c.decls.len(), 0);
}

#[test]
fn effects_are_required_and_checked_at_load() {
    let src = r#"
NoEffect(X:int):int = X
Twice(X:int)<reads><reads>:int = X
Both(X:int)<reads><transacts>:int = X
Writes(X:int)<writes>:int = X
Unknown(X:int)<pure>:int = X
OnlyDecides(X:int)<decides>:int = X > 1
Pure(X:int)<computes>:int = X * 2
ReadsInComputes(Id:string)<computes><decides>:string = Atlas.items[Id].name
WritesInReads()<reads><decides>:void = { set Atlas.list[0] = 1 }
CallsUp()<reads>:int = Pure(1) + Up(2)
Up(X:int)<transacts>:int = X
Fine()<reads><decides>:int = Atlas.joys["cash"].value + Pure(1)
DecidesFirst()<decides><reads>:int = Atlas.joys["cash"].value
UsesNoEffect()<computes>:int = NoEffect(1)
"#;
    let c = ld(src);
    let b: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(b, vec![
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
    for e in ["allocates", "converges", "predicts"] {
        let c = load(&format!("F()<computes><{}>:int = 1\n", e));
        assert_eq!(c.invalid[0].detail, format!("<{}> isn't an Exp7 effect", e));
    }
    assert_eq!(fns(&c), vec!["Pure", "Up", "Fine", "DecidesFirst"]);
    let (a, e) = (atlas(), j("{}"));
    assert_eq!(score(&c, "Fine", &e, &a), Ok(Val::Int(102)));
    assert_eq!(score(&c, "Pure", &j(r#"{"X":4}"#), &a), Ok(Val::Int(8)));
}

#[test]
fn named_parameters_are_always_given_and_have_no_defaults() {
    let src = r#"
Scale(X:int, ?By:int)<computes>:int = X * By
Ok()<computes>:int = Scale(2, ?By := 3)
Missing()<computes>:int = Scale(2)
Twice()<computes>:int = Scale(2, ?By := 3, ?By := 4)
Extra()<computes>:int = Scale(2, ?By := 3, ?To := 4)
OnBuiltin()<computes>:int = Min(1, 2, ?X := 3)
Order()<computes>:int = Scale(?By := 3, 2)
Swap(?By:int, X:int)<computes>:int = X
"#;
    let c = load(src);
    let b: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(b, vec![
        ("Missing", "ARITY", "?By isn't given"),
        ("Twice", "ARITY", "?By is given twice"),
        ("Extra", "ARITY", "Scale has no ?To"),
        ("OnBuiltin", "ARITY", "Min has no ?X"),
        ("Order", "PARSE", "expected \"?\", found 2"),
        ("Swap", "PARSE", "expected \"?\", found X"),
    ]);
    let a = atlas();
    assert_eq!(score(&c, "Ok", &j("{}"), &a), Ok(Val::Int(6)));
    // run as a score, named parameters come by name from the arguments, and every one has to be there
    assert_eq!(score(&c, "Scale", &j(r#"{"X":2,"By":5}"#), &a), Ok(Val::Int(10)));
    assert_eq!(score(&c, "Scale", &j(r#"{"X":2}"#), &a).unwrap_err().code, "ARG_MISSING");
}

#[test]
fn subscriptions_run_transacts_handlers_in_file_order() {
    let src = r#"
Bump()<transacts><decides>:void = { set Atlas.joys["fun"].value += 1 }
Look()<reads><decides>:int = Atlas.joys["fun"].value
Reset()<transacts><decides>:void = { if (Atlas.joys["fun"].value > 0) { set Atlas.joys["fun"].value = 0 } }
Broken()<transacts>:void = Atlas.list +
Go.Subscribe(Bump)
Go.Subscribe(Reset)
Go.Subscribe(Bump)
Go.Subscribe(Look)
Go.Subscribe(Nobody)
Go.Subscribe(Broken)
Other.Subscribe(Bump)
"#;
    let c = ld(src);
    let b: Vec<(u32, &str, &str, &str)> = c.invalid.iter().map(|b| (b.pos.line, b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(b, vec![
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

#[test]
fn old_atlas_reads_and_ops_just_fail() {
    // @ and the ops delta, add, remove and ref are gone: each fails to parse with a plain message, the rest loads
    let src = "A()<reads><decides>:int = @joys.fun.value\nB()<transacts><decides>:void = { delta Atlas.joys[\"fun\"].value += 1 }\nC()<transacts><decides>:void = { add Atlas.list 4 }\nD()<transacts><decides>:void = { remove Atlas.list 1 }\nE()<transacts><decides>:void = { ref Atlas.alts[\"car\"].pick = \"bike\" }\nF()<transacts><decides>:void = { set @joys.fun.value = 1 }\nOk()<reads><decides>:int = Atlas.joys[\"fun\"].value\n";
    let c = ld(src);
    assert_eq!(bad(&c), vec![("A", "PARSE"), ("B", "PARSE"), ("C", "PARSE"), ("D", "PARSE"), ("E", "PARSE"), ("F", "PARSE")]);
    for b in &c.invalid {
        for now in ["set ", "+=", "array", "instead", "use ", "write"] { assert!(!b.detail.contains(now), "{:?}", b.detail); }
    }
    assert_eq!(c.invalid[0].detail, "expected a value, found @");
    assert_eq!(fns(&c), vec!["Ok"]);
}

#[test]
fn set_on_the_atlas_proposes_ops() {
    assert_eq!(run(&on_e("set Atlas.joys[\"fun\"].value += 2\nset Atlas.joys[\"cash\"].value -= 30"), "E", "{}"), vec!["delta joys/fun/value 2; delta joys/cash/value -30"]);
    assert_eq!(run(&on_e("set Atlas.joys[\"fun\"].value *= 2\nset Atlas.rate /= 4.0"), "E", "{}"), vec!["set joys/fun/value 6; set rate 0.375"]);
    assert_eq!(run(&on_e("set Atlas.rate += 1.0\nset Atlas.rate -= 0.25"), "E", "{}"), vec!["delta rate 1; delta rate -0.25"]);
    assert_eq!(run(&on_e("set Atlas.rate /= 0.0"), "E", "{}"), vec!["failed DIV_ZERO"]);
    assert_eq!(run(&on_e("set Atlas.items[\"i8\"].notes += array{\"a\", \"b\"}"), "E", "{}"), vec![r#"add items/i8/notes "a"; add items/i8/notes "b""#]);
    assert_eq!(run(&on_e("set Atlas.items[\"i8\"].notes -= array{\"old\"}"), "E", "{}"), vec![r#"remove items/i8/notes "old""#]);
    // stricter than Verse: an item already in the list, or one not there to take out, fails
    assert_eq!(run(&on_e("set Atlas.items[\"i8\"].notes += array{\"old\"}"), "E", "{}"), vec!["failed IN_LIST"]);
    assert_eq!(run(&on_e("set Atlas.items[\"i8\"].notes -= array{\"new\"}"), "E", "{}"), vec!["failed MISSING"]);
    assert_eq!(run(&on_e("set Atlas.items[\"i8\"].name += \" club\""), "E", "{}"), vec![r#"set items/i8/name "Gym club""#]);
    assert_eq!(run(&on_e("set Atlas.alts[\"car\"].pick = \"bike\""), "E", "{}"), vec![r#"set alts/car/pick "bike""#]);
    // a set on a place that isn't there fails
    assert_eq!(run(&on_e("set Atlas.joys[\"nope\"].value += 1"), "E", "{}"), vec!["failed MISSING"]);
    // a later read sees the change
    assert_eq!(run(&on_e("set Atlas.joys[\"fun\"].value += 2\nAtlas.joys[\"fun\"].value = 5\nset Atlas.list[0] = Atlas.joys[\"fun\"].value"), "E", "{}"), vec!["delta joys/fun/value 2; set list/0 5"]);
    // a wrong kind, an option or a tuple is refused when the circuit loads; the Atlas holds JSON only
    for body in ["set Atlas.joys[\"fun\"].value += \"x\"", "set Atlas.joys[\"fun\"].value = option{1}", "set Atlas.joys[\"fun\"].value = (1, 2)",
        "set Atlas.joys[\"fun\"].value /= 2", "set Atlas.joys[\"fun\"].value = 1.0", "set Atlas.rate = 1"] {
        let c = ld(&on_e(body));
        // the subscription to the left-out handler is left out with it
        assert_eq!(bad(&c), vec![("H", "TYPE"), ("E", "CALLS_LEFT_OUT")], "{}", body);
    }
}

#[test]
fn vars_change_with_set_and_other_names_do_not() {
    let src = r#"
Total(L:[]float)<computes>:float = {
  var T:float = 0.0
  for (X : L) { set T += X }
  T
}
Twice(X:int)<computes>:int = { var Y:int = X; set Y *= 2; Y }
Joined(L:[]string)<computes>:string = { var S:string = ""; for (I -> X : L) { set S += "{I}:{X} " }; S }
Put(K:string)<computes><decides>:[string]int = { var M:[string]int = map{"a" => 1}; set M[K] = 2; set M["a"] += 10; M }
Swap()<computes><decides>:[]int = { var L:[]int = array{1, 2, 3}; set L[0] = 9; set L[2] -= 1; L }
Deep()<computes><decides>:[string][string]int = { var R:[string][string]int = map{"in" => map{"n" => 1}}; set R["in"]["n"] += 1; R }
"#;
    assert_eq!(score_of(src, "Total", r#"{"L":[1,2,3.5]}"#), Ok("6.5".into()));
    assert_eq!(score_of(src, "Twice", r#"{"X":4}"#), Ok("8".into()));
    assert_eq!(score_of(src, "Joined", r#"{"L":["a","b"]}"#), Ok(r#""0:a 1:b ""#.into()));
    assert_eq!(score_of(src, "Put", r#"{"K":"b"}"#), Ok(r#"{"a":11,"b":2}"#.into()));
    assert_eq!(score_of(src, "Swap", "{}"), Ok("[9,2,2]".into()));
    assert_eq!(score_of(src, "Deep", "{}"), Ok(r#"{"in":{"n":2}}"#.into()));
    let oor = "OutOfRange()<computes><decides>:[]int = { var L:[]int = array{1}; set L[3] = 0; L }\n";
    assert_eq!(code_of(oor, "OutOfRange", "{}"), Err("MISSING"));
    // only a var changes: not a parameter, a := name, an unknown name; a part of a var only in a failure context
    let c = load("A(X:int)<computes>:int = { set X = 1; X }\nB()<computes>:int = { Y := 1; set Y = 2; Y }\nC()<computes>:int = { set Z = 1; 0 }\nD()<computes>:[string]int = { var M:[string]int = map{}; set M[\"a\"] = 1; M }\nE()<computes>:float = { var N:float = 4.0; set N /= N; N }\nF()<computes>:int = { var var:int = 1; 0 }\nG()<computes>:int = { var V := 1; V }\nH()<computes><decides>:int = { var V:int = 4; set V /= 2; V }\nOk()<computes>:float = { var V:float = 1.0; set V /= 2.0; V }\n");
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("A", "NOT_VAR", "X isn't a var"),
        ("B", "NOT_VAR", "Y isn't a var"),
        ("C", "UNKNOWN_NAME", "Z isn't a parameter or a name bound with :=, : or var"),
        ("D", "FAILABLE_OUTSIDE", "set on a part of M can fail outside a failure context"),
        ("E", "FAILABLE_OUTSIDE", "dividing (by zero fails) can fail outside a failure context"),
        ("F", "PARSE", "expected a name, found var"),
        ("G", "PARSE", "expected \":\", found :="),
        ("H", "TYPE", "set /= can't take int and int"),
    ]);
    // changing a var needs no effect beyond <computes>; changing the Atlas needs <transacts>
    let c = ld("R()<reads><decides>:void = { set Atlas.joys[\"fun\"].value = 1 }\n");
    assert_eq!(c.invalid[0].detail, "R is <reads> and changes the Atlas with set");
    // a set in a for filter is refused
    let c = load("S()<computes>:[]int = { var T:int = 0; for (X : array{1}, set T = X) { X } }\n");
    assert_eq!((c.invalid[0].code, c.invalid[0].detail.as_str()), ("SET_IN_FILTER", "a set in a for filter"));
}

#[test]
fn a_failed_context_rolls_back_its_vars() {
    let src = r#"
IfBack()<computes>:int = { var X:int = 1; if (set X = 5, X > 10) { 0 } else { X } }
IfKeep()<computes>:int = { var X:int = 1; if (set X = 5, X > 2) { X } else { 0 } }
OrBack()<computes>:int = { var X:int = 1; Y := { set X = 7; 1 = 2 } or 0; X + Y }
NotBack()<computes>:int = { var X:int = 1; if (not { set X = 7; 1 }) { 0 } else { X } }
NotAlways()<computes>:int = { var X:int = 1; if (not { set X = 7; 1 = 2 }) { X } else { 0 } }
OptBack()<computes>:int = { var X:int = 1; O := option{ set X = 9; 1 = 2 }; X }
Nested()<computes>:int = { var X:int = 1; if (set X = 2, option{ set X = 3; 1 }?, X = 4) { 0 } else { X } }
"#;
    assert_eq!(score_of(src, "IfBack", "{}"), Ok("1".into()));
    assert_eq!(score_of(src, "IfKeep", "{}"), Ok("5".into()));
    assert_eq!(score_of(src, "OrBack", "{}"), Ok("1".into()));
    assert_eq!(score_of(src, "NotBack", "{}"), Ok("1".into()));
    assert_eq!(score_of(src, "NotAlways", "{}"), Ok("1".into()));
    assert_eq!(score_of(src, "OptBack", "{}"), Ok("1".into()));
    assert_eq!(score_of(src, "Nested", "{}"), Ok("1".into()));
    // the Atlas journal and the vars roll back together
    assert_eq!(run(&on_e("var N:int = 0\nif (set N = 1, set Atlas.joys[\"fun\"].value = 50, N > 1) { 0 }\nset Atlas.list[0] = N"), "E", "{}"), vec!["set list/0 0"]);
    // a for body is not a context: a var changed there stays changed
    let s = "Sum3()<computes>:int = { var T:int = 0; for (I := 1..3) { set T += I }; T }\n";
    assert_eq!(score_of(s, "Sum3", "{}"), Ok("6".into()));
}

#[test]
fn options_and_option_as_a_failure_context() {
    let src = r#"
Some()<computes><decides>:int = option{5}?
None()<computes><decides>:int = option{1 = 2}?
Fallse()<computes><decides>:logic = false?
Name(Id:string)<reads>:string = { O := option{Atlas.items[Id].name}; if (N := O?) { N } else { "none" } }
Inner()<computes><decides>:logic = option{false}?
Empty()<computes><decides>:int = { O:?int = false; O? }
"#;
    assert_eq!(score_of(src, "Some", "{}"), Ok("5".into()));
    assert_eq!(code_of(src, "None", "{}"), Err("FALSE"));
    assert_eq!(code_of(src, "Fallse", "{}"), Err("FALSE"));
    assert_eq!(score_of(src, "Name", r#"{"Id":"i7"}"#), Ok(r#""Rent""#.into()));
    assert_eq!(score_of(src, "Name", r#"{"Id":"i9"}"#), Ok(r#""none""#.into()));
    // an option holding false is not the empty option
    assert_eq!(score_of(src, "Inner", "{}"), Ok("false".into()));
    assert_eq!(code_of(src, "Empty", "{}"), Err("FALSE"));
    // a score can't give an option or a tuple (JSON can't carry them), and option{} needs a value
    let c = "O()<computes>:?int = option{1}\nT()<computes>:tuple(int, string) = (1, \"a\")\n";
    assert_eq!(score_of(c, "O", "{}"), Err(("JSON can't carry an option".into(), "TYPE")));
    assert_eq!(score_of(c, "T", "{}"), Err(("JSON can't carry a tuple".into(), "TYPE")));
    let e = load("E()<computes>:?int = option{ var Y:int = 1 }\n");
    assert_eq!((e.invalid[0].code, e.invalid[0].detail.as_str()), ("TYPE", "option{} is given nothing"));
    // a fault inside option{} is not caught
    assert_eq!(code_of("F()<computes>:?int = option{9223372036854775807 + 1}\n", "F", "{}"), Err("OVERFLOW"));
}

#[test]
fn maps_and_tuples() {
    let src = r#"
Get(K:string)<computes><decides>:int = map{"a" => 1, "b" => 2}[K]
Pairs()<computes>:[]string = for (K -> V : map{"x" => 1, "y" => 2}) { "{K}={V}" }
Values()<reads><decides>:[]int = for (J : Atlas.joys) { J.value }
Names()<reads><decides>:[]string = for (Id -> I : Atlas.items) { "{Id} {I.name}" }
Size()<computes>:int = map{"a" => 1}.Length
Pick()<computes>:string = { T := (1, "a", array{2}); T(1) }
Second()<computes>:int = (3, 4)(1)
Twice()<computes>:[string]int = map{"a" => 1, "a" => 2}
"#;
    assert_eq!(score_of(src, "Get", r#"{"K":"b"}"#), Ok("2".into()));
    assert_eq!(code_of(src, "Get", r#"{"K":"c"}"#), Err("MISSING"));
    assert_eq!(score_of(src, "Pairs", "{}"), Ok(r#"["x=1","y=2"]"#.into()));
    assert_eq!(score_of(src, "Values", "{}"), Ok("[100,3]".into()));
    // i8 has no amount, so it isn't an item: the map is read without it, as if it weren't there
    assert_eq!(score_of(src, "Names", "{}"), Ok(r#"["i7 Rent"]"#.into()));
    assert_eq!(score_of(src, "Size", "{}"), Ok("1".into()));
    assert_eq!(score_of(src, "Pick", "{}"), Ok(r#""a""#.into()));
    assert_eq!(score_of(src, "Second", "{}"), Ok("4".into()));
    assert_eq!(score_of(src, "Twice", "{}"), Err((r#"the key "a" is given twice"#.into(), "KEY_TWICE")));
    // a tuple's item is read with an int written in the code, and it has to be there; a map's keys are strings
    let c = load("A()<computes>:int = { T := (1, 2); I := 0; T(I) }\nB()<computes>:int = (1, 2)(0.5)\nFar()<computes>:int = (3, 4)(2)\nNumKey()<computes>:[string]int = map{1 => 2}\nIntKeys(M:[int]string)<computes>:int = 1\n");
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("A", "NOT_A_FUNCTION", "T is a value, not a function"),
        ("B", "PARSE", "expected an int from 0, found 0.5"),
        ("Far", "TYPE", "the tuple has 2 items"),
        ("NumKey", "TYPE", "a map's key is string, not int"),
        ("IntKeys", "PARSE", "expected string, found int"),
    ]);
}

// ---------- V4: types like Verse ----------

#[test]
fn every_function_and_var_is_typed_and_old_untyped_forms_fail() {
    // no second spelling and no hint: a parameter, a result or a var without its type just fails
    let src = "A(X)<computes>:int = 1\nB()<computes> = 1\nC()<computes>:int = { var V := 1; V }\nD(X:int)<computes>:int = AsNumber[X]\nE()<computes>:numbr = 1\nOk(X:int)<computes>:int = X\n";
    let c = load(src);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("A", "PARSE", "expected \":\", found )"),
        ("B", "PARSE", "expected \":\", found ="),
        ("C", "PARSE", "expected \":\", found :="),
        ("D", "UNKNOWN_FUNCTION", "there is no function AsNumber"),
        ("E", "UNKNOWN_TYPE", "there is no type numbr"),
    ]);
    assert_eq!(fns(&c), vec!["Ok"]);
    // a function's result is checked against its body; void gives nothing and is only a result
    let c = load("R()<computes>:int = \"a\"\nV()<computes>:void = 1\nP(X:void)<computes>:int = 1\nL()<computes>:void = { X:void = 1 }\n");
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("R", "TYPE", "R's result is int, not string"),
        ("P", "TYPE", "void is only a function's result"),
        ("L", "TYPE", "void is only a function's result"),
    ]);
    // a map is indexed, not read with a field
    let c = ld("F()<reads><decides>:int = Atlas.joys.cash.value\n");
    assert_eq!((c.invalid[0].code, c.invalid[0].detail.as_str()), ("TYPE", ".cash reads a struct, not [string]joy"));
}

#[test]
fn ints_and_floats_are_kept_apart() {
    let c = load("A()<computes>:int = 1 + 1.0\nB()<computes><decides>:int = 1 < 1.0\nC()<computes>:float = 1\nD()<computes>:int = 1.0\nE()<computes>:float = 2 * 0.5\nF()<computes>:float = 0.5 * 2\nG()<computes>:string = \"a\" + 1\nH()<computes>:float = Min(1, 2.0)\nI()<computes>:int = -2.5\n");
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("A", "TYPE", "+ can't take int and float"),
        ("B", "TYPE", "can't compare int and float"),
        ("C", "TYPE", "C's result is float, not int"),
        ("D", "TYPE", "D's result is int, not float"),
        ("G", "TYPE", "+ can't take string and int"),
        ("H", "TYPE", "Min can't take int and float"),
        ("I", "TYPE", "I's result is int, not float"),
    ]);
    assert_eq!(fns(&c), vec!["E", "F"]);
}

#[test]
fn ints_are_64_bits_and_cross_json_within_2_53() {
    let src = r#"
Big()<computes>:int = 9223372036854775807
Over()<computes>:int = 9223372036854775807 + 1
Under()<computes>:int = -9223372036854775807 - 2
Neg()<computes>:int = { X:int = -9223372036854775807 - 1; -X }
Times(X:int)<computes>:int = X * X
Fine()<computes>:int = 9007199254740991
Echo(X:int)<computes>:int = X
Mul(X:float)<computes>:float = X * 1e0
"#;
    let src = &src.replace("Mul(X:float)<computes>:float = X * 1e0\n", "");
    // inside the language an int is 64 bits; going past them is a fault (the rule fails alone)
    assert_eq!(score_of(src, "Big", "{}").map_err(|e| e.1), Err("NUMBER"));
    assert_eq!(code_of(src, "Over", "{}"), Err("OVERFLOW"));
    assert_eq!(code_of(src, "Under", "{}"), Err("OVERFLOW"));
    assert_eq!(code_of(src, "Neg", "{}"), Err("OVERFLOW"));
    assert_eq!(code_of(src, "Times", r#"{"X":4294967296}"#), Err("OVERFLOW"));
    assert_eq!(score_of(src, "Times", r#"{"X":3037000499}"#).map_err(|e| e.1), Err("NUMBER"));
    // an int read from JSON or written out stays within 2^53, which a JSON reader holds exactly
    assert_eq!(score_of(src, "Fine", "{}"), Ok("9007199254740991".into()));
    assert_eq!(score_of(src, "Echo", r#"{"X":9007199254740991}"#), Ok("9007199254740991".into()));
    assert_eq!(code_of(src, "Echo", r#"{"X":9007199254740992}"#), Err("ARG_TYPE"));
    assert_eq!(code_of(src, "Echo", r#"{"X":2.5}"#), Err("ARG_TYPE"));
    assert_eq!(score_of(src, "Echo", r#"{"X":2.0}"#), Ok("2".into()));
    assert_eq!(run(&on_e("set Atlas.list[0] = 9007199254740991 + 1"), "E", "{}"), vec!["failed NUMBER"]);
    // a number too large for an int, written in the code, doesn't parse
    assert_eq!(load("F()<computes>:int = 9223372036854775808\n").invalid[0].detail, "number 9223372036854775808 is too large for an int");
}

#[test]
fn dividing_ints_gives_a_rational() {
    let src = r#"
F(A:int, B:int)<computes><decides>:int = Floor[A / B]
C(A:int, B:int)<computes><decides>:int = Ceil[A / B]
Same()<computes><decides>:rational = { X := 2 / 4; Y := 1 / 2; X = Y }
R()<computes><decides>:rational = 1 / 3
"#;
    for (a, b, f, c) in [(7, 2, 3, 4), (-7, 2, -4, -3), (7, -2, -4, -3), (6, 3, 2, 2), (0, 5, 0, 0)] {
        assert_eq!(score_of(src, "F", &format!(r#"{{"A":{},"B":{}}}"#, a, b)), Ok(f.to_string()), "Floor[{}/{}]", a, b);
        assert_eq!(score_of(src, "C", &format!(r#"{{"A":{},"B":{}}}"#, a, b)), Ok(c.to_string()), "Ceil[{}/{}]", a, b);
    }
    assert_eq!(code_of(src, "F", r#"{"A":1,"B":0}"#), Err("DIV_ZERO"));
    // rationals compare equal in lowest terms; JSON can't carry one
    assert_eq!(score_of(src, "Same", "{}"), Err(("JSON can't carry a rational".into(), "TYPE")));
    assert_eq!(score_of(src, "R", "{}"), Err(("JSON can't carry a rational".into(), "TYPE")));
    let c = load("A()<computes><decides>:int = Round[1 / 2]\nB()<computes><decides>:rational = { X := 1 / 2; Y := 1 / 3; X < Y }\nC()<computes><decides>:float = 1.0 / 2\n");
    let got: Vec<(&str, &str)> = bad(&c);
    assert_eq!(got, vec![("A", "TYPE"), ("B", "TYPE"), ("C", "TYPE")]);
}

#[test]
fn structs_have_every_field_given_and_no_defaults() {
    let src = r#"
point := struct{x:float, y:float}
line := struct{
  from:point
  to:point
  name:string
}
Make(X:float)<computes>:point = point{x := X, y := 2.0}
Long()<computes>:line = line{
  from := point{x := 0.0, y := 0.0}
  to := point{y := 4.0, x := 3.0}
  name := "diag"
}
Width()<computes>:float = { L := Long(); L.to.x - L.from.x }
Moved(P:point)<computes>:point = { var Q:point = P; set Q.x += 1.0; Q }
Equal()<computes><decides>:point = point{x := 1.0, y := 2.0} = Make(1.0)
"#;
    assert_eq!(score_of(src, "Make", "{}".replace("{}", r#"{"X":1}"#).as_str()), Ok(r#"{"x":1,"y":2}"#.into()));
    assert_eq!(score_of(src, "Long", "{}"), Ok(r#"{"from":{"x":0,"y":0},"to":{"x":3,"y":4},"name":"diag"}"#.into()));
    assert_eq!(score_of(src, "Width", "{}"), Ok("3".into()));
    assert_eq!(score_of(src, "Moved", r#"{"P":{"x":1,"y":2,"extra":true}}"#), Ok(r#"{"x":2,"y":2}"#.into()));
    assert_eq!(code_of(src, "Moved", r#"{"P":{"x":1}}"#), Err("ARG_TYPE"));
    assert_eq!(score_of(src, "Equal", "{}"), Ok(r#"{"x":1,"y":2}"#.into()));
    let c = load(r#"
point := struct{x:float, y:float}
Missing()<computes>:point = point{x := 1.0}
Twice()<computes>:point = point{x := 1.0, x := 2.0, y := 0.0}
Extra()<computes>:point = point{x := 1.0, y := 2.0, z := 3.0}
Wrong()<computes>:point = point{x := 1, y := 2.0}
NoStruct()<computes>:float = shape{x := 1.0}
Field()<computes>:float = { P := point{x := 1.0, y := 2.0}; P.z }
withdefault := struct{x:float = 0.0}
self := struct{x:float, me:self}
pair := struct{a:ring}
ring := struct{b:pair}
listed := struct{kids:[]listed}
int := struct{x:int}
point := struct{z:int}
blank := struct{}
"#);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("Missing", "FIELDS", "y isn't given"),
        ("Twice", "FIELDS", "x is given twice"),
        ("Extra", "UNKNOWN_FIELD", "point has no field z"),
        ("Wrong", "TYPE", "x is float, not int"),
        ("NoStruct", "UNKNOWN_TYPE", "there is no type shape"),
        ("Field", "UNKNOWN_FIELD", "point has no field z"),
        ("withdefault", "PARSE", "expected \",\", a new line or \"}\", found ="),
        ("self", "TYPE", "self holds itself through me"),
        ("pair", "TYPE", "pair holds itself through a"),
        ("ring", "USES_LEFT_OUT", "uses pair, which was left out"),
        ("int", "NAME_TAKEN", "int is already a name"),
        ("point", "NAME_TAKEN", "point is declared twice; the first one is kept"),
    ]);
    // a struct may hold a list or map of itself (it can be empty)
    assert!(c.decls.iter().any(|d| d.name() == "listed") && c.decls.iter().any(|d| d.name() == "blank"));
}

#[test]
fn enums_are_their_values_and_cross_json_as_text() {
    let src = r#"
size := enum{small, medium, large}
Pick(Big:logic)<computes>:size = if (Big?) { size.large } else { size.small }
IsSmall(S:size)<computes><decides>:size = S = size.small
Sizes()<computes>:[]size = array{size.small, size.medium}
Name(S:size)<computes>:string = if (S = size.medium) { "m" } else { "other" }
"#;
    assert_eq!(score_of(src, "Pick", r#"{"Big":true}"#), Ok(r#""large""#.into()));
    assert_eq!(score_of(src, "IsSmall", r#"{"S":"small"}"#), Ok(r#""small""#.into()));
    assert_eq!(code_of(src, "IsSmall", r#"{"S":"large"}"#), Err("FALSE"));
    assert_eq!(code_of(src, "IsSmall", r#"{"S":"tiny"}"#), Err("ARG_TYPE"));
    assert_eq!(score_of(src, "Sizes", "{}"), Ok(r#"["small","medium"]"#.into()));
    assert_eq!(score_of(src, "Name", r#"{"S":"medium"}"#), Ok(r#""m""#.into()));
    let c = load(r#"
size := enum{small, large}
color := enum{red}
Unknown()<computes>:size = size.huge
Mixed()<computes><decides>:size = size.small = color.red
AsText()<computes>:string = "{size.small}"
Twice := enum{a, a}
none := enum{}
"#);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("Unknown", "UNKNOWN_FIELD", "size has no value huge"),
        ("Mixed", "TYPE", "can't compare size and color"),
        ("AsText", "TYPE", "{} in text takes an int, a float or a string, not size"),
        ("Twice", "NAME_TAKEN", "a is named twice"),
        ("none", "NAME_TAKEN", "none has no values"),
    ]);
}

#[test]
fn the_atlas_has_the_shape_of_the_atlas_struct() {
    // reading or changing the Atlas needs the shape; a place the shape doesn't name is refused at load
    let c = load("A()<reads><decides>:int = Atlas.list[0]\n");
    assert_eq!((c.invalid[0].code, c.invalid[0].detail.as_str()), ("NO_ATLAS", "the circuit declares no atlas struct"));
    let c = ld("A()<reads><decides>:int = Atlas.nope\nB()<reads><decides>:string = Atlas.items[1].name\nC()<reads><decides>:int = Atlas.list[\"0\"]\n");
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("A", "UNKNOWN_FIELD", "atlas has no field nope"),
        ("B", "TYPE", "a map's key is string, not int"),
        ("C", "TYPE", "a list's index is int, not string"),
    ]);
    // the atlas holds only what JSON carries: an option only as a struct's own field (phase O1)
    let c = load("atlas := struct{a:[]?int}\nF()<reads><decides>:int = Atlas.a[0]?\n");
    assert_eq!(bad(&c), vec![("atlas", "TYPE"), ("F", "USES_LEFT_OUT")]);
    assert_eq!(c.invalid[0].detail, "the Atlas can't hold ?int");
    let c = load("atlas := struct{a:??int}\n");
    assert_eq!(c.invalid[0].detail, "the Atlas can't hold ??int");
    // what is in the Atlas is read as its declared type: a value that doesn't fit isn't there (SHAPE), a map entry
    // that doesn't fit is left out of the map, a list with an item that doesn't fit doesn't fit as a whole
    let src = r#"
Value(J:string)<reads><decides>:int = Atlas.joys[J].value
Joys()<reads><decides>:[]string = Keys(Atlas.joys)
List()<reads><decides>:[]int = Atlas.list
Item()<reads><decides>:int = Atlas.list[1]
Mood()<reads><decides>:string = Atlas.clock.joy
"#;
    let c = ld(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = j(r#"{"joys":{"cash":{"value":"lots","spent":0},"fun":{"value":3,"spent":0},"odd":{"value":1.5,"spent":0}},
        "list":[1,"two",3],"clock":{"on":true,"paused":false,"joy":7}}"#);
    let s = |n: &str, args: &str| score(&c, n, &j(args), &a).map(|v| json::to_string(&v)).map_err(|f| (f.code, f.hard));
    assert_eq!(s("Value", r#"{"J":"fun"}"#), Ok("3".into()));
    assert_eq!(s("Value", r#"{"J":"cash"}"#), Err(("SHAPE", false)));
    assert_eq!(s("Value", r#"{"J":"odd"}"#), Err(("SHAPE", false)));
    assert_eq!(s("Joys", "{}"), Ok(r#"["fun"]"#.into()));
    assert_eq!(s("List", "{}"), Err(("SHAPE", false)));
    assert_eq!(s("Item", "{}"), Err(("SHAPE", false)));
    assert_eq!(s("Mood", "{}"), Err(("SHAPE", false)));
    // a struct written to the Atlas is a record; a handler takes only what a request can give
    let w = "item2 := struct{name:string, amount:int, notes:[]string}\nAdd(Id:string)<transacts><decides>:void = { set Atlas.items[Id] = item{name := \"New\", amount := 1, notes := array{}} }\nE.Subscribe(Add)\n";
    assert_eq!(run(w, "E", r#"{"Id":"i9"}"#), vec![r#"set items/i9 {"name":"New","amount":1,"notes":[]}"#]);
    let h = ld("H(X:?int)<transacts><decides>:void = { set Atlas.list[0] = X? }\nE.Subscribe(H)\n");
    assert_eq!((h.invalid[0].code, h.invalid[0].detail.as_str()), ("TYPE", "H takes ?int, which a request can't give"));
}

#[test]
fn blocks_take_braces_an_indented_colon_or_a_dot() {
    let src = r#"
Lines(X:int)<computes>:int =
  Y := X + 1
  Y * 2
Dot(X:int)<computes>:int = block. X + 3
Colon(X:int)<computes>:int = block:
  Y := X * 3
  Y + 1
Then(X:int)<computes>:string = if (X > 2) then "big" else "small"
Mid(X:int)<computes>:string =
  if:
    X > 2
    X < 10
  then:
    "mid"
  else:
    "out"
Tens(N:int)<computes>:[]int =
  for:
    I := 1..N
    I <> 2
  do:
    I * 10
Opt()<computes><decides>:int = (option. 1 = 2)?
Some()<computes><decides>:int = (option. 4)?
pt := struct:
  x:int
  y:int
dir := enum:
  up
  down
Pts()<computes>:int = { P := pt{x := 1, y := 2}; P.x + P.y }
Up()<computes>:dir = dir.up
"#;
    assert_eq!(score_of(src, "Lines", r#"{"X":3}"#), Ok("8".into()));
    assert_eq!(score_of(src, "Dot", r#"{"X":3}"#), Ok("6".into()));
    assert_eq!(score_of(src, "Colon", r#"{"X":3}"#), Ok("10".into()));
    assert_eq!(score_of(src, "Then", r#"{"X":3}"#), Ok(r#""big""#.into()));
    assert_eq!(score_of(src, "Then", r#"{"X":1}"#), Ok(r#""small""#.into()));
    assert_eq!(score_of(src, "Mid", r#"{"X":3}"#), Ok(r#""mid""#.into()));
    assert_eq!(score_of(src, "Mid", r#"{"X":30}"#), Ok(r#""out""#.into()));
    assert_eq!(score_of(src, "Tens", r#"{"N":4}"#), Ok("[10,30,40]".into()));
    assert_eq!(code_of(src, "Opt", "{}"), Err("FALSE"));
    assert_eq!(score_of(src, "Some", "{}"), Ok("4".into()));
    assert_eq!(score_of(src, "Pts", "{}"), Ok("3".into()));
    assert_eq!(score_of(src, "Up", "{}"), Ok(r#""up""#.into()));
    // an indent is spaces; a block's lines share one indent; else, then and do line up with their header; the new
    // keywords aren't names
    let c = load("Tab()<computes>:int =\n\t1\nDeeper()<computes>:int =\n  X := 1\n    Y := 2\n  X\nElse(X:int)<computes>:int =\n  if (X > 1) then 1\n else 0\nDo()<computes>:[]int =\n  for:\n    I := 1..3\n   do:\n    I\nKw()<computes>:int = { loop := 1; loop }\nEmpty()<computes>:int = block:\nNone()<computes>:int = 1\n");
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("Tab", "PARSE", "a tab in a line's indent"),
        ("Deeper", "PARSE", "a line indented more than the line above it"),
        ("Else", "PARSE", "else isn't lined up with its if"),
        ("Do", "PARSE", "do isn't lined up with the line its header began on"),
        ("Kw", "PARSE", "expected \"{\", \":\" or \".\", found :="),
        ("Empty", "PARSE", "expected an indented line, found the end of the declaration"),
    ]);
    assert_eq!(fns(&c), vec!["None"]);
}

#[test]
fn case_matches_one_pattern_or_fails() {
    let src = r#"
size := enum{small, medium, large}
Name(S:size)<computes>:string = case (S) {size.small => "s", size.medium => "m", size.large => "l"}
Text(T:string)<computes><decides>:int =
  case (T):
    "one" => 1
    "two" => 2
Logic(B:logic)<computes>:int = case (B) {true => 1, false => 0}
Num(N:int)<computes>:string = case (N) {-1 => "neg", 0 => "zero", _ => "other"}
Or(T:string)<computes>:int = Text[T] or 0
"#;
    assert_eq!(score_of(src, "Name", r#"{"S":"medium"}"#), Ok(r#""m""#.into()));
    assert_eq!(score_of(src, "Text", r#"{"T":"two"}"#), Ok("2".into()));
    assert_eq!(code_of(src, "Text", r#"{"T":"three"}"#), Err("NO_MATCH"));
    assert_eq!(score_of(src, "Or", r#"{"T":"three"}"#), Ok("0".into()));
    assert_eq!(score_of(src, "Logic", r#"{"B":false}"#), Ok("0".into()));
    assert_eq!(score_of(src, "Num", r#"{"N":-1}"#), Ok(r#""neg""#.into()));
    assert_eq!(score_of(src, "Num", r#"{"N":7}"#), Ok(r#""other""#.into()));
    let c = load(r#"
size := enum{small, large}
Float(F:float)<computes>:int = case (F) { _ => 1 }
Kind(N:int)<computes>:int = case (N) { "a" => 1, _ => 0 }
Twice(N:int)<computes>:int = case (N) { 1 => 1, 1 => 2, _ => 0 }
Early(N:int)<computes>:int = case (N) { _ => 0, 1 => 1 }
AllEnum(S:size)<computes>:int = case (S) { size.small => 0, size.large => 1, _ => 2 }
AllLogic(B:logic)<computes>:int = case (B) { true => 0, false => 1, _ => 2 }
Some(N:int)<computes>:int = case (N) { 1 => 1 }
Huge(S:size)<computes>:int = case (S) { size.huge => 1, _ => 0 }
None(N:int)<computes>:int = case (N) {}
"#);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("Float", "TYPE", "case matches an int, a string, a logic value or an enum, not float"),
        ("Kind", "CASE", "a pattern that isn't int"),
        ("Twice", "CASE", "a pattern given twice"),
        ("Early", "CASE", "_ isn't the last pattern"),
        ("AllEnum", "CASE", "_ is never reached"),
        ("AllLogic", "CASE", "_ is never reached"),
        ("Some", "FAILABLE_OUTSIDE", "case (it fails when no pattern matches) can fail outside a failure context"),
        ("Huge", "UNKNOWN_FIELD", "size has no value huge"),
        ("None", "CASE", "a case with no arms"),
    ]);
}

#[test]
fn loop_break_and_return() {
    let src = r#"
Count(N:int)<computes>:int =
  var I:int = 0
  loop:
    if (I >= N) then break
    set I += 1
  I
Find(L:[]int, W:int)<computes>:int =
  for (I -> X : L):
    if (X = W) then return I
  -1
Inner()<computes>:int =
  var I:int = 0
  loop:
    set I += 1
    var J:int = 0
    loop:
      set J += 1
      if (J = 2) then break
    if (I = 3) then break
  I
Only()<computes>:int =
  var I:int = 0
  loop:
    set I += 1
    if (I = 5) then return I * 2
Spin()<computes>:int =
  loop:
    if (1 = 2) then break
  0
Stop(N:int)<transacts><decides>:void =
  if (N < 0) then return
  set Atlas.list[0] = N
E.Subscribe(Stop)
"#;
    assert_eq!(score_of(src, "Count", r#"{"N":4}"#), Ok("4".into()));
    assert_eq!(score_of(src, "Find", r#"{"L":[5,6,7],"W":7}"#), Ok("2".into()));
    assert_eq!(score_of(src, "Find", r#"{"L":[5,6,7],"W":9}"#), Ok("-1".into()));
    assert_eq!(score_of(src, "Inner", "{}"), Ok("3".into()));
    assert_eq!(score_of(src, "Only", "{}"), Ok("10".into()));
    // a loop runs under the step bound like everything else
    let c = ld(src);
    let f = score(&c, "Spin", &j("{}"), &atlas()).unwrap_err();
    assert_eq!((f.code, f.hard), ("LIMIT", true));
    assert_eq!(run(src, "E", r#"{"N":4}"#), vec!["set list/0 4"]);
    assert_eq!(run(src, "E", r#"{"N":-1}"#), vec![""]);
    let c = load(r#"
Outside()<computes>:int = { break; 0 }
ThroughFor()<computes>:[]int = { loop { for (I := 1..3) { break } }; array{} }
InCondition()<computes>:int = { loop { if (break) { 0 } }; 0 }
ReturnInCondition()<computes>:int = { if (return 1) { 0 } else { 2 } }
ReturnInOption()<computes>:int = { X := option{ return 1 }; 0 }
ReturnInOr()<computes>:int = { X := { return 1 } or 2; X }
ValueFromVoid()<computes>:void = { return 1 }
NothingFromInt()<computes>:int = { return }
WrongType()<computes>:int = { return "a" }
AfterReturn()<computes>:int = { return 1; 2 }
AfterBreak()<computes>:int = { loop { break; 1 }; 0 }
NoExit()<computes>:int = { loop { 1 }; 0 }
OnlyBreak()<computes>:int = { loop { break }; 0 }
"#);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("Outside", "BREAK", "break is outside a loop"),
        ("ThroughFor", "BREAK", "break can't leave a for"),
        ("InCondition", "BREAK", "break can't leave a condition"),
        ("ReturnInCondition", "RETURN", "return can't leave a condition"),
        ("ReturnInOption", "RETURN", "return can't leave an option"),
        ("ReturnInOr", "RETURN", "return can't leave or"),
        ("ValueFromVoid", "RETURN", "ValueFromVoid gives nothing, and return gives a value"),
        ("NothingFromInt", "RETURN", "NothingFromInt gives int, and return gives nothing"),
        ("WrongType", "TYPE", "WrongType's result is int, not string"),
        ("AfterReturn", "UNREACHABLE", "a statement after return"),
        ("AfterBreak", "UNREACHABLE", "a statement after break"),
        ("NoExit", "NO_EXIT", "a loop with no break or return"),
        ("OnlyBreak", "NO_EXIT", "a loop with nothing in it but break"),
    ]);
}

#[test]
fn defer_runs_last_first_when_its_block_ends() {
    let src = r#"
Order()<computes>:int =
  var X:int = 0
  block:
    defer. set X = X * 10 + 1
    defer. set X = X * 10 + 2
    set X = 5
  X
Kept()<computes>:int =
  var X:int = 1
  defer. set X = 100
  return X
Each()<computes>:int =
  var T:int = 0
  loop:
    defer. set T += 1
    if (T >= 3) then break
  T
"#;
    // the defers run after the block's last statement, the last one first
    assert_eq!(score_of(src, "Order", "{}"), Ok("521".into()));
    // a return's value is taken before the defers run
    assert_eq!(score_of(src, "Kept", "{}"), Ok("1".into()));
    // a break ends the loop's block, so its defers run too
    assert_eq!(score_of(src, "Each", "{}"), Ok("4".into()));
    let c = load(r#"
Empty()<computes>:int = { defer {}; 0 }
CanFail()<computes>:int = { defer { X := 1 / 0 }; 0 }
Breaks()<computes>:int = { loop { defer { break } }; 0 }
InCondition()<computes>:int = { if (defer { 1 }, 1 = 1) { 0 } else { 1 } }
Returns()<computes>:int = { defer { return 1 }; 0 }
"#);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("Empty", "DEFER", "an empty defer"),
        ("CanFail", "DEFER", "dividing (by zero fails) can fail inside a defer"),
        ("Breaks", "BREAK", "break can't leave a defer"),
        ("InCondition", "DEFER", "a defer in a condition"),
        ("Returns", "RETURN", "return can't leave a defer"),
    ]);
}

// ---------- phase V6: concurrency ----------
/// Helpers for the concurrency tests: `Put` adds N to Atlas.list (failing when it is there), `After` waits S seconds
/// on the request's clock and then puts N, `W` waits and gives N.
const TASKS: &str = r#"
Put(N:int)<transacts><decides>:void =
  set Atlas.list += array{N}
After(S:float, N:int)<transacts><suspends>:int =
  Sleep(S)
  if (Put[N]) {}
  N
W(S:float, N:int)<computes><suspends>:int =
  Sleep(S)
  N
"#;

#[test]
fn concurrency_runs_on_the_requests_clock() {
    let src = format!("{}{}", TASKS, r#"
Order()<transacts><suspends>:void =
  spawn{ After(2.0, 20) }
  spawn{ After(1.0, 10) }
  After(3.0, 30)
E1.Subscribe(Order)
Sync()<transacts><suspends>:void =
  T := sync:
    After(2.0, 20)
    After(1.0, 10)
  if (Put[T(0) + T(1)]) {}
E2.Subscribe(Sync)
Race()<transacts><suspends>:void =
  W := race:
    After(2.0, 20)
    After(1.0, 10)
  Sleep(5.0)
  if (Put[W + 1]) {}
E3.Subscribe(Race)
Rush()<transacts><suspends>:void =
  W := rush:
    After(2.0, 20)
    After(1.0, 10)
  if (Put[W + 1]) {}
  Sleep(5.0)
E4.Subscribe(Rush)
Branch()<transacts><suspends>:void =
  branch:
    After(1.0, 10)
    After(1.0, 11)
  Sleep(1.5)
  if (Put[100]) {}
E5.Subscribe(Branch)
Await()<transacts><suspends>:void =
  T := spawn{ After(1.0, 10) }
  V := T.Await()
  if (Put[V + 1]) {}
E6.Subscribe(Await)
Defers()<transacts><suspends>:void =
  race:
    block:
      defer:
        if (Put[7]) {}
      After(3.0, 30)
    After(1.0, 10)
E7.Subscribe(Defers)
Nested()<transacts><suspends>:void =
  race:
    block:
      sync:
        After(1.0, 41)
        After(5.0, 45)
      0
    After(2.0, 42)
E8.Subscribe(Nested)
Plain()<transacts>:void =
  spawn{ After(1.0, 63) }
  if (Put[64]) {}
E9.Subscribe(Plain)
Yield()<transacts><suspends>:void =
  spawn{ After(0.0, 51) }
  Sleep(0.0)
  if (Put[52]) {}
EA.Subscribe(Yield)
Copy()<computes><suspends>:int =
  var X:int = 5
  T := sync:
    block:
      var Y:int = X + 1
      W(1.0, Y)
    W(1.0, X)
  T(0) * 10 + T(1)
Cases()<computes><suspends>:int =
  var Total:int = 0
  for (I := 1..3):
    set Total = W(1.0, Total + I)
  case (Total):
    6 => W(1.0, 60)
    _ => 0
First()<computes><suspends>:int =
  race:
    W(2.0, 2)
    W(1.0, 1)
"#);
    // spawned tasks run beside the handler; each wakes when the clock reaches it
    assert_eq!(run(&src, "E1", "{}"), vec!["add list 10; add list 20; add list 30"]);
    // sync waits for every arm and gives their values in arm order
    assert_eq!(run(&src, "E2", "{}"), vec!["add list 10; add list 20; add list 30"]);
    // race gives the first arm to end and cancels the rest
    assert_eq!(run(&src, "E3", "{}"), vec!["add list 10; add list 11"]);
    // rush gives the first arm to end and leaves the rest running until the call ends
    assert_eq!(run(&src, "E4", "{}"), vec!["add list 10; add list 11; add list 20"]);
    // a branch runs beside its call and is cancelled when the call ends
    assert_eq!(run(&src, "E5", "{}"), vec!["add list 10; add list 100"]);
    assert_eq!(run(&src, "E6", "{}"), vec!["add list 10; add list 11"]);
    // a cancelled arm stops where it waits and runs its defers
    assert_eq!(run(&src, "E7", "{}"), vec!["add list 10; add list 7"]);
    // cancelling an arm cancels what it waits on
    assert_eq!(run(&src, "E8", "{}"), vec!["add list 41; add list 42"]);
    // a function that isn't <suspends> may spawn; what it starts runs after it
    assert_eq!(run(&src, "E9", "{}"), vec!["add list 64; add list 63"]);
    // Sleep(0.0) lets every task ready to run go first, in the order they went to sleep
    assert_eq!(run(&src, "EA", "{}"), vec!["add list 52; add list 51"]);
    // arms see the names as they are when the arms start
    assert_eq!(score_of(&src, "Copy", "{}"), Ok("65".into()));
    assert_eq!(score_of(&src, "Cases", "{}"), Ok("60".into()));
    assert_eq!(score_of(&src, "First", "{}"), Ok("1".into()));
}

#[test]
fn a_failing_task_fails_alone_and_bounds_hold() {
    let src = format!("{}{}", TASKS, r#"
Boom(S:float)<transacts><suspends>:int =
  Sleep(S)
  if (Put[99]) {}
  Abs(-9223372036854775807 - 1)
Fault()<transacts><suspends>:void =
  spawn{ Boom(1.0) }
  After(2.0, 20)
E1.Subscribe(Fault)
SyncFault()<transacts><suspends>:void =
  sync:
    Boom(1.0)
    After(2.0, 20)
E2.Subscribe(SyncFault)
RaceFault()<transacts><suspends>:void =
  W := race:
    Boom(1.0)
    After(2.0, 20)
  if (Put[W + 1]) {}
E3.Subscribe(RaceFault)
AllFail()<transacts><suspends>:void =
  race:
    Boom(2.0)
    Boom(1.0)
E4.Subscribe(AllFail)
AwaitFault()<transacts><suspends>:void =
  T := spawn{ Boom(1.0) }
  T.Await()
E5.Subscribe(AwaitFault)
Clock()<transacts><suspends>:void =
  Sleep(86400.5)
E6.Subscribe(Clock)
Negative()<transacts><suspends>:void =
  Sleep(-1.0)
E7.Subscribe(Negative)
Many()<transacts><suspends>:void =
  for (I := 1..2000):
    spawn{ After(1.0, I) }
E8.Subscribe(Many)
LateLimit()<transacts>:void =
  spawn{ After(90000.0, 1) }
E9.Subscribe(LateLimit)
Grow(S:float)<transacts><suspends>:int =
  if (Put[5]) {}
  Sleep(S)
  Abs(-9223372036854775807 - 1)
Take()<transacts><decides>:void =
  set Atlas.list -= array{5}
Undone()<transacts><suspends>:void =
  spawn{ Grow(2.0) }
  Sleep(1.0)
  if (Take[]) {}
  After(3.0, 30)
EA.Subscribe(Undone)
"#);
    // the spawned task faults alone: what it changed is rolled back, the handler carries on and lists it
    assert_eq!(run(&src, "E1", "{}"), vec!["add list 20 | failed OVERFLOW@15"]);
    // a change that needed what the failed task changed is left out too, listed as UNDONE where it was made
    assert_eq!(run(&src, "EA", "{}"), vec!["add list 30 | failed OVERFLOW@56, UNDONE@58"]);
    // whoever needs a failed task's value faults: sync when an arm faults
    let c = ld(&src);
    let out = fire(&c, "E2", &j("{}"), &atlas());
    match &out[0].1 { RuleOut::Failed(f) => assert_eq!((f.code, f.detail.as_str()), ("TASK", "an arm of sync failed: OVERFLOW at 15:3")), r => panic!("{:?}", r) }
    // race carries on with the arms left
    assert_eq!(run(&src, "E3", "{}"), vec!["add list 20; add list 21 | failed OVERFLOW@15"]);
    let out = fire(&c, "E4", &j("{}"), &atlas());
    match &out[0].1 { RuleOut::Failed(f) => assert_eq!(f.detail, "every arm of race failed, the first: OVERFLOW at 15:3"), r => panic!("{:?}", r) }
    let out = fire(&c, "E5", &j("{}"), &atlas());
    match &out[0].1 { RuleOut::Failed(f) => assert_eq!((f.code, f.detail.as_str()), ("TASK", "the task failed: OVERFLOW at 15:3")), r => panic!("{:?}", r) }
    // bounds: the clock, the number of tasks; reaching one fails the whole handler, even in a spawned task
    assert_eq!(run(&src, "E6", "{}"), vec!["failed LIMIT"]);
    assert_eq!(run(&src, "E7", "{}"), vec!["failed TIME"]);
    assert_eq!(run(&src, "E8", "{}"), vec!["failed LIMIT"]);
    assert_eq!(run(&src, "E9", "{}"), vec!["failed LIMIT"]);
    // the answer lists the tasks that failed alone
    let req = format!(r#"{{"op":"fire","owns":["joys","items","alts","clock","list","rate"],"listed":[],"libs":{{}},"src":{},"event":"E1","args":{{}},"atlas":{}}}"#, json::to_string(&Val::Str(format!("{}\n{}", src, SHAPE))), json::to_string(&atlas()));
    let a = handle(&req);
    assert!(a.contains(r#""failed_tasks":[{"code":"OVERFLOW","kind":"fault","line":15,"col":3"#), "{}", a);
}

#[test]
fn concurrency_is_checked_at_load() {
    let c = load(r#"
W(S:float)<computes><suspends>:int =
  Sleep(S)
  1
NotSusp()<computes>:int =
  Sleep(1.0)
  1
CallsW()<computes>:int =
  W(1.0)
Both()<computes><suspends><decides>:int = 1
Larger()<computes><suspends>:int =
  W(1.0) + 1
InCond()<computes><suspends>:int =
  if (W(1.0) > 0) then 1 else 2
InDefer()<computes><suspends>:int =
  defer:
    Sleep(1.0)
  1
OneArm()<computes><suspends>:int =
  race:
    W(1.0)
NoSuspArm()<computes><suspends>:int =
  race:
    W(1.0)
    2
SetOuter()<computes><suspends>:int =
  var X:int = 0
  sync:
    block:
      set X = 1
      W(1.0)
    W(2.0)
  X
BreakArm()<computes><suspends>:int =
  loop:
    race:
      block:
        W(1.0)
        break
      W(1.0)
  1
EmptyBranch()<computes><suspends>:void =
  branch:
    X := 1
SpawnPlain()<computes>:int =
  spawn{ NotSusp() }
  1
SpawnTwo()<computes>:int =
  spawn{ W(1.0); W(2.0) }
  1
SpawnInCond()<computes><decides>:int =
  if (spawn{ W(1.0) }) then 1 else 2
AwaitPlain(T:task(int))<computes>:int = T.Await()
AwaitBad()<computes><suspends>:int = 1.Await()
Mixed()<computes><suspends>:int =
  race:
    W(1.0)
    block:
      Sleep(1.0)
      "a"
FromPlain()<computes>:task(int) = spawn{ W(1.0) }
Given(T:task(int))<transacts>:void = {}
E.Subscribe(Given)
"#);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("NotSusp", "EFFECT", "NotSusp isn't <suspends> and calls Sleep"),
        ("CallsW", "EFFECT", "CallsW isn't <suspends> and calls W, which is <suspends>"),
        ("Both", "EFFECT", "Both is <suspends> and <decides>"),
        ("Larger", "SUSPENDS", "calling W suspends inside a larger expression"),
        ("InCond", "SUSPENDS", "calling W suspends inside a failure context"),
        ("InDefer", "SUSPENDS", "Sleep suspends inside a defer"),
        ("OneArm", "ARMS", "race has fewer than two arms"),
        ("NoSuspArm", "ARMS", "an arm of race that doesn't suspend"),
        ("SetOuter", "ARM_SET", "set on X, which is outside an arm of sync"),
        ("BreakArm", "BREAK", "break can't leave an arm of race"),
        ("EmptyBranch", "ARMS", "a branch with nothing that suspends"),
        ("SpawnPlain", "SPAWN", "spawn takes one call to a <suspends> function"),
        ("SpawnTwo", "SPAWN", "spawn takes one call to a <suspends> function"),
        ("SpawnInCond", "SPAWN", "spawn inside a failure context"),
        ("AwaitPlain", "EFFECT", "AwaitPlain isn't <suspends> and uses Await"),
        ("AwaitBad", "TYPE", "Await waits for a task, not int"),
        ("Mixed", "TYPE", "race's arms give int and string"),
        ("E", "TYPE", "Given takes task(int), which a request can't give"),
    ]);
    // a task is never saved: the Atlas and a request's arguments can't carry one
    assert_eq!(fns(&c), vec!["W", "FromPlain", "Given"]);
    let c = load("atlas := struct{t:task(int)}\n");
    assert_eq!(c.invalid.iter().map(|b| (b.code, b.detail.as_str())).collect::<Vec<_>>(), vec![("TYPE", "the Atlas can't hold task(int)")]);
}

// ---------- phase V7: modules and access specifiers ----------

/// A circuit another app shares: made-up pieces, a public module and an internal one.
const SHARED: &str = "Money<public> := module:
    cents<public> := struct{Whole:int, Part:int}
    side<public> := enum{In, Out}
    Total<public>(L:[]int)<computes>:int = Sum(L) + Bump(0)
    Bump<internal>(X:int)<computes>:int = X
    Signed<public>(X:int, S:side)<computes>:int = case (S) { side.In => X, side.Out => -X }
    Cash<public>()<reads><decides>:int = Atlas.joys[\"cash\"].value
    Make<public>(W:int)<computes>:cents = cents{Whole := W, Part := 0}
Hidden<internal> := module:
    Secret<public>()<computes>:int = 7
Top()<computes>:int = 1
";
fn lw(src: &str) -> Circuit { load_with(&format!("{}\n{}", src, SHAPE), &[("shared".into(), SHARED.into())]) }

#[test]
fn modules_in_one_circuit() {
    let c = ld("Geo<public> := module:
    pt<public> := struct{X:int, Y:int}
    dir<public> := enum{Up, Down}
    Add<public>(A:pt, B:pt)<computes>:pt = pt{X := A.X + B.X, Y := A.Y + B.Y}
    Twice<public>(X:int)<computes><decides>:int = Half(X) * 4 > 0
    Half<internal>(X:int)<computes>:int = X
    Pick<public>(D:dir)<computes>:int =
        case (D):
            dir.Up => 1
            dir.Down => 2
Far()<computes>:int = Geo.Add(Geo.pt{X := 1, Y := 2}, Geo.pt{X := 3, Y := 4}).X
Up()<computes><decides>:int = Geo.Pick(Geo.dir.Up) + Geo.Twice[5]
Kind(D:Geo.dir)<computes>:int = case (D) { Geo.dir.Up => 10, Geo.dir.Down => 20 }
");
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    assert_eq!(fns(&c), vec!["Geo.Add", "Geo.Twice", "Geo.Half", "Geo.Pick", "Far", "Up", "Kind"]);
    assert_eq!(score(&c, "Far", &j("{}"), &atlas()).map(|v| json::to_string(&v)).ok(), Some("4".into()));
    assert_eq!(score(&c, "Up", &j("{}"), &atlas()).map(|v| json::to_string(&v)).ok(), Some("21".into()));
    assert_eq!(score(&c, "Kind", &j(r#"{"D":"Down"}"#), &atlas()).map(|v| json::to_string(&v)).ok(), Some("20".into()));
    // a public member scores by its name; an internal one doesn't
    assert_eq!(score(&c, "Geo.Twice", &j(r#"{"X":2}"#), &atlas()).map(|v| json::to_string(&v)).ok(), Some("8".into()));
    assert_eq!(score(&c, "Geo.Half", &j(r#"{"X":2}"#), &atlas()).map_err(|f| f.code).err(), Some("UNKNOWN_SCORE"));
}

#[test]
fn using_brings_in_a_module() {
    // its own module, and another circuit's public module
    let c = lw("using { /shared/Money }
Spend(L:[]int)<computes>:int = Total(L) + Money.Total(L)
Out(X:int)<computes>:int = Signed(X, side.Out)
Have()<reads><decides>:int = Cash[]
Whole()<computes>:int = Make(3).Whole
mine := struct{C:Money.cents}
");
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let sc = |n: &str, a: &str| score(&c, n, &j(a), &atlas()).map(|v| json::to_string(&v)).map_err(|f| f.code);
    assert_eq!(sc("Spend", r#"{"L":[1,2]}"#), Ok("6".into()));
    assert_eq!(sc("Out", r#"{"X":4}"#), Ok("-4".into()));
    assert_eq!(sc("Have", "{}"), Ok("100".into()));
    assert_eq!(sc("Whole", "{}"), Ok("3".into()));
    // only what it reaches is brought in: Hidden, Top and Money's unused members are not
    let names: Vec<&str> = c.decls.iter().map(|d| d.name()).filter(|n| n.starts_with('/')).collect();
    assert_eq!(names, vec!["/shared/Money.cents", "/shared/Money.Make", "/shared/Money.Cash", "/shared/Money.side", "/shared/Money.Signed", "/shared/Money.Total", "/shared/Money.Bump"]);
    // another circuit's members don't score from here
    assert_eq!(sc("/shared/Money.Total", r#"{"L":[1]}"#), Err("UNKNOWN_SCORE"));
}

#[test]
fn access_is_checked_where_a_name_is_written() {
    // an internal member, an internal module of another circuit, a module that isn't there, a lib not carried
    let c = lw("using { /shared/Money }
A()<computes>:int = Money.Bump(1)
B()<computes>:int = Bump(1)
C()<computes>:int = 2
");
    assert_eq!(bad(&c), vec![("A", "ACCESS"), ("B", "ACCESS")]);
    let c = lw("using { /shared/Hidden }\nusing { /shared/Nope }\nusing { /other/Money }\nusing { Nope }\nA()<computes>:int = 1\n");
    assert_eq!(bad(&c), vec![("/shared/Hidden", "ACCESS"), ("/shared/Nope", "NO_MODULE"), ("/other/Money", "NO_MODULE"), ("Nope", "NO_MODULE")]);
    assert_eq!(fns(&c), vec!["A"]);
    // without using, another circuit's module isn't a name here
    let c = lw("A()<computes>:int = Money.Total(array{1})\n");
    assert_eq!(bad(&c), vec![("A", "NO_MODULE")]);
    // internal is reachable only inside its own module, even in the same circuit
    let c = ld("M<public> := module:\n    In<internal>()<computes>:int = 1\n    Ok<public>()<computes>:int = In()\nA()<computes>:int = M.In()\nB()<computes>:int = M.Ok()\n");
    assert_eq!(bad(&c), vec![("A", "ACCESS")]);
    assert_eq!(fns(&c), vec!["M.In", "M.Ok", "B"]);
}

#[test]
fn specifiers_are_stricter_than_verse() {
    let c = ld("M<public> := module:
    A()<computes>:int = 1
    B<public><internal>()<computes>:int = 1
    C<private>()<computes>:int = 1
    D<protected>()<computes>:int = 1
    E<open>()<computes>:int = 1
    G<public>()<computes>:int = 1
N := module:
    X<public>()<computes>:int = 1
T<public>()<computes>:int = 1
");
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("M.A", "ACCESS", "M.A has no <public> or <internal>"),
        ("M.B", "ACCESS", "M.B has two access specifiers"),
        ("M.C", "ACCESS", "<private> isn't an Exp7 specifier"),
        ("M.D", "ACCESS", "<protected> isn't an Exp7 specifier"),
        ("M.E", "ACCESS", "there is no specifier <open>"),
        ("N", "ACCESS", "N has no <public> or <internal>"),
        ("T", "ACCESS", "T is outside a module and has an access specifier"),
    ]);
    assert_eq!(fns(&c), vec!["M.G"]);
}

#[test]
fn what_a_module_holds() {
    let c = ld("M<public> := module:
    N<public> := module:
        X<public>()<computes>:int = 1
    E.Subscribe(H)
    using { M }
    Y<public>()<computes>:int = 2
  Z<public>()<computes>:int = 3
");
    let got: Vec<(&str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code)).collect();
    assert_eq!(got, vec![("M.N", "MODULE"), ("M.E", "MODULE"), ("", "MODULE"), ("", "PARSE")]);
    assert_eq!(fns(&c), vec!["M.Y"]);
    // a module's members don't see the rest of their circuit
    let c = ld("Helper()<computes>:int = 1\nM<public> := module:\n    A<public>()<computes>:int = Helper()\n");
    assert_eq!(bad(&c), vec![("M.A", "UNKNOWN_NAME")]);
    // a module with nothing in it, a module named twice or like a function
    let c = ld("M<public> := module:\nF()<computes>:int = 1\nF<public> := module:\n    A<public>()<computes>:int = 1\nG<public> := module:\n    A<public>()<computes>:int = 1\nG<public> := module:\n    B<public>()<computes>:int = 1\n");
    assert_eq!(bad(&c), vec![("M", "PARSE"), ("F", "NAME_TAKEN"), ("G", "NAME_TAKEN")]);
    assert_eq!(fns(&c), vec!["F", "G.A"]);
}

#[test]
fn names_found_twice_are_refused_where_written() {
    let c = lw("using { /shared/Money }
using { Local }
Local<public> := module:
    Total<public>(L:[]int)<computes>:int = 0
Total(L:[]int)<computes>:int = 1
A()<computes>:int = Total(array{1})
B()<computes>:int = Money.Total(array{1}) + Local.Total(array{1})
C(Money:int)<computes>:int = Money
");
    assert_eq!(bad(&c), vec![("A", "AMBIGUOUS"), ("C", "NAME_TAKEN")]);
    assert_eq!(c.invalid[0].detail, "Total is in this circuit and Money and Local");
    // a module of another circuit named like one here
    let c = lw("using { /shared/Money }\nMoney<public> := module:\n    A<public>()<computes>:int = 1\n");
    assert_eq!(bad(&c), vec![("/shared/Money", "NAME_TAKEN")]);
}

#[test]
fn a_module_left_out_fails_only_its_users() {
    // a member that is wrong leaves out its users; the rest of the circuit carries on
    let c = ld("M<public> := module:
    Bad<public>()<computes>:int = Nope()
    Good<public>()<computes>:int = 2
A()<computes>:int = M.Bad()
B()<computes>:int = M.Good()
");
    assert_eq!(bad(&c), vec![("M.Bad", "UNKNOWN_FUNCTION"), ("A", "CALLS_LEFT_OUT")]);
    assert_eq!(fns(&c), vec!["M.Good", "B"]);
    // another circuit's member that doesn't fit this circuit's atlas is reported here, with its users
    let c = load_with("using { /shared/Money }\nA()<reads><decides>:int = Cash[]\nB()<computes>:int = Total(array{1})\natlas := struct{z:int}\n", &[("shared".into(), SHARED.into())]);
    assert_eq!(bad(&c), vec![("A", "CALLS_LEFT_OUT"), ("/shared/Money.Cash", "UNKNOWN_FIELD")]);
    assert_eq!(fns(&c), vec!["B", "/shared/Money.Total", "/shared/Money.Bump"]);
    // a whole module left out
    let c = ld("M := module:\n    A<public>()<computes>:int = 1\nB()<computes>:int = M.A()\nC()<computes>:int = 1\n");
    assert_eq!(bad(&c), vec![("M", "ACCESS"), ("B", "USES_LEFT_OUT")]);
}

#[test]
fn requests_carry_libs() {
    let src = json::to_string(&Val::Str("using { /shared/Money }\nS(L:[]int)<computes>:int = Total(L)\n".into()));
    let lib = json::to_string(&Val::Str(SHARED.into()));
    let a = handle(&format!(r#"{{"op":"score","owns":[],"listed":[],"libs":{{"shared":{{"src":{},"owns":[],"listed":[]}}}},"src":{},"name":"S","args":{{"L":[2,3]}},"atlas":{{}}}}"#, lib, src));
    assert!(a.contains(r#""value":5"#), "{}", a);
    let req = |rest: &str| handle(&format!(r#"{{"op":"check","src":""{}}}"#, rest));
    assert!(req(r#","owns":[],"listed":[]"#).contains("the request has no libs"));
    assert!(req(r#","listed":[],"libs":{}"#).contains("the request has no owns"));
    assert!(req(r#","owns":[],"libs":{}"#).contains("the request has no listed"));
    assert!(req(r#","owns":["a","a"],"listed":[],"libs":{}"#).contains("owns names a twice"));
    assert!(req(r#","owns":["a/b"],"listed":[],"libs":{}"#).contains("isn't a part's name"));
    assert!(req(r#","owns":[],"listed":["M.F"],"libs":{}"#).contains("isn't /circuit/Module.Function"));
    assert!(req(r#","owns":[],"listed":["/c/M"],"libs":{}"#).contains(r#""code":"REQUEST""#));
    assert!(req(r#","owns":[],"listed":[],"libs":{"a-b":{"src":"","owns":[],"listed":[]}}"#).contains(r#""code":"REQUEST""#));
    assert!(req(r#","owns":[],"listed":[],"libs":{"a":""}"#).contains("a lib is {src, owns, listed}"));
    assert!(req(r#","owns":[],"listed":[],"libs":{"a":{"src":""}}"#).contains("the request has no lib a's owns"));
    assert!(req(r#","owns":[],"listed":[],"libs":{"a":{"src":"","owns":[]}}"#).contains("the request has no lib a's listed"));
    let many_parts: Vec<String> = (0..257).map(|i| format!(r#""p{}""#, i)).collect();
    assert!(req(&format!(r#","owns":[{}],"listed":[],"libs":{{}}"#, many_parts.join(","))).contains("owns holds more than 256"));
    let many: Vec<String> = (0..17).map(|i| format!(r#""l{}":{{"src":"","owns":[],"listed":[]}}"#, i)).collect();
    assert!(req(&format!(r#","owns":[],"listed":[],"libs":{{{}}}"#, many.join(","))).contains("more than 16"));
}

#[test]
fn qualified_reads_keep_their_old_meaning() {
    // X.Y[i] and X.Y(0) on values are still an index and a tuple's item
    let c = ld("p := struct{L:[]int, T:tuple(int, int)}\nA(P:p)<computes><decides>:int = P.L[1] + P.T(0)\n");
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
}

// ---------- phase A1: apps in the atlas, one owner per part ----------

/// Made-up apps: "chores" owns the chores part and shares a write function and a reader; "ledger" owns its own part.
const CHORES: &str = "Tasks<public> := module:
    Done<public>(Name:string)<transacts><decides>:void = {
        Atlas.chores[Name]
        set Atlas.chores[Name].done = true
    }
    Count<public>()<reads><decides>:int = Atlas.chores.Length
    Grab<public>()<transacts><decides>:void = {
        set Atlas.ledger[\"x\"].amount = 1
    }
chore := struct{done:logic}
entry := struct{amount:int}
atlas := struct{chores:[string]chore, ledger:[string]entry}
";
const SHAPE_A1: &str = "chore := struct{done:logic}\nentry := struct{amount:int}\natlas := struct{chores:[string]chore, ledger:[string]entry}\n";
fn a1_atlas() -> Val { j(r#"{"chores":{"dishes":{"done":false}},"ledger":{"x":{"amount":0}}}"#) }
fn chores_lib(listed: &[&str]) -> Lib { Lib { name: "chores".into(), src: CHORES.into(), owns: parts(&["chores"]), listed: parts(listed) } }

#[test]
fn a_circuit_changes_only_the_parts_its_app_owns() {
    let src = format!("Mine(X:int)<transacts><decides>:void = {{\n  set Atlas.ledger[\"x\"].amount = X\n}}\nTheirs()<transacts><decides>:void = {{\n  set Atlas.chores[\"dishes\"].done = true\n}}\nPeek()<reads><decides>:int = Atlas.chores.Length\n{}", SHAPE_A1);
    let c = own(&src, &["ledger"]);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![("Theirs", "OWNER", "changes Atlas.chores, which this circuit doesn't own")]);
    assert_eq!(fns(&c), vec!["Mine", "Peek"]);
    // owning nothing: every set on the Atlas is refused, and reading still works
    let c = own(&src, &[]);
    assert_eq!(bad(&c), vec![("Mine", "OWNER"), ("Theirs", "OWNER")]);
    assert_eq!(score(&c, "Peek", &j("{}"), &a1_atlas()).ok().map(|v| json::to_string(&v)), Some("1".into()));
}

#[test]
fn a_module_shares_write_functions_that_others_list() {
    // chores' Done changes chores; ledger calls it only when ledger lists it
    let src = format!("using {{ /chores/Tasks }}\nFinish(N:string)<transacts><decides>:void = Done[N]\nE.Subscribe(Finish)\nHow()<reads><decides>:int = Count[]\n{}", SHAPE_A1);
    let c = load_app(&src, &parts(&["ledger"]), &parts(&["/chores/Tasks.Done"]), &[chores_lib(&[])]);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let out = fire(&c, "E", &j(r#"{"N":"dishes"}"#), &a1_atlas());
    assert_eq!(ops(&out[0].1), "set chores/dishes/done true");
    // not listed: the caller is left out, reading the shared reader still works
    let c = load_app(&src, &parts(&["ledger"]), &[], &[chores_lib(&[])]);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![("Finish", "UNLISTED", "calls /chores/Tasks.Done, a shared write function this circuit doesn't list"), ("E", "CALLS_LEFT_OUT", "calls Finish, which was left out")]);
    assert_eq!(fns(&c), vec!["How", "/chores/Tasks.Count", "/chores/Tasks.Done"]);
    // a shared write function that changes a part its own app doesn't own is left out where it is written, with its users
    let src = format!("using {{ /chores/Tasks }}\nTake()<transacts><decides>:void = Grab[]\n{}", SHAPE_A1);
    let c = load_app(&src, &parts(&["ledger"]), &parts(&["/chores/Tasks.Grab"]), &[chores_lib(&[])]);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![("Take", "CALLS_LEFT_OUT", "calls /chores/Tasks.Grab, which was left out"), ("/chores/Tasks.Grab", "OWNER", "changes Atlas.ledger, which circuit chores doesn't own")]);
    // a circuit's own shared write function needs no listing
    let c = own(&format!("{}E.Subscribe(Fin)\nFin()<transacts><decides>:void = Tasks.Done[\"dishes\"]\n", CHORES), &["chores"]);
    let got: Vec<(&str, &str)> = bad(&c);
    assert_eq!(got, vec![("Tasks.Grab", "OWNER")]);
    assert!(fns(&c).contains(&"Fin"));
}

#[test]
fn a_request_carries_what_each_circuit_owns_and_lists() {
    let src = format!("using {{ /chores/Tasks }}\nFinish(N:string)<transacts><decides>:void = Done[N]\nE.Subscribe(Finish)\n{}", SHAPE_A1);
    let lib = |listed: &str| format!(r#"{{"chores":{{"src":{},"owns":["chores"],"listed":[{}]}}}}"#, json::to_string(&Val::Str(CHORES.into())), listed);
    let req = |listed: &str| format!(r#"{{"op":"fire","owns":["ledger"],"listed":[{}],"libs":{},"src":{},"event":"E","args":{{"N":"dishes"}},"atlas":{}}}"#,
        listed, lib(""), json::to_string(&Val::Str(src.clone())), json::to_string(&a1_atlas()));
    let a = handle(&req(r#""/chores/Tasks.Done""#));
    assert!(a.contains(r#""ops":[{"op":"set","path":"chores/dishes/done","value":true}]"#), "{}", a);
    let a = handle(&req(""));
    assert!(a.contains(r#""code":"UNLISTED""#) && a.contains(r#""rules":[]"#), "{}", a);
}

#[test]
fn option_fields_are_saved_as_their_value_or_no_key() {
    // phase O1 (language 10): a struct's field may be an option. Saved, an empty option is a missing key and a full one
    // is its value; a key that is there and doesn't fit (null included) doesn't fit, as any field. No default, no upgrade.
    let shape = "
act := struct{name:string, at:?int, place:?spot}
spot := struct{city:string, note:?string}
atlas := struct{acts:[string]act, top:?string}
";
    let src = format!("{}{}", shape, r#"
At(A:string)<reads><decides>:int = Atlas.acts[A].at?
HasAt(A:string)<reads><decides>:logic = if (Atlas.acts[A].at?) then true else false
City(A:string)<reads><decides>:string = Atlas.acts[A].place?.city
Whole(A:string)<reads><decides>:act = Atlas.acts[A]
Names()<reads><decides>:[]string = Keys(Atlas.acts)
Top()<reads><decides>:string = Atlas.top?
Time(A:string, T:int)<transacts><decides>:void =
  set Atlas.acts[A].at = option{T}
Clear(A:string)<transacts><decides>:void =
  set Atlas.acts[A].at = false
Move(A:string, C:string)<transacts><decides>:void =
  set Atlas.acts[A].place = option{spot{city := C, note := false}}
New(A:string, N:string)<transacts><decides>:void =
  set Atlas.acts[A] = act{name := N, at := false, place := option{spot{city := "Oslo", note := option{"by the sea"}}}}
Untop()<transacts><decides>:void =
  set Atlas.top = false
ClearTwice(A:string)<transacts><decides>:void =
  set Atlas.acts[A].at = false
  set Atlas.acts[A].at = false
  Atlas.acts[A].at? = 0
SetThenRead(A:string)<transacts><decides>:void =
  set Atlas.acts[A].at = option{9}
  set Atlas.acts[A].name = "at {Atlas.acts[A].at?}"
  set Atlas.acts[A].at = false
  not Atlas.acts[A].at?
E.Subscribe(Time)
F.Subscribe(Clear)
G.Subscribe(Move)
H.Subscribe(New)
I.Subscribe(Untop)
J.Subscribe(ClearTwice)
K.Subscribe(SetThenRead)
Faulty(A:string)<transacts><suspends>:int =
  if (Clear[A]) {}
  Sleep(1.0)
  Abs(-9223372036854775807 - 1)
Both()<transacts><suspends>:void =
  spawn{ Faulty("run") }
  if (Untop[]) {}
  Sleep(2.0)
L.Subscribe(Both)
"#);
    let c = own(&src, &["acts", "top"]);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = j(r#"{"acts":{"run":{"name":"Run","at":7},"swim":{"name":"Swim"},"bad":{"name":"Bad","at":null},
        "odd":{"name":"Odd","at":"noon"},"trip":{"name":"Trip","place":{"city":"Rome"}}},"top":"hi"}"#);
    let s = |n: &str, args: &str| score(&c, n, &j(args), &a).map(|v| json::to_string(&v)).map_err(|f| (f.code, f.hard));
    // a full option is its value; an empty one (no key) fails the query alone
    assert_eq!(s("At", r#"{"A":"run"}"#), Ok("7".into()));
    assert_eq!(s("At", r#"{"A":"swim"}"#), Err(("FALSE", false)));
    assert_eq!(s("HasAt", r#"{"A":"swim"}"#), Ok("false".into()));
    // null and a wrong value don't fit: no upgrade, no default
    assert!(s("At", r#"{"A":"bad"}"#).is_err());
    assert_eq!(s("At", r#"{"A":"odd"}"#), Err(("SHAPE", false)));
    // a record that isn't there stays missing
    assert_eq!(s("At", r#"{"A":"nope"}"#), Err(("MISSING", false)));
    assert_eq!(s("City", r#"{"A":"trip"}"#), Ok(r#""Rome""#.into()));
    // a whole record comes back as JSON carries it: the empty fields are missing keys
    assert_eq!(s("Whole", r#"{"A":"trip"}"#), Ok(r#"{"name":"Trip","place":{"city":"Rome"}}"#.into()));
    assert_eq!(s("Whole", r#"{"A":"swim"}"#), Ok(r#"{"name":"Swim"}"#.into()));
    // a map entry whose option field doesn't fit is left out of the map, the others stay
    assert_eq!(s("Names", "{}"), Ok(r#"["run","swim","trip"]"#.into()));
    assert_eq!(s("Top", "{}"), Ok(r#""hi""#.into()));
    let f = |ev: &str, args: &str| fire(&c, ev, &j(args), &a).iter().map(|(_, r)| ops(r)).collect::<Vec<_>>();
    // setting a full option writes its value; emptying it drops the key
    assert_eq!(f("E", r#"{"A":"swim","T":5}"#), vec!["set acts/swim/at 5"]);
    assert_eq!(f("F", r#"{"A":"run"}"#), vec!["drop acts/run/at null"]);
    assert_eq!(f("G", r#"{"A":"run","C":"Oslo"}"#), vec![r#"set acts/run/place {"city":"Oslo"}"#]);
    assert_eq!(f("H", r#"{"A":"ski","N":"Ski"}"#), vec![r#"set acts/ski {"name":"Ski","place":{"city":"Oslo","note":"by the sea"}}"#]);
    assert_eq!(f("I", "{}"), vec!["drop top null"]);
    // emptying an empty option keeps it empty; the read after it sees it empty and fails, so nothing is kept
    assert_eq!(f("J", r#"{"A":"swim"}"#), vec!["failed FALSE"]);
    // a drop on a record that isn't there is missing
    assert_eq!(f("F", r#"{"A":"nope"}"#), vec!["failed MISSING"]);
    // a read after a set sees the new value, and a read after a drop sees it empty
    assert_eq!(f("K", r#"{"A":"swim"}"#), vec![r#"set acts/swim/at 9; set acts/swim/name "at 9"; drop acts/swim/at null"#]);
    // a task that fails alone has its drop rolled back; the handler's own drop is made again and kept
    assert_eq!(f("L", "{}"), vec!["drop top null | failed OVERFLOW@41"]);
}

#[test]
fn a_set_does_not_write_over_what_it_cannot_read() {
    // language 11: i8 has no amount, so it doesn't fit `item` and a read of the items map leaves it out. It is still the
    // person's: a set of the whole entry fails (SHAPE) and writes nothing; a new entry, or one that fits, is written.
    assert_eq!(run(&on_e("set Atlas.items[\"i8\"] = item{name := \"New\", amount := 1, notes := array{}}"), "E", "{}"), vec!["failed SHAPE"]);
    assert_eq!(run(&on_e("not option{Atlas.items[\"i8\"]}?\nset Atlas.items[\"i8\"] = item{name := \"New\", amount := 1, notes := array{}}"), "E", "{}"), vec!["failed SHAPE"]);
    assert_eq!(run(&on_e("set Atlas.items[\"i9\"] = item{name := \"New\", amount := 1, notes := array{}}"), "E", "{}"), vec![r#"set items/i9 {"name":"New","amount":1,"notes":[]}"#]);
    assert_eq!(run(&on_e("set Atlas.items[\"i7\"] = item{name := \"New\", amount := 1, notes := array{}}"), "E", "{}"), vec![r#"set items/i7 {"name":"New","amount":1,"notes":[]}"#]);
    // one field inside the entry is still written alone, as before
    assert_eq!(run(&on_e("set Atlas.items[\"i8\"].name = \"x\""), "E", "{}"), vec![r#"set items/i8/name "x""#]);
}

#[test]
fn sum_of_an_empty_float_list_is_a_float() {
    // the checker knows the list holds floats; the evaluator sees no values, so the call is marked (1.8.143)
    let s = "Add(L:[]float)<computes>:float = Sum(L) + 0.5\nNone()<computes><decides>:float = { T := Sum(for (X : array{1, 2}, X > 5) { 1.5 }); T <= 1.0; T }\nNoInts(L:[]int)<computes>:int = Sum(L)\nMore(L:[]float)<computes>:float = Sum(L)\n";
    assert_eq!(score_of(s, "Add", r#"{"L":[]}"#), Ok("0.5".into()));
    assert_eq!(score_of(s, "Add", r#"{"L":[1.5,2.25]}"#), Ok("4.25".into()));
    let zero = score_of("F()<computes>:float = 0.0\n", "F", "{}");
    assert!(zero.is_ok());
    assert_eq!(score_of(s, "None", "{}"), zero);
    assert_eq!(score_of(s, "NoInts", r#"{"L":[]}"#), Ok("0".into()));
    assert_eq!(score_of(s, "More", r#"{"L":[]}"#), zero);
}

#[test]
fn a_set_goes_into_a_full_option_and_a_struct_holds_itself_through_one() {
    // language 13: `?` in a set place goes into a full option (an empty one fails alone, MISSING); a struct holds itself
    // through an option field, so a chain of phases is a type; an `=` set doesn't write over what the circuit doesn't read
    let src = String::from(r#"mark := struct{amount:?float, note:?string}
phase := struct{date:?string, amount:?float, ex:?[string]mark, then:?phase}
item := struct{name:string, values:?phase}
atlas := struct{items:[string]item}
Amount(I:string, A:float)<transacts><decides>:void =
  set Atlas.items[I].values?.amount = option{A}
Clear(I:string)<transacts><decides>:void =
  set Atlas.items[I].values?.amount = false
Mark(I:string, K:string, A:float)<transacts><decides>:void =
  set Atlas.items[I].values?.ex?[K] = mark{amount := option{A}, note := false}
Note(I:string, K:string, N:string)<transacts><decides>:void =
  set Atlas.items[I].values?.ex?[K].note = option{N}
Deep(I:string, A:float)<transacts><decides>:void =
  set Atlas.items[I].values?.then?.then?.amount = option{A}
# the phase D steps down the chain from P, put in place of what is there
Swap(P:phase, D:int, N:phase)<computes><decides>:phase =
  if (D = 0) then N else:
    var Q:phase = P
    # option{} would catch the failure of a phase that isn't there, so the call comes first
    R := Swap[P.then?, D - 1, N]
    set Q.then = option{R}
    Q
At(I:string, D:int, A:float)<transacts><decides>:void =
  V := Atlas.items[I].values?
  W := Swap[V, D, phase{date := option{"2026-12-01"}, amount := option{A}, ex := false, then := false}]
  set Atlas.items[I].values = option{W}
Local(A:float)<computes><decides>:float =
  var P:?phase = option{phase{date := false, amount := option{1.0}, ex := false, then := false}}
  set P?.amount = option{A}
  P?.amount?
Empty()<computes><decides>:float =
  var P:?phase = false
  set P?.amount = option{2.0}
  1.0
Dates(I:string)<reads><decides>:[]string =
  V := Atlas.items[I].values?
  array{V.date?, V.then?.date?, V.then?.then?.date?}
E1.Subscribe(Amount)
E2.Subscribe(Clear)
E3.Subscribe(Mark)
E4.Subscribe(Note)
E5.Subscribe(Deep)
E6.Subscribe(At)
"#);
    let c = own(&src, &["items"]);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = j(r#"{"items":{
        "a":{"name":"A","values":{"date":"2026-11-01","amount":-5,"ex":{"2026-11-08":{"amount":-6}},
             "then":{"date":"2026-11-15","amount":-7,"then":{"date":"2026-11-22","amount":-8}}}},
        "b":{"name":"B"},
        "c":{"name":"C","values":{"date":"2026-11-01","color":"red","ex":{"2026-11-08":{"amount":-6,"was":null}}}}}}"#);
    let f = |ev: &str, args: &str| fire(&c, ev, &j(args), &a).iter().map(|(_, r)| ops(r)).collect::<Vec<_>>();
    let s = |n: &str, args: &str| score(&c, n, &j(args), &a).map(|v| json::to_string(&v)).map_err(|f| f.code);
    // one value of an item changes; an item with no values fails alone
    assert_eq!(f("E1", r#"{"I":"a","A":-9}"#), vec!["set items/a/values/amount -9"]);
    assert_eq!(f("E1", r#"{"I":"b","A":-9}"#), vec!["failed MISSING"]);
    assert_eq!(f("E2", r#"{"I":"a"}"#), vec!["drop items/a/values/amount null"]);
    // a map entry inside an option: written when the map is there, missing when it isn't
    assert_eq!(f("E3", r#"{"I":"a","K":"2026-11-08","A":-4}"#), vec![r#"set items/a/values/ex/2026-11-08 {"amount":-4}"#]);
    assert_eq!(f("E3", r#"{"I":"a","K":"2026-11-29","A":-4}"#), vec![r#"set items/a/values/ex/2026-11-29 {"amount":-4}"#]);
    // c's values hold a color the circuit doesn't name, and its mark a null: one field is still written alone ...
    assert_eq!(f("E1", r#"{"I":"c","A":-3}"#), vec!["set items/c/values/amount -3"]);
    assert_eq!(f("E4", r#"{"I":"c","K":"2026-11-08","N":"x"}"#), vec![r#"set items/c/values/ex/2026-11-08/note "x""#]);
    // ... and a set of the whole place fails rather than lose them (SHAPE)
    assert_eq!(f("E3", r#"{"I":"c","K":"2026-11-08","A":-4}"#), vec!["failed SHAPE"]);
    assert_eq!(f("E6", r#"{"I":"c","D":0,"A":1}"#), vec!["failed SHAPE"]);
    // a phase down the chain, by places written out or by a function that walks it
    assert_eq!(f("E5", r#"{"I":"a","A":-1}"#), vec!["set items/a/values/then/then/amount -1"]);
    assert_eq!(f("E6", r#"{"I":"a","D":2,"A":-2}"#), vec![concat!(r#"set items/a/values {"date":"2026-11-01","amount":-5,"ex":{"2026-11-08":{"amount":-6}},"#,
        r#""then":{"date":"2026-11-15","amount":-7,"then":{"date":"2026-12-01","amount":-2}}}"#)]);
    // past the chain's end fails alone
    assert_eq!(f("E6", r#"{"I":"a","D":4,"A":-2}"#), vec!["failed FALSE"]);
    assert_eq!(f("E6", r#"{"I":"a","D":3,"A":-2}"#), vec!["failed FALSE"]);
    assert_eq!(s("Dates", r#"{"I":"a"}"#), Ok(r#"["2026-11-01","2026-11-15","2026-11-22"]"#.into()));
    // a var's option, the same way
    assert_eq!(s("Local", r#"{"A":3.5}"#), Ok("3.5".into()));
    assert_eq!(s("Empty", "{}"), Err("MISSING"));
    // what the checker and the parser refuse
    let c = own(r#"item := struct{name:string, values:?item}
atlas := struct{items:[string]item}
A(I:string)<transacts><decides>:void = { set Atlas.items[I]?.name = "x" }
B(I:string)<transacts><decides>:void = { set Atlas.items[I].values?.nope = 1 }
C(I:string)<transacts><decides>:void = { set Atlas.items[I].values? = item{name := "x", values := false} }
D(I:string)<transacts>:void = { set Atlas.items[I].values?.name = "x" }
"#, &["items"]);
    let got: Vec<(&str, &str, &str)> = c.invalid.iter().map(|b| (b.name.as_str(), b.code, b.detail.as_str())).collect();
    assert_eq!(got, vec![
        ("A", "TYPE", "? goes into an option, not item"),
        ("B", "UNKNOWN_FIELD", "item has no field nope"),
        ("C", "PARSE", "a set place goes on after ?: X?.field or X?[K]"),
        ("D", "FAILABLE_OUTSIDE", "set on the Atlas can fail outside a failure context"),
    ]);
    // an else lined up with an if further out is that if's, after an inner if with none (language 13)
    let src = "F(X:int, Y:int)<computes>:int =\n  var R:int = 0\n  if (X > 1):\n    if (Y > 1):\n      set R = 2\n  else:\n    set R = 3\n  R\n";
    assert_eq!(score_of(src, "F", r#"{"X":2,"Y":2}"#), Ok("2".into()));
    assert_eq!(score_of(src, "F", r#"{"X":2,"Y":0}"#), Ok("0".into()));
    assert_eq!(score_of(src, "F", r#"{"X":0,"Y":2}"#), Ok("3".into()));
}

#[test]
fn minus_on_a_map_takes_entries_out_by_key() {
    // language 14: -= on a map of the Atlas drops each entry named; one not there fails (MISSING), one that doesn't read
    // as the map's type fails (SHAPE), and nothing is written either way
    assert_eq!(run(&on_e("set Atlas.items -= array{\"i7\"}"), "E", "{}"), vec!["drop items/i7 null"]);
    assert_eq!(run(&on_e("set Atlas.alts[\"car\"].opts -= array{\"bike\", \"lease\"}"), "E", "{}"), vec!["drop alts/car/opts/bike null; drop alts/car/opts/lease null"]);
    assert_eq!(run(&on_e("set Atlas.items -= array{\"nope\"}"), "E", "{}"), vec!["failed MISSING"]);
    assert_eq!(run(&on_e("set Atlas.items -= array{\"i7\", \"i7\"}"), "E", "{}"), vec!["failed MISSING"]);
    // i8 has no amount, so it doesn't read as item: the circuit doesn't take out what it can't read
    assert_eq!(run(&on_e("set Atlas.items -= array{\"i8\"}"), "E", "{}"), vec!["failed SHAPE"]);
    // a later read sees it gone
    assert_eq!(run(&on_e("set Atlas.items -= array{\"i7\"}\nnot option{Atlas.items[\"i7\"]}?\nset Atlas.rate = 2.0"), "E", "{}"), vec!["drop items/i7 null; set rate 2"]);
    // keys are text; += on a map isn't a thing
    for body in ["set Atlas.items -= array{1}", "set Atlas.items -= \"i7\"", "set Atlas.items += array{\"i7\"}"] {
        let c = ld(&on_e(body));
        assert_eq!(bad(&c)[0], ("H", "TYPE"), "{}", body);
    }
}


// ---------- runtime upgrade phase 1: bitwise and bit-vector operations ----------

#[test]
fn bitwise_operations_on_ints() {
    let src = "A(X:int, Y:int)<computes>:int = BitAnd(X, Y)\nO(X:int, Y:int)<computes>:int = BitOr(X, Y)\nX(X:int, Y:int)<computes>:int = BitXor(X, Y)\nN(X:int)<computes>:int = BitNot(X)\nP(X:int)<computes>:int = PopCount(X)\nL(X:int, Y:int)<computes><decides>:int = ShiftLeft[X, Y]\nR(X:int, Y:int)<computes><decides>:int = ShiftRight[X, Y]\nU(X:int, Y:int)<computes><decides>:int = ShiftRightLogical[X, Y]\nTop(X:int)<computes><decides>:int = ShiftRightLogical[ShiftLeft[X, 63], 63]\nGone(X:int)<computes><decides>:int = ShiftRight[ShiftLeft[X, 62], 62]\n";
    let c = load(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let a = atlas();
    let r = |name: &str, x: i64, y: i64| score(&c, name, &j(&format!(r#"{{"X":{},"Y":{}}}"#, x, y)), &a);
    assert_eq!(r("A", 0b1100, 0b1010, ), Ok(Val::Int(0b1000)));
    assert_eq!(r("O", 0b1100, 0b1010), Ok(Val::Int(0b1110)));
    assert_eq!(r("X", 0b1100, 0b1010), Ok(Val::Int(0b0110)));
    assert_eq!(r("N", 0, 0), Ok(Val::Int(-1)));
    assert_eq!(r("P", -1, 0), Ok(Val::Int(64)));
    assert_eq!(r("P", 0b1011, 0), Ok(Val::Int(3)));
    assert_eq!(r("L", 3, 4), Ok(Val::Int(48)));
    // inside the circuit an int is 64 bits; only an int given back across JSON is held to 2^53 (the JSON ceiling)
    assert_eq!(r("Top", 3, 0), Ok(Val::Int(1)), "bits shifted past the top are gone");
    assert_eq!(r("Gone", 7, 0), Ok(Val::Int(-1)), "and ShiftRight keeps the sign bit that came in");
    assert_eq!(r("L", 1, 62).unwrap_err().code, "NUMBER", "2^62 given back across JSON is past 2^53");
    assert_eq!(r("R", -8, 1), Ok(Val::Int(-4)), "ShiftRight keeps the sign");
    assert_eq!(r("U", -8, 60), Ok(Val::Int(15)), "ShiftRightLogical fills with zeros");
    for n in [-1, 64, 1000] {
        for f in ["L", "R", "U"] { assert_eq!(r(f, 1, n).unwrap_err().code, "SHIFT", "{} by {}", f, n); }
    }
}

#[test]
fn bitwise_operations_are_checked_at_load() {
    // a float, or a shift with no failure context, is refused when the circuit loads; the rest loads
    let c = load("A(X:float)<computes>:int = BitAnd(X, 1)\nB(X:int)<computes>:int = ShiftLeft[X, 1]\nC(X:int)<computes>:int = BitXor(X, 5)\n");
    let bad: Vec<&str> = c.invalid.iter().map(|b| b.name.as_str()).collect();
    assert_eq!(bad, vec!["A", "B"], "{:?}", c.invalid);
    assert_eq!(score(&c, "C", &j(r#"{"X":1}"#), &atlas()), Ok(Val::Int(4)));
}

#[test]
fn a_full_adder_as_a_combinational_circuit() {
    // a 4-bit ripple-carry adder over bit vectors, checked against + for every pair of 4-bit numbers
    let src = "Bit(V:int, I:int)<computes><decides>:int = BitAnd(ShiftRight[V, I], 1)\nAdd4(A:int, B:int)<computes><decides>:int =\n  var C:int = 0\n  var S:int = 0\n  for (I := 0..3):\n    X := Bit[A, I]\n    Y := Bit[B, I]\n    set S = BitOr(S, ShiftLeft[BitXor(BitXor(X, Y), C), I])\n    set C = BitOr(BitAnd(X, Y), BitAnd(C, BitXor(X, Y)))\n  BitOr(S, ShiftLeft[C, 4])\n";
    let c = load(src);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    let at = atlas();
    for a in 0..16i64 { for b in 0..16i64 {
        assert_eq!(score(&c, "Add4", &j(&format!(r#"{{"A":{},"B":{}}}"#, a, b)), &at), Ok(Val::Int(a + b)), "{} + {}", a, b);
    } }
}



// ---------- resident circuits (runtime upgrade phase 3) ----------
fn req(op: &str, rest: &str) -> Val { j(&handle(&format!("{{\"op\":\"{}\"{}}}", op, rest))) }
fn esc(s: &str) -> String { let mut o = String::new(); json::string(s, &mut o); o }

#[test]
fn a_resident_circuit_answers_as_the_full_request_does() {
    let src = "Twice(X:float)<computes><decides>:float =\n  X > 0.0\n  X * 2.0\nCash()<reads><decides>:int = Atlas.joys[\"cash\"].value\nSpend()<transacts><decides>:void =\n  set Atlas.joys[\"cash\"].spent += 5\nE.Subscribe(Spend)\n".to_string() + SHAPE;
    let base = format!(",\"src\":{},\"owns\":[\"joys\"],\"listed\":[],\"libs\":{{}}", esc(&src));
    let a = atlas(); let mut at = String::new(); json::write(&a, &mut at);
    let o = req("open", &base);
    assert_eq!(o.get("result"), Some(&Val::Str("done".into())), "{:?}", o);
    let h = match o.get("handle") { Some(Val::Float(f)) => *f as u32, x => panic!("no handle: {:?}", x) };
    for x in ["2.5", "-1.0"] {
        let full = handle(&format!("{{\"op\":\"score\"{},\"name\":\"Twice\",\"args\":{{\"X\":{}}},\"atlas\":{}}}", base, x, at));
        let res = handle(&format!("{{\"op\":\"score_open\",\"handle\":{},\"name\":\"Twice\",\"args\":{{\"X\":{}}},\"atlas\":{}}}", h, x, at));
        assert_eq!(full, res);
    }
    // no atlas in the request: the kept one; before atlas_open the kept one is null, so the read fails
    let none = req("score_open", &format!(",\"handle\":{},\"name\":\"Cash\",\"args\":{{}}", h));
    assert_eq!(none.get("result"), Some(&Val::Str("failed".into())));
    assert_eq!(req("atlas_open", &format!(",\"handle\":{},\"atlas\":{}", h, at)).get("result"), Some(&Val::Str("done".into())));
    let cash = req("score_open", &format!(",\"handle\":{},\"name\":\"Cash\",\"args\":{{}}", h));
    assert_eq!(cash.get("value"), Some(&Val::Float(100.0)), "{:?}", cash);
    let full = handle(&format!("{{\"op\":\"fire\"{},\"event\":\"E\",\"args\":{{}},\"atlas\":{}}}", base, at));
    let res = handle(&format!("{{\"op\":\"fire_open\",\"handle\":{},\"event\":\"E\",\"args\":{{}}}}", h));
    assert_eq!(full, res);
    assert_eq!(req("close", &format!(",\"handle\":{}", h)).get("result"), Some(&Val::Str("done".into())));
    let gone = req("score_open", &format!(",\"handle\":{},\"name\":\"Cash\",\"args\":{{}}", h));
    assert_eq!(gone.get("failure").and_then(|f| f.get("code")), Some(&Val::Str("HANDLE".into())));
    assert_eq!(req("score_open", ",\"name\":\"Cash\",\"args\":{}").get("failure").and_then(|f| f.get("code")), Some(&Val::Str("REQUEST".into())));
}

#[test]
fn resident_circuits_are_bounded_and_the_oldest_goes() {
    let base = format!(",\"src\":{},\"owns\":[],\"listed\":[],\"libs\":{{}}", esc("One()<computes>:int = 1\n"));
    let hs: Vec<u32> = (0..exp7_circuit::MAX_RESIDENT + 1).map(|_| match req("open", &base).get("handle") { Some(Val::Float(f)) => *f as u32, _ => panic!() }).collect();
    assert!(exp7_circuit::resident() <= exp7_circuit::MAX_RESIDENT);
    let first = req("score_open", &format!(",\"handle\":{},\"name\":\"One\",\"args\":{{}}", hs[0]));
    assert_eq!(first.get("failure").and_then(|f| f.get("code")), Some(&Val::Str("HANDLE".into())));
    let last = req("score_open", &format!(",\"handle\":{},\"name\":\"One\",\"args\":{{}}", hs[hs.len() - 1]));
    assert_eq!(last.get("value"), Some(&Val::Float(1.0)));
    for h in hs { exp7_circuit::close(h); }
}

#[test]
fn score_cols_scores_each_row_alone_from_float_columns() {
    let src = "Score(X:float, N:int)<computes><decides>:float =\n  X > 0.0\n  if (N > 3) then X * 2.0 + 1.0 else X * 2.0\nNot(X:float)<computes>:string = \"x\"\n";
    let base = format!(",\"src\":{},\"owns\":[],\"listed\":[],\"libs\":{{}}", esc(src));
    let h = match req("open", &base).get("handle") { Some(Val::Float(f)) => *f as u32, _ => panic!() };
    let (xs, ns) = ([1.5, -1.0, 3.0, 0.5], [5.0, 1.0, 1.0, 9.0]);
    let mut cols = xs.to_vec(); cols.extend_from_slice(&ns);
    exp7_circuit::set_cols(&cols);
    let a = req("score_cols", &format!(",\"handle\":{},\"name\":\"Score\",\"names\":[\"X\",\"N\"],\"rows\":4", h));
    assert_eq!(a.get("result"), Some(&Val::Str("done".into())), "{:?}", a);
    let v = exp7_circuit::vals();
    assert_eq!(v[0], 4.0); assert!(v[1].is_nan()); assert_eq!(v[2], 6.0); assert_eq!(v[3], 2.0);
    match a.get("failed") { Some(Val::List(l)) => { assert_eq!(l.len(), 1); assert_eq!(l[0].get("i"), Some(&Val::Float(1.0))); } x => panic!("{:?}", x) }
    // the same rows, one score request each
    for i in 0..4 {
        let one = req("score_open", &format!(",\"handle\":{},\"name\":\"Score\",\"args\":{{\"X\":{},\"N\":{}}},\"atlas\":null", h, xs[i], ns[i]));
        match one.get("value") { Some(Val::Float(f)) => assert_eq!(*f, v[i]), _ => assert!(v[i].is_nan()) }
    }
    // a function that gives a text: every row NaN, each failing alone (NUMBER)
    exp7_circuit::set_cols(&[1.0, 2.0]);
    let b = req("score_cols", &format!(",\"handle\":{},\"name\":\"Not\",\"names\":[\"X\"],\"rows\":2", h));
    assert!(exp7_circuit::vals().iter().all(|x| x.is_nan()));
    match b.get("failed") { Some(Val::List(l)) => assert!(l.len() == 2 && l.iter().all(|f| f.get("failure").and_then(|f| f.get("code")) == Some(&Val::Str("NUMBER".into())))), x => panic!("{:?}", x) }
    // a column buffer that does not match rows x names is refused
    exp7_circuit::set_cols(&[1.0]);
    assert_eq!(req("score_cols", &format!(",\"handle\":{},\"name\":\"Score\",\"names\":[\"X\",\"N\"],\"rows\":4", h)).get("failure").and_then(|f| f.get("code")), Some(&Val::Str("REQUEST".into())));
    exp7_circuit::close(h);
}



// ---------- resident atlas patches (follow-up step 1, exp7 1.8.185) ----------
fn open_h(src: &str, owns: &str) -> (u32, String) {
    let base = format!(",\"src\":{},\"owns\":[{}],\"listed\":[],\"libs\":{{}}", esc(src), owns);
    let h = match req("open", &base).get("handle") { Some(Val::Float(f)) => *f as u32, x => panic!("no handle: {:?}", x) };
    (h, base)
}
fn kept(h: u32) -> Val { req("atlas_get", &format!(",\"handle\":{}", h)).get("atlas").cloned().expect("atlas") }

#[test]
fn atlas_patch_applies_each_op_as_the_host_does_and_leaves_out_what_does_not_fit() {
    let (h, _) = open_h("One()<computes>:int = 1\n", "");
    let at = r#"{"a":{"n":1,"l":["x","y"],"r":[{"k":1,"j":2}]},"s":"t"}"#;
    req("atlas_open", &format!(",\"handle\":{},\"atlas\":{}", h, at));
    let ops = r#"[{"op":"set","path":"a/m","value":{"z":true}},{"op":"delta","path":"a/n","value":2.5},{"op":"add","path":"a/l","value":"z"},
      {"op":"add","path":"a/l","value":"x"},{"op":"remove","path":"a/l","value":"y"},{"op":"remove","path":"a/r","value":{"j":2,"k":1}},
      {"op":"drop","path":"s"},{"op":"delta","path":"a/l","value":1},{"op":"set","path":"gone/x","value":1},{"op":"add","path":"a/n","value":1},
      {"op":"put","path":"a/p","value":[1,2]},{"op":"put","path":"a/m"},{"op":"move","path":"a/n"},{"op":"set","path":"a/l/5","value":0}]"#;
    let a = req("atlas_patch", &format!(",\"handle\":{},\"ops\":{}", h, ops));
    assert_eq!(a.get("result"), Some(&Val::Str("done".into())), "{:?}", a);
    let left: Vec<f64> = match a.get("left") { Some(Val::List(l)) => l.iter().map(|x| match x.get("i") { Some(Val::Float(f)) => *f, _ => -1.0 }).collect(), _ => panic!() };
    assert_eq!(left, vec![7.0, 8.0, 9.0, 12.0, 13.0], "{:?}", a);
    assert_eq!(a.get("applied"), Some(&Val::Float(9.0)));
    assert_eq!(kept(h), j(r#"{"a":{"n":3.5,"l":["x","z"],"r":[],"p":[1,2]}}"#));
    let detail = match a.get("left") { Some(Val::List(l)) => l[1].get("detail").cloned(), _ => None };
    assert_eq!(detail, Some(Val::Str("set left out: gone is no longer there".into())));
    exp7_circuit::close(h);
}

#[test]
fn a_kept_atlas_patched_with_a_fires_ops_answers_as_the_full_request_on_the_changed_atlas() {
    let src = "Spend(K:string, N:int)<transacts><decides>:void =\n  set Atlas.joys[K].spent += N\nE.Subscribe(Spend)\n".to_string() + SHAPE;
    let (h, base) = open_h(&src, "\"joys\"");
    let a0 = atlas(); let at0 = json::to_string(&a0);
    // keep:true moves the request's atlas in: the next fire carries none
    let first = handle(&format!("{{\"op\":\"fire_open\",\"handle\":{},\"event\":\"E\",\"args\":{{\"K\":\"cash\",\"N\":5}},\"atlas\":{},\"keep\":true}}", h, at0));
    let full0 = handle(&format!("{{\"op\":\"fire\"{},\"event\":\"E\",\"args\":{{\"K\":\"cash\",\"N\":5}},\"atlas\":{}}}", base, at0));
    assert_eq!(first, full0);
    assert_eq!(kept(h), a0);
    let ops = match j(&first).get("rules") { Some(Val::List(r)) => r[0].get("ops").cloned().expect("ops"), _ => panic!() };
    let p = req("atlas_patch", &format!(",\"handle\":{},\"ops\":{}", h, json::to_string(&ops)));
    assert_eq!(p.get("left"), Some(&json::list(vec![])));
    let mut a1 = a0.clone();
    if let Val::List(l) = &ops { for o in l.iter() { exp7_circuit::patch_one(&mut a1, "delta", match o.get("path") { Some(Val::Str(s)) => s, _ => panic!() }, o.get("value")).unwrap(); } }
    assert_eq!(kept(h), a1);
    let at1 = json::to_string(&a1);
    let res = handle(&format!("{{\"op\":\"fire_open\",\"handle\":{},\"event\":\"E\",\"args\":{{\"K\":\"fun\",\"N\":1}}}}", h));
    let full1 = handle(&format!("{{\"op\":\"fire\"{},\"event\":\"E\",\"args\":{{\"K\":\"fun\",\"N\":1}},\"atlas\":{}}}", base, at1));
    assert_eq!(res, full1);
    // a refused request keeps nothing: keep:true on a request that is refused leaves the kept atlas as it was
    let bad = handle(&format!("{{\"op\":\"fire_open\",\"handle\":{},\"args\":{{}},\"atlas\":{{}},\"keep\":true}}", h));
    assert!(bad.contains("\"failed\""));
    assert_eq!(kept(h), a1);
    exp7_circuit::close(h);
    assert_eq!(req("atlas_patch", &format!(",\"handle\":{},\"ops\":[]", h)).get("failure").and_then(|f| f.get("code")), Some(&Val::Str("HANDLE".into())));
}


// ---------- 1.8.185 (follow-up step 2): host jobs awaited inside tasks ----------
const HOSTED: &str = r#"
Job(K:string)<computes><suspends>:float =
  V := HostFloats(K)
  Sum(V)
Both()<computes><suspends>:float =
  T := sync:
    Job("a")
    Job("b")
  T(0) + T(1)
Alone()<computes><suspends>:int =
  spawn{ Job("bad") }
  V := HostInts("w")
  Sum(V)
"#;
fn hosted(name: &str, host: &str) -> Val {
    let req = format!(r#"{{"op":"score","owns":[],"listed":[],"libs":{{}},"src":{},"name":"{}","args":{{}},"atlas":{{}}{}}}"#,
        json::to_string(&Val::Str(HOSTED.into())), name, if host.is_empty() { String::new() } else { format!(r#","host":{}"#, host) });
    json::parse(&handle(&req)).expect("answer JSON")
}
fn needs(a: &Val) -> Vec<String> { match a.get("needs") { Some(Val::List(l)) => l.iter().map(|x| match x { Val::Str(s) => s.clone(), _ => String::new() }).collect(), _ => Vec::new() } }

#[test]
fn a_suspends_function_awaits_host_jobs_by_replay_on_its_own_clock() {
    // no answers yet: the run names what it needs and gives no value
    let a = hosted("Both", "");
    assert_eq!(a.get("result"), Some(&Val::Str("failed".into())));
    let first = needs(&a);
    assert!(!first.is_empty() && first.iter().all(|n| n == "a" || n == "b"), "{:?}", first);
    // the page answers what is asked, round by round, until nothing is pending
    let all = [("a", "[1.5,2]"), ("b", "[3]")];
    let mut got: Vec<&str> = Vec::new();
    let mut a = a;
    for _ in 0..4 {
        for n in needs(&a) { let k = all.iter().find(|x| x.0 == n).expect("a job the circuit names").0; if !got.contains(&k) { got.push(k); } }
        let host = format!("{{{}}}", got.iter().map(|k| format!(r#""{}":{{"values":{}}}"#, k, all.iter().find(|x| x.0 == *k).unwrap().1)).collect::<Vec<_>>().join(","));
        a = hosted("Both", &host);
        if needs(&a).is_empty() { break; }
    }
    assert_eq!(a.get("result"), Some(&Val::Str("done".into())), "{}", json::to_string(&a));
    assert_eq!(a.get("value"), Some(&Val::Float(6.5)));
    assert!(a.get("needs").is_none());
    // the same answers give the same run every time
    let again = hosted("Both", r#"{"a":{"values":[1.5,2]},"b":{"values":[3]}}"#);
    assert_eq!(json::to_string(&again), json::to_string(&a));
}

#[test]
fn a_host_job_that_fails_fails_only_the_task_awaiting_it() {
    let a = hosted("Alone", r#"{"bad":{"failed":"the worker broke"},"w":{"values":[1,2,4]}}"#);
    assert_eq!(a.get("result"), Some(&Val::Str("done".into())), "{}", json::to_string(&a));
    assert_eq!(a.get("value"), Some(&Val::Float(7.0)));
    let ft = json::to_string(a.get("failed_tasks").unwrap());
    assert!(ft.contains("HOST") && ft.contains("the worker broke"), "{}", ft);
    // an answer of the wrong kind is that task's fault too; the main task's own job not answered: PENDING, named in needs
    let b = hosted("Alone", r#"{"bad":{"values":["x"]}}"#);
    assert_eq!(needs(&b), vec!["w".to_string()]);
    let c = hosted("Alone", r#"{"bad":{"values":[1]},"w":{"values":[1.5]}}"#);
    assert_eq!(c.get("result"), Some(&Val::Str("failed".into())));
    assert!(json::to_string(&c).contains("HOST"), "{}", json::to_string(&c));
    // host must be an object
    let d = json::parse(&handle(r#"{"op":"score","owns":[],"listed":[],"libs":{},"src":"","name":"X","args":{},"atlas":{},"host":[1]}"#)).unwrap();
    assert!(json::to_string(&d).contains("REQUEST"));
}

#[test]
fn only_a_suspends_function_awaits_a_host_job() {
    let c = own("F()<computes>:float =\n  Sum(HostFloats(\"a\"))\n", &[]);
    assert!(bad(&c).iter().any(|b| b.1 == "EFFECT" || b.1 == "SUSPENDS"), "{:?}", bad(&c));
    let c = own("G()<computes><suspends>:float =\n  V := HostFloats(1.0)\n  Sum(V)\n", &[]);
    assert!(!bad(&c).is_empty());
}

// ---------- Exp7 1.8.217: the undo log and the planners ----------
const NEST: &str = "part := struct{n:int, m:[string]int, o:?int}\natlas := struct{t:int, l:[]int, r:[string]part}\n";
fn nest() -> Val { j(r#"{"t":1,"l":[1,2],"r":{"a":{"n":1,"m":{"x":1}},"b":{"n":2,"m":{},"o":7}}}"#) }
fn go(body: &str) -> String {
    let c = own(&format!("{}Go()<transacts><decides>:void =\n{}\nE.Subscribe(Go)\n", NEST, body), &["t", "l", "r"]);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    ops(&fire(&c, "E", &j("{}"), &nest())[0].1)
}

#[test]
fn a_context_that_fails_puts_back_each_kind_of_change() {
    // a new key inside a place already written, a place written over its own parts, an entry dropped, an option emptied
    for change in ["set Atlas.r[\"a\"].m[\"new\"] = 5", "set Atlas.r[\"a\"] = part{n := 9, m := map{}, o := false}", "set Atlas.r -= array{\"b\"}",
        "set Atlas.r[\"b\"].o = false", "set Atlas.l += array{8}", "set Atlas.r[\"a\"].m[\"x\"] += 4"] {
        let body = format!("  set Atlas.r[\"a\"].n = 3\n  if ({}, 1 > 2) {{}}\n  P := Atlas.r[\"a\"]\n  Q := Atlas.r[\"b\"]\n  P.n = 3\n  P.m.Length = 1\n  P.m[\"x\"] = 1\n  Q.o? = 7\n  Atlas.l.Length = 2\n  set Atlas.t = 2", change);
        assert_eq!(go(&body), "set r/a/n 3; set t 2", "{}", change);
    }
}

#[test]
fn a_failed_context_inside_one_that_works_takes_back_only_its_own() {
    assert_eq!(go("  if (set Atlas.t += 1, set Atlas.r[\"a\"].n = 4) {}\n  if (set Atlas.t += 10, not (Atlas.t > 0)) {} else { if (set Atlas.t += 100) {} }\n  Atlas.t = 102"), "delta t 1; set r/a/n 4; delta t 100");
    // an outer context that fails takes back what an inner one that worked kept
    let c = own(&format!("{}In()<transacts><decides>:void =\n  if (set Atlas.t = 5, set Atlas.r[\"a\"] = part{{n := 1, m := map{{}}, o := false}}) {{}}\n  Atlas.t = 5\nGo()<transacts><decides>:void =\n  if (In[], 1 > 2) {{}}\n  Atlas.t = 1\n  Atlas.r[\"a\"].m[\"x\"] = 1\n  set Atlas.t = 3\nE.Subscribe(Go)\n", NEST), &["t", "l", "r"]);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    assert_eq!(ops(&fire(&c, "E", &j("{}"), &nest())[0].1), "set t 3");
}

#[test]
fn vars_changed_inside_a_failed_context_are_put_back_part_by_part() {
    assert_eq!(go("  var L:[]int = array{1, 2, 3}\n  var M:[string]int = map{\"a\" => 1}\n  if (set L[0] = 9, set L[1] = 8, set M[\"b\"] = 2, 1 > 2) {}\n  L[0] = 1\n  L[1] = 2\n  M.Length = 1\n  if (set L[2] = 7) {}\n  set Atlas.t = L[2]"), "set t 7");
}

const PLAN: &str = "stock := struct{name:string, start:float, down:logic}
act := struct{name:string, by:string, scale:float, from:string, to:string, x:float, y:float, after:?string}
step := struct{act:?act, run:?string}
layer := struct{name:string, atomic:logic, repeat:int, steps:[]step}
result := struct{held:[string]float, ran:[string]int}
Go(Stocks:[]stock, Layers:[]layer, Root:string)<computes><decides>:result =
  R := RunPlan[Stocks, Layers, Root]
  result{held := R(0), ran := R(1)}
";
fn plan(stocks: &str, layers: &str, root: &str) -> Result<Val, (&'static str, String)> {
    let c = own(PLAN, &[]);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    score(&c, "Go", &j(&format!(r#"{{"Stocks":{},"Layers":{},"Root":"{}"}}"#, stocks, layers, root)), &j("{}")).map_err(|f| (f.code, f.detail))
}
const DAY: &str = r#"[{"name":"money","start":100,"down":false},{"name":"energy","start":0,"down":false}]"#;

#[test]
fn run_plan_sums_a_repeated_day_up() {
    let layers = r#"[{"name":"Day","atomic":true,"repeat":1000000,"steps":[
        {"act":{"name":"Sleep","by":"indirect","scale":2,"from":"energy","to":"money","x":-8,"y":0}},
        {"act":{"name":"Work","by":"indirect","scale":2,"from":"energy","to":"money","x":8,"y":-5,"after":"Sleep"}}]}]"#;
    let v = plan(DAY, layers, "Day").unwrap();
    assert_eq!(json::to_string(&v), r#"{"held":{"money":5000100,"energy":0},"ran":{"Sleep":1000000,"Work":1000000}}"#);
}

#[test]
fn run_plan_fails_alone_on_what_cant_be_planned() {
    let act = |f: &str, t: &str, x: &str, after: &str| format!(r#"[{{"name":"D","atomic":true,"repeat":1,"steps":[{{"act":{{"name":"A","by":"direct","scale":0,"from":"{}","to":"{}","x":{},"y":0{}}}}}]}}]"#, f, t, x, after);
    for (l, root, says) in [
        (act("money", "energy", "500", ""), "D", "can't be done"),
        (act("gold", "energy", "1", ""), "D", "no stock"),
        (act("money", "money", "1", ""), "D", "one stock"),
        (act("money", "energy", "1", r#","after":"B""#), "D", "isn't before it"),
        (act("money", "energy", "1", ""), "X", "no layer"),
        (r#"[{"name":"D","atomic":false,"repeat":1,"steps":[{"run":"D"}]}]"#.into(), "D", "isn't a layer before it"),
        (r#"[{"name":"D","atomic":false,"repeat":1,"steps":[{}]}]"#.into(), "D", "one of an act and a layer"),
        (r#"[{"name":"D","atomic":false,"repeat":0,"steps":[]}]"#.into(), "D", "repeats 0"),
    ] {
        // the failure is a decision (PLAN), so a context around it carries on; at the top of a <decides> score it is the score's
        let (code, detail) = plan(DAY, &l, root).unwrap_err();
        assert!(code == "PLAN" && detail.contains(says), "{} {} / {}", code, detail, says);
    }
}

const JOBS: &str = "need := struct{of:string, choices:[]int}
choice := struct{rank:int, miss:int, length:int, uses:[string]int, needs:[]need}
window := struct{from:int, to:int}
place := struct{choice:int, start:int}
job := struct{choices:[]choice, after:[]string, windows:[]window, only:?int, pin:?int, was:?place}
Go(Jobs:[string]job, Free:[string][]int, Seed:int, Changes:int)<computes><decides>:[string]place =
  R := FindSchedule[Jobs, Free, Seed, Changes]
  var Out:[string]place = map{}
  for (K -> P : R) { if (set Out[K] = place{choice := P(0), start := P(1)}) {} }
  Out
";
fn jobs(l: &str, free: &str, n: i64) -> Result<String, (&'static str, String)> {
    let c = own(JOBS, &[]);
    assert!(c.invalid.is_empty(), "{:?}", c.invalid);
    score(&c, "Go", &j(&format!(r#"{{"Jobs":{},"Free":{},"Seed":1,"Changes":{}}}"#, l, free, n)), &j("{}")).map(|v| json::to_string(&v)).map_err(|f| (f.code, f.detail))
}

#[test]
fn find_schedule_keeps_the_rules_and_fails_alone() {
    let two = r#"{"b":{"choices":[{"rank":0,"miss":0,"length":2,"uses":{"me":1},"needs":[]}],"after":["a"],"windows":[{"from":0,"to":5}]},
                  "a":{"choices":[{"rank":0,"miss":0,"length":2,"uses":{"me":1},"needs":[]}],"after":[],"windows":[{"from":0,"to":5}]}}"#;
    // slot 2 is taken, so a goes first at 0 and b after it at 3
    assert_eq!(jobs(two, r#"{"me":[1,1,0,1,1]}"#, 50).unwrap(), r#"{"b":{"choice":0,"start":3},"a":{"choice":0,"start":0}}"#);
    let e = jobs(two, r#"{"me":[1,1,0,1]}"#, 50).unwrap_err();
    assert!(e.0 == "SCHEDULE" && e.1.contains("no place"), "{:?}", e);
    let e = jobs(two, r#"{"you":[1]}"#, 50).unwrap_err();
    assert!(e.0 == "SCHEDULE" && e.1.contains("has no slots"), "{:?}", e);
    assert_eq!(jobs(two, r#"{"me":[1,1,1,1]}"#, 100_001).unwrap_err().0, "LIMIT");
}

#[test]
fn the_planners_take_structs_that_hold_what_they_need() {
    let c = own("s := struct{name:string}\nF(L:[]s)<computes><decides>:int =\n  R := RunPlan[L, L, \"a\"]\n  1\n", &[]);
    assert_eq!(bad(&c), vec![("F", "TYPE")]);
    assert!(c.invalid[0].detail.contains("s has no start"), "{}", c.invalid[0].detail);
    let c = own("F(J:[string]int, R:[string][]int)<computes><decides>:int =\n  X := FindSchedule[J, R, 1, 1]\n  1\n", &[]);
    assert_eq!(bad(&c), vec![("F", "TYPE")]);
    let c = own(&JOBS.replace("start:int", "start:float"), &[]);
    assert!(c.invalid.iter().any(|b| b.detail.contains("place.start")), "{:?}", c.invalid);
}
