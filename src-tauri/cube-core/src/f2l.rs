//! Pair-by-pair F2L. Search weighted paths of slot-opening triggers and
//! free-layer turns, preserving the white cross and all completed slots at
//! every trigger boundary. No whole-cube or last-layer solver is involved.
use super::cross::{center_frame, normal_index, FACES, NORMALS};
use super::{face_info, rotate, solve_cross, Cubie, Vec3};
use serde::Serialize;
use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap};

const SLOTS: [[usize; 2]; 4] = [[0, 4], [4, 1], [1, 5], [5, 0]];
type Pair = [usize; 5];
type Movement = (char, i8);

#[derive(Debug, Serialize)]
pub struct F2lStep {
    pub slot: usize,
    pub moves: Vec<String>,
}

struct Trigger {
    moves: Vec<Movement>,
    mask: u8,
}

fn goal(slot: usize) -> Pair {
    let [a, b] = SLOTS[slot];
    [2, a, b, a, b]
}

fn project(cube: &[Cubie], frame: &[Vec3; 6]) -> Result<[Pair; 4], String> {
    let normal = |color: usize, colors: &[usize]| -> Result<usize, String> {
        let piece = cube
            .iter()
            .find(|c| {
                c.stickers.len() == colors.len()
                    && colors
                        .iter()
                        .all(|&f| c.stickers.iter().any(|s| s.color == FACES[f]))
            })
            .ok_or("Missing F2L piece")?;
        let s = piece
            .stickers
            .iter()
            .find(|s| s.color == FACES[color])
            .ok_or("Missing F2L sticker")?;
        frame
            .iter()
            .position(|&n| n == s.normal)
            .ok_or_else(|| "Invalid F2L normal".into())
    };
    let mut pairs = [[0; 5]; 4];
    for (i, &[a, b]) in SLOTS.iter().enumerate() {
        let corner = [2, a, b];
        let edge = [a, b];
        pairs[i] = [
            normal(2, &corner)?,
            normal(a, &corner)?,
            normal(b, &corner)?,
            normal(a, &edge)?,
            normal(b, &edge)?,
        ];
    }
    Ok(pairs)
}

fn transform(mut p: Pair, moves: &[Movement]) -> Pair {
    for &(face, turns) in moves {
        let (axis, layer) = face_info(face).unwrap();
        for range in [0..3, 3..5] {
            let pos: i8 = p[range.clone()].iter().map(|&n| NORMALS[n][axis]).sum();
            if pos == layer {
                for n in &mut p[range] {
                    let v = rotate(NORMALS[*n], axis, -layer * turns);
                    *n = normal_index(v).unwrap();
                }
            }
        }
    }
    p
}

fn triggers() -> Vec<Trigger> {
    let mut list = Vec::new();
    for d in [1, -1, 2] {
        list.push(Trigger {
            moves: vec![('D', d)],
            mask: 0,
        });
        for side in ['R', 'L', 'F', 'B'] {
            for dir in [1, -1] {
                let moves = vec![(side, dir), ('D', d), (side, -dir)];
                let mut mask = 0;
                for i in 0..4 {
                    if transform(goal(i), &moves) != goal(i) {
                        mask |= 1 << i;
                    }
                }
                list.push(Trigger { moves, mask });
            }
        }
    }
    list
}

fn pair_path(start: Pair, slot: usize, locked: u8, macros: &[Trigger]) -> Option<Vec<Movement>> {
    let end = goal(slot);
    let mut heap = BinaryHeap::new();
    let mut seen: HashMap<Pair, (usize, Pair, usize)> = HashMap::new();
    seen.insert(start, (0, start, 0));
    heap.push(Reverse((0, start)));
    while let Some(Reverse((cost, state))) = heap.pop() {
        if seen[&state].0 != cost {
            continue;
        }
        if state == end {
            let mut path = Vec::new();
            let mut curr = state;
            while curr != start {
                let (_, prev, index) = seen[&curr];
                path.push(index);
                curr = prev;
            }
            return Some(
                path.iter()
                    .rev()
                    .flat_map(|&i| macros[i].moves.iter().copied())
                    .collect(),
            );
        }
        for (i, m) in macros.iter().enumerate() {
            if m.mask & locked != 0 {
                continue;
            }
            let p = transform(state, &m.moves);
            let next_cost = cost + m.moves.len();
            if seen.get(&p).is_some_and(|v| v.0 <= next_cost) {
                continue;
            }
            seen.insert(p, (next_cost, state, i));
            heap.push(Reverse((next_cost, p)));
        }
    }
    None
}

pub fn solve_f2l(cube: &[Cubie]) -> Result<Vec<F2lStep>, String> {
    if !solve_cross(cube)?.is_empty() {
        return Err("Hãy giải Cross trước.".into());
    }
    let frame = center_frame(cube)?;
    let macros = triggers();
    let mut pairs = project(cube, &frame)?;
    let mut steps = Vec::new();
    for _ in 0..4 {
        let mut locked = 0u8;
        for (i, p) in pairs.iter().enumerate() {
            if *p == goal(i) {
                locked |= 1 << i;
            }
        }
        if locked == 15 {
            return Ok(steps);
        }
        let mut best: Option<(usize, Vec<Movement>)> = None;
        for (i, &p) in pairs.iter().enumerate() {
            if locked & (1 << i) != 0 {
                continue;
            }
            if let Some(path) = pair_path(p, i, locked, &macros) {
                if best.as_ref().map_or(true, |(_, b)| path.len() < b.len()) {
                    best = Some((i, path));
                }
            }
        }
        let (slot, path) = best.ok_or("No F2L pair path")?;
        pairs = pairs.map(|p| transform(p, &path));
        if pairs[slot] != goal(slot)
            || pairs
                .iter()
                .enumerate()
                .any(|(i, p)| locked & (1 << i) != 0 && *p != goal(i))
        {
            return Err("F2L failed to preserve solved slots".into());
        }
        let moves = path
            .into_iter()
            .map(|(face, turns)| {
                let f = FACES.iter().position(|&f| f == face).unwrap();
                let world = FACES[normal_index(frame[f]).unwrap()];
                let suffix = match turns {
                    -1 => "'",
                    2 => "2",
                    _ => "",
                };
                format!("{world}{suffix}")
            })
            .collect();
        steps.push(F2lStep { slot, moves });
    }
    if pairs.iter().enumerate().any(|(i, p)| *p != goal(i)) {
        return Err("F2L incomplete".into());
    }
    Ok(steps)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{tests::solved, turn};

    #[test]
    fn solved_and_missing_cross() {
        assert!(solve_f2l(&solved()).unwrap().is_empty());
        assert!(solve_f2l(&turn(&solved(), "R").unwrap()).is_err());
    }

    #[test]
    fn random_f2l_preserves_completed_slots_and_cross() {
        let mut cube = solved();
        let mut seed = 123456789u32;
        for _ in 0..200 {
            for _ in 0..25 {
                seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                let faces = ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S'];
                let face = faces[(seed >> 16) as usize % 9];
                let m = format!("{face}{}", ["", "'", "2"][(seed >> 8) as usize % 3]);
                cube = turn(&cube, &m).unwrap();
            }
            for m in solve_cross(&cube).unwrap() {
                cube = turn(&cube, &m).unwrap();
            }
            let frame = center_frame(&cube).unwrap();
            let steps = solve_f2l(&cube).unwrap();
            assert!(steps.len() <= 4);
            for step in steps {
                let before = project(&cube, &frame).unwrap();
                for m in step.moves {
                    cube = turn(&cube, &m).unwrap();
                }
                assert!(solve_cross(&cube).unwrap().is_empty());
                let after = project(&cube, &frame).unwrap();
                assert_eq!(after[step.slot], goal(step.slot));
                for i in 0..4 {
                    if before[i] == goal(i) {
                        assert_eq!(after[i], goal(i));
                    }
                }
            }
            let pairs = project(&cube, &frame).unwrap();
            assert_eq!(pairs, std::array::from_fn(goal));
            assert_eq!(center_frame(&cube).unwrap(), frame);
        }
    }
}
