//! One-look OLL, using all 57 orientation classes modulo free-layer turns.
use super::cross::{center_frame, FACES};
use super::last_layer::{
    apply, cost, dot, grip_frame, mapped, rank, setups, world_face, AlgorithmOption,
};
use super::{solve_f2l, Cubie, Vec3};
use serde::{Deserialize, Serialize};

#[cfg(test)]
const CASES: &str = include_str!("../../../src/solver/oll_cases.tsv");
const VARIANTS: &str = include_str!("../../../src/solver/oll_variants.tsv");

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OllSolution {
    pub case_id: u8,
    pub pattern: String,
    pub moves: Vec<String>,
    pub options: Vec<AlgorithmOption>,
}

pub(super) fn pattern(cube: &[Cubie], frame: &[Vec3; 6]) -> Result<String, String> {
    let mut result = ['-'; 9];
    for c in cube {
        if let Some(s) = c.stickers.iter().find(|s| s.color == 'D') {
            if dot(c.pos, frame[3]) != 1 {
                continue;
            }
            let x = dot(c.pos, frame[0]);
            let z = dot(c.pos, frame[4]);
            if !(-1..=1).contains(&x) || !(-1..=1).contains(&z) {
                return Err("Invalid OLL position".into());
            }
            let i = ((1 - z) * 3 + x + 1) as usize;
            let f = frame
                .iter()
                .position(|&n| n == s.normal)
                .ok_or("Invalid yellow sticker normal")?;
            if result[i] != '-' {
                return Err("Duplicate OLL position".into());
            }
            result[i] = FACES[f];
        }
    }
    Ok(result.iter().collect())
}

pub fn solve_oll(cube: &[Cubie]) -> Result<OllSolution, String> {
    solve_oll_front(cube, 'B')
}
pub fn solve_oll_front(cube: &[Cubie], front: char) -> Result<OllSolution, String> {
    if !solve_f2l(cube)?.is_empty() {
        return Err("Hãy hoàn thành Cross và F2L trước.".into());
    }
    let frame = grip_frame(&center_frame(cube)?, front);
    let initial = pattern(cube, &frame)?;
    if initial == "DDDDDDDDD" {
        return Ok(OllSolution {
            case_id: 0,
            pattern: initial,
            moves: vec![],
            options: vec![],
        });
    }
    let mut ready = Vec::new();
    for setup in setups(world_face(&frame, 'D')) {
        let p = pattern(&apply(cube, &setup)?, &frame)?;
        ready.push((setup, p));
    }
    let mut options = Vec::new();
    let mut case_id = 0;
    for (i, line) in VARIANTS.lines().enumerate() {
        let parts: Vec<_> = line.split('|').collect();
        let mut best: Option<AlgorithmOption> = None;
        for (setup, p) in &ready {
            if p != parts[1] {
                continue;
            }
            let mut moves = setup.clone();
            moves.extend(mapped(parts[2], &frame));
            let option = AlgorithmOption {
                id: i.to_string(),
                notation: parts[3].to_string(),
                moves,
                setup: setup.clone(),
                auf: vec![],
            };
            if best
                .as_ref()
                .is_none_or(|b| cost(&option, &frame) < cost(b, &frame))
            {
                best = Some(option);
            }
        }
        if let Some(option) = best {
            case_id = parts[0].parse().unwrap();
            options.push(option);
        }
    }
    rank(&mut options, &frame);
    let moves = options
        .first()
        .ok_or("Không nhận diện được trường hợp OLL hợp lệ.")?
        .moves
        .clone();
    Ok(OllSolution {
        case_id,
        pattern: initial,
        moves,
        options,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{solve_cross, tests::solved, turn};
    use std::collections::HashSet;

    #[test]
    fn all_57_cases_and_215_orientations() {
        let mut patterns = HashSet::new();
        assert_eq!(CASES.lines().count(), 57);
        for line in CASES.lines() {
            let parts: Vec<_> = line.split('|').collect();
            let mut cube = solved();
            for m in parts[2].split_whitespace().rev() {
                let inverse = if m.ends_with('2') {
                    m.to_string()
                } else if m.ends_with('\'') {
                    m[..1].to_string()
                } else {
                    format!("{m}'")
                };
                cube = turn(&cube, &inverse).unwrap();
            }
            let frame = center_frame(&cube).unwrap();
            assert_eq!(pattern(&cube, &frame).unwrap(), parts[1]);
            for _ in 0..4 {
                patterns.insert(pattern(&cube, &frame).unwrap());
                let result = solve_oll(&cube).unwrap();
                assert_eq!(result.case_id, parts[0].parse::<u8>().unwrap());
                let mut next = cube.clone();
                for m in result.moves {
                    next = turn(&next, &m).unwrap();
                }
                assert_eq!(pattern(&next, &frame).unwrap(), "DDDDDDDDD");
                assert!(solve_f2l(&next).unwrap().is_empty());
                assert_eq!(center_frame(&next).unwrap(), frame);
                cube = turn(&cube, "D").unwrap();
            }
        }
        assert_eq!(patterns.len(), 215);
    }

    #[test]
    fn every_variant_and_option_is_valid() {
        for line in VARIANTS.lines() {
            let parts: Vec<_> = line.split('|').collect();
            let mut cube = solved();
            for m in parts[2].split_whitespace().rev() {
                let inverse = if m.ends_with('2') {
                    m.to_string()
                } else if m.ends_with('\'') {
                    m[..1].to_string()
                } else {
                    format!("{m}'")
                };
                cube = turn(&cube, &inverse).unwrap();
            }
            let frame = center_frame(&cube).unwrap();
            assert_eq!(pattern(&cube, &frame).unwrap(), parts[1]);
            let r = solve_oll(&cube).unwrap();
            assert_eq!(r.case_id, parts[0].parse::<u8>().unwrap());
            assert!(r.options.len() >= 2);
            for option in r.options {
                let next = apply(&cube, &option.moves).unwrap();
                assert_eq!(pattern(&next, &frame).unwrap(), "DDDDDDDDD");
                assert!(solve_f2l(&next).unwrap().is_empty());
            }
        }
    }

    #[test]
    fn oll_options_solve_from_all_four_fronts() {
        for line in CASES.lines() {
            let parts: Vec<_> = line.split('|').collect();
            let mut cube = solved();
            for m in parts[2].split_whitespace().rev() {
                let inverse = if m.ends_with('2') {
                    m.to_string()
                } else if m.ends_with('\'') {
                    m[..1].to_string()
                } else {
                    format!("{m}'")
                };
                cube = turn(&cube, &inverse).unwrap();
            }
            let frame = center_frame(&cube).unwrap();
            for front in ['B', 'R', 'F', 'L'] {
                let grip = grip_frame(&frame, front);
                let result = solve_oll_front(&cube, front).unwrap();
                assert_eq!(result.case_id, parts[0].parse::<u8>().unwrap());
                for o in &result.options {
                    let next = apply(&cube, &o.moves).unwrap();
                    assert_eq!(pattern(&next, &frame).unwrap(), "DDDDDDDDD");
                    assert!(solve_f2l(&next).unwrap().is_empty());
                    assert!(cost(&result.options[0], &grip) <= cost(o, &grip));
                }
            }
        }
    }

    #[test]
    fn random_oll_with_moving_centers() {
        let mut seed = 72413u32;
        for _ in 0..100 {
            let mut cube = solved();
            for _ in 0..25 {
                seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                let face = "RLUDFBMES".as_bytes()[(seed >> 16) as usize % 9] as char;
                let suffix = ["", "'", "2"][(seed >> 8) as usize % 3];
                cube = turn(&cube, &format!("{face}{suffix}")).unwrap();
            }
            for m in solve_cross(&cube).unwrap() {
                cube = turn(&cube, &m).unwrap();
            }
            for step in solve_f2l(&cube).unwrap() {
                for m in step.moves {
                    cube = turn(&cube, &m).unwrap();
                }
            }
            let frame = center_frame(&cube).unwrap();
            for m in solve_oll(&cube).unwrap().moves {
                cube = turn(&cube, &m).unwrap();
            }
            assert_eq!(pattern(&cube, &frame).unwrap(), "DDDDDDDDD");
            assert!(solve_f2l(&cube).unwrap().is_empty());
            assert_eq!(center_frame(&cube).unwrap(), frame);
        }
    }

    #[test]
    fn solved_and_missing_f2l() {
        assert!(solve_oll(&solved()).unwrap().moves.is_empty());
        assert!(solve_oll(&turn(&solved(), "R").unwrap()).is_err());
    }
}
