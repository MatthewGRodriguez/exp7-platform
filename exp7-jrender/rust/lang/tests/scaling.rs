//! How the time a circuit takes grows with the size of its lists, and that values stay values: cargo test (in rust/lang).
//! Made-up data only.
//!
//! Before Exp7 1.8.244 adding one item to a list copied the whole list, and so did each change to a part of a var in a
//! failure context, so a loop that built a list took time in the square of its length. These tests fail if that comes
//! back. The bounds on time are generous (a ratio, not a number of milliseconds), so a slow or busy computer passes.
use exp7_circuit::json::{self, Val};
use exp7_circuit::{load, score, Circuit};
use std::time::{Duration, Instant};

fn j(s: &str) -> Val { json::parse(s).expect("fixture JSON") }
fn ld(src: &str) -> Circuit {
    let c = load(src);
    assert!(c.invalid.is_empty(), "unexpected invalid: {:?}", c.invalid);
    c
}
fn run(c: &Circuit, name: &str, args: &str) -> Result<String, &'static str> {
    score(c, name, &j(args), &j("{}")).map(|v| json::to_string(&v)).map_err(|f| f.code)
}
/// The least of three runs, so one slow run doesn't count.
fn best(c: &Circuit, name: &str, args: &str) -> Duration {
    (0..3).map(|_| { let t = Instant::now(); run(c, name, args).expect("it runs"); t.elapsed() }).min().expect("three runs")
}

/// Each way a circuit adds to a list or a text in a loop. About five steps an item, so 32,000 items stay within the
/// 200,000 steps a run may take.
const GROW: &str = "
Plus(N:int)<computes>:int = { var L:[]int = array{}; for (I := 1..N) { set L = L + array{I} }; L.Length }
PlusEq(N:int)<computes>:int = { var L:[]int = array{}; for (I := 1..N) { set L += array{I} }; L.Length }
Text(N:int)<computes>:int = { var S:string = \"\"; for (I := 1..N) { set S = S + \"x\" }; S.Length }
Part(N:int)<computes>:int = { var L:[]int = for (I := 1..N) { 0 }; for (I := 0..N - 1) { if (set L[I] += 1) {} }; L.Length }
Keyed(N:int)<computes>:int = { var M:[string]int = map{}; for (I := 1..N) { if (set M[\"{I}\"] = I) {} }; M.Length }
";

/// Doubling the items three times (8x) takes about 8x the time when it grows in a line, and 64x when it grows in the
/// square. Anything under 24x passes.
fn linear(name: &str, small: i64) {
    let c = ld(GROW);
    let big = small * 8;
    assert_eq!(run(&c, name, &format!("{{\"N\":{}}}", big)), Ok(big.to_string()), "{} gives the length", name);
    let (a, b) = (best(&c, name, &format!("{{\"N\":{}}}", small)), best(&c, name, &format!("{{\"N\":{}}}", big)));
    let ratio = b.as_secs_f64() / a.as_secs_f64().max(1e-6);
    eprintln!("{}: {} items {:?}, {} items {:?}, {:.1}x", name, small, a, big, b, ratio);
    assert!(ratio < 24.0, "{}: 8x the items took {:.1}x the time ({:?} and {:?}); it grows in the square", name, ratio, a, b);
}

#[test]
fn adding_to_a_list_grows_in_a_line() { linear("Plus", 4000); }
#[test]
fn adding_with_plus_equals_grows_in_a_line() { linear("PlusEq", 4000); }
#[test]
fn adding_to_a_text_grows_in_a_line() { linear("Text", 4000); }
#[test]
fn changing_parts_of_a_list_in_a_failure_context_grows_in_a_line() { linear("Part", 2000); }
#[test]
fn changing_keys_of_a_map_in_a_failure_context_grows_in_a_line() { linear("Keyed", 2000); }

/// A value given to another name is a copy to the program: changing one never changes the other.
#[test]
fn values_stay_values() {
    let c = ld("
Alias()<computes>:[]int = { var A:[]int = array{1}; var B:[]int = A; set B = B + array{2}; A }
AliasB()<computes>:[]int = { var A:[]int = array{1}; var B:[]int = A; set B = B + array{2}; B }
AliasEq()<computes>:[]int = { var A:[]int = array{1}; var B:[]int = A; set B += array{2}; A }
Bound()<computes>:[]int = { var A:[]int = array{1}; B := A; set A = A + array{2}; B }
Part()<computes>:[]int = { var A:[]int = array{1, 2}; var B:[]int = A; if (set B[0] = 9) {}; A }
Deep()<computes>:[string][]int = { var A:[string][]int = map{\"k\" => array{1}}; var B:[string][]int = A; if (set B[\"k\"] += array{2}) {}; A }
Added()<computes>:[string]int = { var A:[string]int = map{\"a\" => 1}; var B:[string]int = A; if (set B[\"b\"] = 2) {}; A }
Word()<computes>:string = { var A:string = \"ab\"; var B:string = A; set B = B + \"c\"; A }
Twice()<computes>:[]int = { var A:[]int = array{1}; set A = A + A; A }
Kept(L:[]int)<computes>:[]int = { var A:[]int = L; set A += array{9}; L }
Given()<computes>:[]int = { var A:[]int = array{1}; X := Kept(A); A }
Inner(L:[]int)<computes>:[]int = { var B:[]int = L; set B += array{5}; B }
Outer()<computes>:[]int = { var A:[]int = array{1}; B := Inner(A); set A = A + array{2}; A + B }
Loop()<computes>:[][]int = { var A:[]int = array{}; for (I := 1..3) { set A = A + array{I}; A } }
");
    assert_eq!(run(&c, "Alias", "{}"), Ok("[1]".into()));
    assert_eq!(run(&c, "AliasB", "{}"), Ok("[1,2]".into()));
    assert_eq!(run(&c, "AliasEq", "{}"), Ok("[1]".into()));
    assert_eq!(run(&c, "Bound", "{}"), Ok("[1]".into()));
    assert_eq!(run(&c, "Part", "{}"), Ok("[1,2]".into()));
    assert_eq!(run(&c, "Deep", "{}"), Ok(r#"{"k":[1]}"#.into()));
    assert_eq!(run(&c, "Added", "{}"), Ok(r#"{"a":1}"#.into()));
    assert_eq!(run(&c, "Word", "{}"), Ok(r#""ab""#.into()));
    assert_eq!(run(&c, "Twice", "{}"), Ok("[1,1]".into()));
    assert_eq!(run(&c, "Given", "{}"), Ok("[1]".into()));
    assert_eq!(run(&c, "Outer", "{}"), Ok("[1,2,1,5]".into()));
    // each pass gives the list as it was then, not as it ends
    assert_eq!(run(&c, "Loop", "{}"), Ok("[[1],[1,2],[1,2,3]]".into()));
}

/// A failure context that fails puts back every var it changed, however it changed it, in any order.
#[test]
fn a_failed_context_puts_vars_back() {
    let c = ld("
Grow()<computes>:[]int = { var A:[]int = array{1}; if (set A += array{2}, set A = A + array{3}, A.Length > 9) {}; A }
Word()<computes>:string = { var S:string = \"a\"; if (set S += \"b\", set S = S + \"c\", S.Length > 9) {}; S }
Parts()<computes>:[]int = { var A:[]int = array{1, 2}; if (set A[0] = 7, set A[1] += 5, set A[0] += 1, A[5] = 0) {}; A }
New()<computes>:[string]int = { var M:[string]int = map{\"a\" => 1}; if (set M[\"b\"] = 2, set M[\"a\"] = 3, set M[\"c\"] = 4, M[\"z\"] = 0) {}; M }
Nested()<computes>:[]int = { var A:[]int = array{1}; if (set A += array{2}, (if (set A += array{3}, A.Length > 9) { 1 } else { 0 }) = 0, A.Length > 9) {}; A }
Kept()<computes>:[]int = { var A:[]int = array{1}; if (set A += array{2}, (if (set A += array{3}, A.Length > 9) { 1 } else { 0 }) = 0) {}; A }
box := struct{n:int, l:[]int}
Opt()<computes>:int = { var O:?box = option{box{n := 1, l := array{1}}}; if (set O?.n += 5, set O?.l += array{2}, O?.n > 9) {}; if (B := O?) { B.n + B.l.Length } else { 0 } }
Whole()<computes>:[]int = { var A:[]int = array{1}; if (set A = array{4, 5}, set A += array{6}, A.Length > 9) {}; A }
");
    assert_eq!(run(&c, "Grow", "{}"), Ok("[1]".into()));
    assert_eq!(run(&c, "Word", "{}"), Ok(r#""a""#.into()));
    assert_eq!(run(&c, "Parts", "{}"), Ok("[1,2]".into()));
    assert_eq!(run(&c, "New", "{}"), Ok(r#"{"a":1}"#.into()));
    assert_eq!(run(&c, "Nested", "{}"), Ok("[1]".into()));
    assert_eq!(run(&c, "Kept", "{}"), Ok("[1,2]".into()));
    assert_eq!(run(&c, "Opt", "{}"), Ok("2".into()));
    assert_eq!(run(&c, "Whole", "{}"), Ok("[1]".into()));
}

/// The bounds and faults are as they were: too many steps, an int past 64 bits, a text joined to a number.
#[test]
fn bounds_and_faults_stay() {
    let c = ld("
Long(N:int)<computes>:int = { var L:[]int = array{}; for (I := 1..N) { set L = L + array{I} }; L.Length }
Big()<computes>:int = { var X:int = 9223372036854775807; set X = X + 1; X }
BigEq()<computes>:int = { var X:int = 9223372036854775807; set X += 1; X }
Kept()<computes>:int = { var X:int = 9223372036854775807; if (set X += 0, X > 0) { 1 } else { 0 } }
");
    assert_eq!(run(&c, "Long", r#"{"N":100000}"#), Err("LIMIT"));
    assert_eq!(run(&c, "Big", "{}"), Err("OVERFLOW"));
    assert_eq!(run(&c, "BigEq", "{}"), Err("OVERFLOW"));
    assert_eq!(run(&c, "Kept", "{}"), Ok("1".into()));
}

/// Made-up plans over months: entries added to a list, a total kept for each month by index in a failure context, and
/// a map of months. Prints the time for 1, 12 and 36 months; run with
/// `cargo test --release --test scaling -- --ignored --nocapture`.
#[test]
#[ignore]
fn months_timings() {
    let c = ld("
entry := struct{day:int, name:string, amount:float}
Plan(Months:int)<computes>:int = {
  var Out:[]entry = array{}
  var Each:[]float = for (M := 1..Months) { 0.0 }
  var ByName:[string]float = map{}
  for (M := 0..Months - 1) {
    for (D := 0..29) {
      set Out = Out + array{entry{day := M * 30 + D, name := \"made-up {M}-{D}\", amount := 1.5}}
      if (set Each[M] += 1.5) {}
      if (set ByName[\"made-up {M}-{D}\"] = 1.5) {}
    }
  }
  Out.Length + ByName.Length
}
");
    for m in [1, 12, 36] {
        let t = best(&c, "Plan", &format!("{{\"Months\":{}}}", m));
        eprintln!("{} month(s): {:?} ({})", m, t, run(&c, "Plan", &format!("{{\"Months\":{}}}", m)).unwrap_or_default());
    }
    for n in [1000, 8000, 32000] {
        let c = ld(GROW);
        eprintln!("Plus {}: {:?}", n, best(&c, "Plus", &format!("{{\"N\":{}}}", n)));
    }
}
