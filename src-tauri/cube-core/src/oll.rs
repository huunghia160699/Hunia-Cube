//! One-look OLL, using all 57 orientation classes modulo free-layer turns.
use super::cross::{center_frame, normal_index, FACES};
use super::{solve_f2l, turn, Cubie, Vec3};
use serde::{Deserialize, Serialize};

const CASES: &str = include_str!("../../../src/solver/oll_cases.tsv");

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OllSolution {
    pub case_id: u8,
    pub pattern: String,
    pub moves: Vec<String>,
}

fn dot(a: Vec3, b: Vec3) -> i8 {
    a.iter().zip(b).map(|(&x, y)| x * y).sum()
}

fn pattern(cube: &[Cubie], frame: &[Vec3; 6]) -> Result<String, String> {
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
    if !solve_f2l(cube)?.is_empty() {
        return Err("Hãy hoàn thành Cross và F2L trước.".into());
    }
    let frame = center_frame(cube)?;
    let world = |f: char| -> char {
        let index = FACES.iter().position(|&v| v == f).unwrap();
        FACES[normal_index(frame[index]).unwrap()]
    };
    let initial = pattern(cube, &frame)?;
    if initial == "DDDDDDDDD" {
        return Ok(OllSolution {
            case_id: 0,
            pattern: initial,
            moves: vec![],
        });
    }
    for suffix in [None, Some(""), Some("'"), Some("2")] {
        let setup = suffix.map(|s| format!("{}{s}", world('D')));
        let rotated = match &setup {
            Some(m) => turn(cube, m)?,
            None => cube.to_vec(),
        };
        let p = pattern(&rotated, &frame)?;
        for line in CASES.lines() {
            let mut parts = line.split('|');
            let id = parts.next().unwrap();
            let case_pattern = parts.next().unwrap();
            let formula = parts.next().unwrap();
            if case_pattern == p {
                let mut moves: Vec<String> = setup.into_iter().collect();
                for m in formula.split_whitespace() {
                    let face = world(m.chars().next().unwrap());
                    moves.push(format!("{face}{}", &m[1..]));
                }
                return Ok(OllSolution {
                    case_id: id.parse().unwrap(),
                    pattern: initial,
                    moves,
                });
            }
        }
    }
    Err("Không nhận diện được trường hợp OLL hợp lệ.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{solve_cross, tests::solved};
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
