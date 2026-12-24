//! Shared candidate costs and center-relative face projection.
use super::cross::{normal_index, FACES};
use super::{turn, Cubie, Vec3};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct AlgorithmOption {
    pub id: String,
    pub notation: String,
    pub moves: Vec<String>,
    pub setup: Vec<String>,
    pub auf: Vec<String>,
}

pub(super) fn dot(a: Vec3, b: Vec3) -> i8 {
    a.iter().zip(b).map(|(&x, y)| x * y).sum()
}

pub(super) fn world_face(frame: &[Vec3; 6], face: char) -> char {
    let i = FACES.iter().position(|&f| f == face).unwrap();
    FACES[normal_index(frame[i]).unwrap()]
}

pub(super) fn setups(face: char) -> Vec<Vec<String>> {
    vec![
        vec![],
        vec![face.to_string()],
        vec![format!("{face}'")],
        vec![format!("{face}2")],
    ]
}

pub(super) fn mapped(formula: &str, frame: &[Vec3; 6]) -> Vec<String> {
    formula
        .split_whitespace()
        .map(|m| {
            let face = world_face(frame, m.chars().next().unwrap());
            format!("{face}{}", &m[1..])
        })
        .collect()
}

pub(super) fn apply(cube: &[Cubie], moves: &[String]) -> Result<Vec<Cubie>, String> {
    let mut next = cube.to_vec();
    for m in moves {
        next = turn(&next, m)?;
    }
    Ok(next)
}

pub(super) fn grip_frame(frame: &[Vec3; 6], front: char) -> [Vec3; 6] {
    let sides = ['B', 'R', 'F', 'L'];
    let offset = sides.iter().position(|&f| f == front).unwrap_or(0);
    let mut result = *frame;
    for (i, face) in sides.iter().enumerate() {
        let target = FACES.iter().position(|f| f == face).unwrap();
        let color = sides[(i + offset) % 4];
        let source = FACES.iter().position(|&f| f == color).unwrap();
        result[target] = frame[source];
    }
    result
}
pub(super) fn cost(o: &AlgorithmOption, frame: &[Vec3; 6]) -> (usize, usize) {
    let awkward = [world_face(frame, 'F'), world_face(frame, 'U')];
    (
        o.moves
            .iter()
            .map(|m| {
                if awkward.contains(&m.chars().next().unwrap()) {
                    4
                } else {
                    1
                }
            })
            .sum(),
        o.moves.len(),
    )
}
pub(super) fn rank(options: &mut Vec<AlgorithmOption>, frame: &[Vec3; 6]) {
    options.sort_by_key(|o| (cost(o, frame), o.id.parse::<usize>().unwrap_or(0)));
    let mut seen = std::collections::HashSet::new();
    options.retain(|o| seen.insert(o.moves.clone()));
}

pub(super) fn solved(cube: &[Cubie], frame: &[Vec3; 6]) -> bool {
    cube.iter().all(|c| {
        c.stickers.iter().all(|s| {
            FACES
                .iter()
                .position(|&f| f == s.color)
                .is_some_and(|i| frame[i] == s.normal)
        })
    })
}
