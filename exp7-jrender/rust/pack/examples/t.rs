fn main() { let t = std::time::Instant::now(); let m = jrpack::model::Model::new(100000); println!("new {:?} {}", t.elapsed(), m.p()); }
