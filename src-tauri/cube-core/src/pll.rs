//! Full PLL: 21 classes modulo setup and final free-layer alignment.
use super::cross::{center_frame, FACES, NORMALS};
use super::last_layer::{
    apply, cost, dot, grip_frame, mapped, rank, setups, solved, world_face, AlgorithmOption,
};
use super::{oll, rotate, solve_f2l, Cubie, Vec3};
use serde::{Deserialize, Serialize};

const CASES: &str = include_str!("../../../src/solver/pll_cases.tsv");

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PllSolution {
    pub case_id: String,
    pub pattern: String,
    pub moves: Vec<String>,
    pub options: Vec<AlgorithmOption>,
}

fn pattern(cube: &[Cubie], frame: &[Vec3; 6]) -> String {
    let mut result = String::new();
    for f in ['F', 'R', 'B', 'L'] {
        let i = FACES.iter().position(|&v| v == f).unwrap();
        let tangent = rotate(NORMALS[i], 1, 1);
        let t = NORMALS.iter().position(|&n| n == tangent).unwrap();
        for j in [-1, 0, 1] {
            let s = cube
                .iter()
                .find(|c| {
                    dot(c.pos, frame[3]) == 1
                        && dot(c.pos, frame[i]) == 1
                        && dot(c.pos, frame[t]) == j
                })
                .and_then(|c| c.stickers.iter().find(|s| dot(s.normal, frame[i]) == 1));
            result.push(s.map_or('-', |s| s.color));
        }
    }
    result
}

fn relative(p: &str) -> String {
    let sides = "FRBL";
    let offset = sides.find(p.chars().next().unwrap()).unwrap_or(0);
    p.chars()
        .map(|c| sides.as_bytes()[(sides.find(c).unwrap_or(0) + 4 - offset) % 4] as char)
        .collect()
}

pub fn solve_pll(cube: &[Cubie]) -> Result<PllSolution, String> {
    solve_pll_front(cube, 'B')
}
pub fn solve_pll_front(cube: &[Cubie], front: char) -> Result<PllSolution, String> {
    let actual_frame = center_frame(cube)?;
    let frame = grip_frame(&actual_frame, front);
    if !solve_f2l(cube)?.is_empty() || oll::pattern(cube, &frame)? != "DDDDDDDDD" {
        return Err("Hãy hoàn thành Cross, F2L và OLL trước.".into());
    }
    let initial = pattern(cube, &frame);
    let turns = setups(world_face(&frame, 'D'));
    let mut ready = Vec::new();
    for setup in &turns {
        let next = apply(cube, setup)?;
        if solved(&next, &actual_frame) {
            let options = if setup.is_empty() {
                vec![]
            } else {
                vec![AlgorithmOption {
                    id: "auf".into(),
                    notation: String::new(),
                    moves: setup.clone(),
                    setup: vec![],
                    auf: setup.clone(),
                }]
            };
            return Ok(PllSolution {
                case_id: if setup.is_empty() { "" } else { "AUF" }.into(),
                pattern: initial,
                moves: setup.clone(),
                options,
            });
        }
        let p = relative(&pattern(&next, &frame));
        ready.push((setup, next, p));
    }
    let mut case_id = String::new();
    let mut options = Vec::new();
    for (i, line) in CASES.lines().enumerate() {
        let parts: Vec<_> = line.split('|').collect();
        let p = relative(parts[1]);
        let mut best: Option<AlgorithmOption> = None;
        for (setup, current, actual) in &ready {
            if *actual != p {
                continue;
            }
            let body = mapped(parts[2], &frame);
            let next = apply(current, &body)?;
            for auf in &turns {
                if !solved(&apply(&next, auf)?, &actual_frame) {
                    continue;
                }
                let mut moves = setup.to_vec();
                moves.extend(body.clone());
                moves.extend(auf.clone());
                let option = AlgorithmOption {
                    id: i.to_string(),
                    notation: parts[3].to_string(),
                    moves,
                    setup: setup.to_vec(),
                    auf: auf.clone(),
                };
                if best
                    .as_ref()
                    .is_none_or(|b| cost(&option, &frame) < cost(b, &frame))
                {
                    best = Some(option);
                }
                break;
            }
        }
        if let Some(option) = best {
            case_id = parts[0].into();
            options.push(option);
        }
    }
    rank(&mut options, &frame);
    let moves = options
        .first()
        .ok_or("Không nhận diện được PLL hợp lệ.")?
        .moves
        .clone();
    Ok(PllSolution {
        case_id,
        pattern: initial,
        moves,
        options,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{solve_all, tests::solved as solved_cube, turn};
    use std::collections::HashSet;

    fn invert(formula: &str) -> Vec<String> {
        formula
            .split_whitespace()
            .rev()
            .map(|m| {
                if m.ends_with('2') {
                    m.to_string()
                } else if m.ends_with('\'') {
                    m[..1].to_string()
                } else {
                    format!("{m}'")
                }
            })
            .collect()
    }

    #[test]
    fn all_21_pll_and_288_permutations() {
        let start = solved_cube();
        let frame = center_frame(&start).unwrap();
        let mut patterns = HashSet::new();
        let mut names = HashSet::new();
        let auf = setups('D');
        for line in CASES.lines() {
            let parts: Vec<_> = line.split('|').collect();
            let inverse = invert(parts[2]);
            let cube = apply(&start, &inverse).unwrap();
            assert_eq!(pattern(&cube, &frame), parts[1]);
            assert_eq!(oll::pattern(&cube, &frame).unwrap(), "DDDDDDDDD");
            assert!(solve_f2l(&cube).unwrap().is_empty());
            for end in &auf {
                let c = apply(&apply(&start, end).unwrap(), &inverse).unwrap();
                for pre in &auf {
                    let c = apply(&c, pre).unwrap();
                    if !patterns.insert(pattern(&c, &frame)) {
                        continue;
                    }
                    let result = solve_pll(&c).unwrap();
                    assert_eq!(result.case_id, parts[0]);
                    names.insert(result.case_id);
                    assert!(result.options.len() >= 2);
                    for o in &result.options {
                        assert!(solved(&apply(&c, &o.moves).unwrap(), &frame));
                    }
                    assert_eq!(result.moves.len(), result.options[0].moves.len());
                }
            }
        }
        for a in &auf {
            let c = apply(&start, a).unwrap();
            patterns.insert(pattern(&c, &frame));
            assert!(solved(
                &apply(&c, &solve_pll(&c).unwrap().moves).unwrap(),
                &frame
            ));
        }
        assert_eq!(names.len(), 21);
        assert_eq!(patterns.len(), 288);
    }

    #[test]
    fn pll_options_solve_from_all_four_fronts() {
        let start = solved_cube();
        let frame = center_frame(&start).unwrap();
        for line in CASES.lines() {
            let parts: Vec<_> = line.split('|').collect();
            let cube = apply(&start, &invert(parts[2])).unwrap();
            for front in ['B', 'R', 'F', 'L'] {
                let grip = grip_frame(&frame, front);
                let result = solve_pll_front(&cube, front).unwrap();
                assert_eq!(result.case_id, parts[0]);
                for o in &result.options {
                    assert!(solved(&apply(&cube, &o.moves).unwrap(), &frame));
                    assert!(cost(&result.options[0], &grip) <= cost(o, &grip));
                }
            }
        }
    }

    #[test]
    fn solve_all_random_moving_centers() {
        let mut seed = 19283u32;
        for _ in 0..100 {
            let mut cube = solved_cube();
            for _ in 0..25 {
                seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                let face = "RLUDFBMES".as_bytes()[(seed >> 16) as usize % 9] as char;
                let suffix = ["", "'", "2"][(seed >> 8) as usize % 3];
                cube = turn(&cube, &format!("{face}{suffix}")).unwrap();
            }
            let frame = center_frame(&cube).unwrap();
            let stages = solve_all(&cube).unwrap();
            assert_eq!(stages.len(), 4);
            for s in stages {
                if s.stage == "f2l" {
                    assert_eq!(s.pairs.last().map_or(0, |p| p.end), s.moves.len());
                    assert!(s.pairs.windows(2).all(|w| w[0].end < w[1].end));
                } else {
                    assert!(s.pairs.is_empty());
                }
                cube = apply(&cube, &s.moves).unwrap();
            }
            assert!(solved(&cube, &frame));
            assert_eq!(center_frame(&cube).unwrap(), frame);
        }
    }
}
