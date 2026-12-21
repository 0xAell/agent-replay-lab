//! Standard library only. All inputs are from the finite host-generated domain.
use std::io::{self, BufRead, Write};

fn step([f, lamp, people, burn, action]: [i32; 5]) -> [i32; 5] {
    let (fuel, light, waiting) = match action {
        0 if people == 0 => return [f, lamp, people, 0, 2],
        0 if f >= 2 => (f - 2, lamp, people - 3),
        1 if f >= 1 => (f - 1, (lamp + 4).min(6), people),
        2 => ((f + 5).min(8), lamp, people),
        0 | 1 => return [f, lamp, people, 0, 1],
        _ => panic!("invalid action"),
    };
    [
        fuel,
        (light - burn).max(0),
        waiting,
        i32::from(light < burn),
        0,
    ]
}

fn main() -> io::Result<()> {
    let mut out = io::BufWriter::new(io::stdout().lock());
    for line in io::stdin().lock().lines() {
        let tuple: Vec<i32> = line?
            .split(',')
            .map(|s| s.parse().expect("integer"))
            .collect();
        let [f, l, w, d, c] = step(tuple.try_into().expect("five columns"));
        writeln!(out, "{f},{l},{w},{d},{c}")?;
    }
    out.flush()
}
