use super::cross::center_frame;
use super::last_layer::{apply, solved};
use super::{solve_cross, solve_f2l, solve_oll, solve_pll, Cubie};
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct FullStage {
    pub stage: String,
    pub moves: Vec<String>,
}

pub fn solve_all(cube: &[Cubie]) -> Result<Vec<FullStage>, String> {
    let cross = solve_cross(cube)?;
    let c = apply(cube, &cross)?;
    let f2l = solve_f2l(&c)?
        .into_iter()
        .flat_map(|s| s.moves)
        .collect::<Vec<_>>();
    let c = apply(&c, &f2l)?;
    let oll = solve_oll(&c)?.moves;
    let c = apply(&c, &oll)?;
    let pll = solve_pll(&c)?.moves;
    let c = apply(&c, &pll)?;
    if !solved(&c, &center_frame(&c)?) {
        return Err("CFOP chưa hoàn thành.".into());
    }
    Ok([("cross", cross), ("f2l", f2l), ("oll", oll), ("pll", pll)]
        .into_iter()
        .map(|(stage, moves)| FullStage {
            stage: stage.into(),
            moves,
        })
        .collect())
}
