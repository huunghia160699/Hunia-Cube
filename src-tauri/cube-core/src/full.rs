use super::cross::center_frame;
use super::last_layer::{apply, solved};
use super::{solve_cross, solve_f2l, solve_oll_front, solve_pll_front, Cubie};
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct FullStage {
    pub stage: String,
    pub moves: Vec<String>,
    pub pairs: Vec<PairBoundary>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PairBoundary {
    pub slot: usize,
    pub end: usize,
}

pub fn solve_all(cube: &[Cubie]) -> Result<Vec<FullStage>, String> {
    solve_all_front(cube, 'B')
}
pub fn solve_all_front(cube: &[Cubie], front: char) -> Result<Vec<FullStage>, String> {
    let cross = solve_cross(cube)?;
    let c = apply(cube, &cross)?;
    let mut f2l = Vec::new();
    let mut pairs = Vec::new();
    for step in solve_f2l(&c)? {
        f2l.extend(step.moves);
        pairs.push(PairBoundary {
            slot: step.slot,
            end: f2l.len(),
        });
    }
    let c = apply(&c, &f2l)?;
    let oll = solve_oll_front(&c, front)?.moves;
    let c = apply(&c, &oll)?;
    let pll = solve_pll_front(&c, front)?.moves;
    let c = apply(&c, &pll)?;
    if !solved(&c, &center_frame(&c)?) {
        return Err("CFOP chưa hoàn thành.".into());
    }
    Ok(vec![
        FullStage {
            stage: "cross".into(),
            moves: cross,
            pairs: vec![],
        },
        FullStage {
            stage: "f2l".into(),
            moves: f2l,
            pairs,
        },
        FullStage {
            stage: "oll".into(),
            moves: oll,
            pairs: vec![],
        },
        FullStage {
            stage: "pll".into(),
            moves: pll,
            pairs: vec![],
        },
    ])
}
