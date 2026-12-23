//! Optimal white cross solver in the face-turn metric (180° = one move).
//! Four labelled, oriented edges are sufficient: the other pieces do not
//! affect reachability or the shortest path to the cross goal.
use super::{face_info, rotate, Cubie, Vec3};
use std::sync::OnceLock;

pub(super) const FACES: [char; 6] = ['R', 'L', 'U', 'D', 'F', 'B'];
pub(super) const NORMALS: [Vec3; 6] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
];
const SIDES: [usize; 4] = [0, 1, 4, 5];
const SIZE: usize = 24 * 24 * 24 * 24;
const UNKNOWN: u8 = 255;
const GOAL: u8 = 254;

struct CrossTable {
    pairs: Vec<(usize, usize)>,
    transitions: [[u8; 18]; 24],
    next: Vec<u8>,
}

fn encode(edges: [u8; 4]) -> usize {
    edges.iter().fold(0, |n, &e| n * 24 + e as usize)
}

fn decode(mut n: usize) -> [u8; 4] {
    let mut edges = [0; 4];
    for e in edges.iter_mut().rev() {
        *e = (n % 24) as u8;
        n /= 24;
    }
    edges
}

fn dot(a: Vec3, b: Vec3) -> i8 {
    a.iter().zip(b).map(|(&x, y)| x * y).sum()
}

pub(super) fn normal_index(v: Vec3) -> Option<usize> {
    NORMALS.iter().position(|&n| n == v)
}

fn pair_index(pairs: &[(usize, usize)], a: usize, b: usize) -> Option<u8> {
    pairs.iter().position(|&p| p == (a, b)).map(|i| i as u8)
}

fn inverse_index(m: usize) -> u8 {
    let suffix = [1, 0, 2][m % 3];
    (m / 3 * 3 + suffix) as u8
}

impl CrossTable {
    fn build() -> Self {
        // Ordered normal pairs encode both position and white sticker orientation.
        let mut pairs = Vec::with_capacity(24);
        for a in 0..6 {
            for b in 0..6 {
                if a / 2 != b / 2 {
                    pairs.push((a, b));
                }
            }
        }
        let mut transitions = [[0; 18]; 24];
        for (i, &(a, b)) in pairs.iter().enumerate() {
            for (f, &face) in FACES.iter().enumerate() {
                let (axis, layer) = face_info(face).unwrap();
                for (s, turns) in [1, -1, 2].into_iter().enumerate() {
                    let (mut na, mut nb) = (NORMALS[a], NORMALS[b]);
                    if na[axis] + nb[axis] == layer {
                        na = rotate(na, axis, -layer * turns);
                        nb = rotate(nb, axis, -layer * turns);
                    }
                    let a = normal_index(na).unwrap();
                    let b = normal_index(nb).unwrap();
                    transitions[i][f * 3 + s] = pair_index(&pairs, a, b).unwrap();
                }
            }
        }
        let goal = encode(SIDES.map(|s| pair_index(&pairs, 2, s).unwrap()));
        let mut next = vec![UNKNOWN; SIZE];
        next[goal] = GOAL;
        let mut queue = vec![goal];
        let mut head = 0;
        // Reverse BFS enumerates the 12P4 * 2^4 reachable cross states.
        // Each recorded move decreases the exact shortest distance by one.
        while head < queue.len() {
            let edges = decode(queue[head]);
            head += 1;
            for m in 0..18 {
                let neighbor = encode(edges.map(|e| transitions[e as usize][m]));
                if next[neighbor] == UNKNOWN {
                    next[neighbor] = inverse_index(m);
                    queue.push(neighbor);
                }
            }
        }
        debug_assert_eq!(queue.len(), 190_080);
        Self {
            pairs,
            transitions,
            next,
        }
    }
}

static TABLE: OnceLock<CrossTable> = OnceLock::new();

// Centers can move with M/E/S. Map the current world frame to the original
// color frame; relative face-turn handedness is unchanged by a proper rotation.
pub(super) fn center_frame(cube: &[Cubie]) -> Result<[Vec3; 6], String> {
    let mut frame = [[0; 3]; 6];
    let mut seen = [false; 6];
    let mut positions = [false; 6];
    for c in cube.iter().filter(|c| c.stickers.len() == 1) {
        let s = &c.stickers[0];
        let f = FACES
            .iter()
            .position(|&f| f == s.color)
            .ok_or("Invalid center color")?;
        let p = normal_index(s.normal).ok_or("Invalid center normal")?;
        if seen[f] || positions[p] || c.pos != s.normal {
            return Err("Invalid or duplicate center".into());
        }
        seen[f] = true;
        positions[p] = true;
        frame[f] = s.normal;
    }
    if !seen.iter().all(|&v| v) {
        return Err("Missing center".into());
    }
    for a in [0, 2, 4] {
        if frame[a + 1] != frame[a].map(|v| -v) {
            return Err("Invalid opposite centers".into());
        }
    }
    let [x, y, z] = frame[0];
    let [u, v, w] = frame[2];
    let cross = [y * w - z * v, z * u - x * w, x * v - y * u];
    if dot(frame[0], frame[2]) != 0 || cross != frame[4] {
        return Err("Invalid center orientation".into());
    }
    Ok(frame)
}

pub fn solve_cross(cube: &[Cubie]) -> Result<Vec<String>, String> {
    if cube.len() != 26 {
        return Err("Invalid cube size".into());
    }
    let frame = center_frame(cube)?;
    let table = TABLE.get_or_init(CrossTable::build);
    let mut edges = [UNKNOWN; 4];
    let mut occupied = [false; 24];
    for c in cube.iter().filter(|c| c.stickers.len() == 2) {
        let Some(white) = c.stickers.iter().find(|s| s.color == 'U') else {
            continue;
        };
        let other = c
            .stickers
            .iter()
            .find(|s| s.color != 'U')
            .ok_or("Duplicate white sticker")?;
        let label = SIDES
            .iter()
            .position(|&f| FACES[f] == other.color)
            .ok_or("Invalid white edge color")?;
        let a = frame
            .iter()
            .position(|&n| n == white.normal)
            .ok_or("Invalid white edge normal")?;
        let b = frame
            .iter()
            .position(|&n| n == other.normal)
            .ok_or("Invalid side edge normal")?;
        let e = pair_index(&table.pairs, a, b).ok_or("Invalid edge orientation")?;
        let opposite = pair_index(&table.pairs, b, a).unwrap();
        let expected: Vec3 = std::array::from_fn(|i| white.normal[i] + other.normal[i]);
        if edges[label] != UNKNOWN
            || occupied[e as usize]
            || occupied[opposite as usize]
            || c.pos != expected
        {
            return Err("Invalid or duplicate cross edge".into());
        }
        occupied[e as usize] = true;
        occupied[opposite as usize] = true;
        edges[label] = e;
    }
    if edges.contains(&UNKNOWN) {
        return Err("Missing white cross edge".into());
    }
    let mut result = Vec::new();
    loop {
        let m = table.next[encode(edges)];
        if m == GOAL {
            return Ok(result);
        }
        if m == UNKNOWN || result.len() >= 8 {
            return Err("Invalid cross state".into());
        }
        let m = m as usize;
        let face = FACES[normal_index(frame[m / 3]).unwrap()];
        result.push(format!("{face}{}", ["", "'", "2"][m % 3]));
        edges = edges.map(|e| table.transitions[e as usize][m]);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{tests::solved, turn};

    // Independent check against the actual centers and stickers, not the BFS encoding.
    fn cross_complete(cube: &[Cubie]) -> bool {
        let frame = center_frame(cube).unwrap();
        SIDES.iter().all(|&side| {
            cube.iter().any(|c| {
                let white = c
                    .stickers
                    .iter()
                    .any(|s| s.color == 'U' && s.normal == frame[2]);
                let other = c
                    .stickers
                    .iter()
                    .any(|s| s.color == FACES[side] && s.normal == frame[side]);
                c.stickers.len() == 2 && white && other
            })
        })
    }

    #[test]
    fn exact_table_covers_all_states() {
        let t = TABLE.get_or_init(CrossTable::build);
        let mut count = 0;
        let mut max = 0;
        for (i, &m) in t.next.iter().enumerate() {
            if m == UNKNOWN {
                continue;
            }
            count += 1;
            let mut state = i;
            let mut depth = 0;
            while t.next[state] != GOAL {
                let m = t.next[state] as usize;
                state = encode(decode(state).map(|e| t.transitions[e as usize][m]));
                depth += 1;
                assert!(depth <= 8);
            }
            max = max.max(depth);
        }
        assert_eq!(count, 190_080);
        assert_eq!(max, 8);
    }

    #[test]
    fn solves_random_states_with_moving_centers() {
        let mut seed = 123456789u32;
        let mut cube = solved();
        for _ in 0..400 {
            for _ in 0..25 {
                seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                let faces = ['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E', 'S'];
                let face = faces[(seed >> 16) as usize % 9];
                let movement = format!("{face}{}", ["", "'", "2"][(seed >> 8) as usize % 3]);
                cube = turn(&cube, &movement).unwrap();
            }
            let frame = center_frame(&cube).unwrap();
            let solution = solve_cross(&cube).unwrap();
            assert!(solution.len() <= 8);
            for m in solution {
                cube = turn(&cube, &m).unwrap();
            }
            assert!(cross_complete(&cube));
            assert_eq!(center_frame(&cube).unwrap(), frame);
            assert!(solve_cross(&cube).unwrap().is_empty());
        }
    }

    #[test]
    fn solved_and_single_turn() {
        let cube = solved();
        assert!(solve_cross(&cube).unwrap().is_empty());
        let scrambled = turn(&cube, "F").unwrap();
        assert_eq!(solve_cross(&scrambled).unwrap(), vec!["F'".to_string()]);
        assert!(solve_cross(&[]).is_err());
    }
}
