use serde::{Deserialize, Serialize};

type Vec3 = [i8; 3];

mod cross;
pub use cross::solve_cross;
mod f2l;
pub use f2l::{solve_f2l, F2lStep};
mod oll;
pub use oll::{solve_oll, solve_oll_front, OllSolution};
mod last_layer;
pub use last_layer::AlgorithmOption;
mod pll;
pub use pll::{solve_pll, solve_pll_front, PllSolution};
mod full;
pub use full::{solve_all, solve_all_front, FullStage};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Sticker {
    pub color: char,
    pub normal: Vec3,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Cubie {
    pub id: String,
    pub pos: Vec3,
    pub stickers: Vec<Sticker>,
}

fn face_info(face: char) -> Option<(usize, i8)> {
    match face {
        'R' => Some((0, 1)),
        'L' => Some((0, -1)),
        'U' => Some((1, 1)),
        'D' => Some((1, -1)),
        'F' => Some((2, 1)),
        'B' => Some((2, -1)),
        _ => None,
    }
}

fn rotate(mut v: Vec3, axis: usize, quarter: i8) -> Vec3 {
    for _ in 0..quarter.rem_euclid(4) {
        let [x, y, z] = v;
        v = match axis {
            0 => [x, -z, y],
            1 => [z, y, -x],
            _ => [-y, x, z],
        }
    }
    v
}

pub fn turn(cube: &[Cubie], movement: &str) -> Result<Vec<Cubie>, String> {
    let mut chars = movement.chars();
    let face = chars.next().ok_or("Missing face")?;
    let (axis, layer, direction) = match face {
        'M' => (0, 0, 1),  // M follows L
        'E' => (1, 0, 1),  // E follows D
        'S' => (2, 0, -1), // S follows F
        f => {
            let (axis, layer) = face_info(f).ok_or("Invalid face")?;
            (axis, layer, -layer)
        }
    };
    let turns = match chars.next() {
        None => 1,
        Some('\'') => -1,
        Some('2') => 2,
        _ => return Err("Invalid turn".into()),
    };
    if chars.next().is_some() {
        return Err("Invalid move".into());
    }
    if cube.len() != 26
        || cube.iter().map(|c| c.stickers.len()).sum::<usize>() != 54
        || cube.iter().any(|c| {
            c.pos.iter().any(|v| !(-1..=1).contains(v))
                || c.pos == [0, 0, 0]
                || c.stickers.iter().any(|s| {
                    face_info(s.color).is_none()
                        || s.normal.iter().any(|v| !(-1..=1).contains(v))
                        || s.normal.iter().filter(|&&v| v != 0).count() != 1
                })
        })
    {
        return Err("Invalid cube state".into());
    }
    let unique: std::collections::HashSet<_> = cube.iter().map(|c| c.pos).collect();
    if unique.len() != 26 {
        return Err("Duplicate cubie position".into());
    }
    let quarter = direction * turns;
    Ok(cube
        .iter()
        .cloned()
        .map(|mut c| {
            if c.pos[axis] == layer {
                c.pos = rotate(c.pos, axis, quarter);
                for s in &mut c.stickers {
                    s.normal = rotate(s.normal, axis, quarter);
                }
            }
            c
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    pub(super) fn solved() -> Vec<Cubie> {
        let mut cube = Vec::new();
        for x in -1..=1 {
            for y in -1..=1 {
                for z in -1..=1 {
                    let pos = [x, y, z];
                    if pos == [0, 0, 0] {
                        continue;
                    }
                    let mut stickers = Vec::new();
                    for color in ['R', 'L', 'U', 'D', 'F', 'B'] {
                        let (axis, layer) = face_info(color).unwrap();
                        if pos[axis] == layer {
                            let mut normal = [0, 0, 0];
                            normal[axis] = layer;
                            stickers.push(Sticker { color, normal });
                        }
                    }
                    cube.push(Cubie {
                        id: format!("{x},{y},{z}"),
                        pos,
                        stickers,
                    });
                }
            }
        }
        cube
    }

    #[test]
    fn four_turns_and_inverse() {
        for face in ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S'] {
            let cube = solved();
            let m = face.to_string();
            let mut c = cube.clone();
            for _ in 0..4 {
                c = turn(&c, &m).unwrap();
            }
            assert_eq!(c, cube);
            let c = turn(&turn(&cube, &m).unwrap(), &format!("{m}'")).unwrap();
            assert_eq!(c, cube);
            assert_eq!(
                turn(&cube, &format!("{m}2")).unwrap(),
                turn(&turn(&cube, &m).unwrap(), &m).unwrap()
            );
        }
    }
    #[test]
    fn standard_clockwise() {
        let c = turn(&solved(), "R").unwrap();
        assert_eq!(c.iter().find(|c| c.id == "1,1,1").unwrap().pos, [1, 1, -1]);
    }
    #[test]
    fn middle_slice_directions() {
        let cube = solved();
        for (m, id, pos) in [
            ("M", "0,1,1", [0, -1, 1]),
            ("E", "1,0,1", [1, 0, -1]),
            ("S", "1,1,0", [1, -1, 0]),
        ] {
            let c = turn(&cube, m).unwrap();
            assert_eq!(c.iter().find(|c| c.id == id).unwrap().pos, pos);
        }
    }
    #[test]
    fn rejects_invalid_moves() {
        assert!(turn(&solved(), "R3").is_err());
        assert!(turn(&solved(), "R''").is_err());
        assert!(turn(&[], "R").is_err());
    }
}
