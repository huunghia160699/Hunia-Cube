use cube::Cubie;
use hunia_cube_core as cube;

#[tauri::command]
fn turn_cube(cube: Vec<Cubie>, movement: String) -> Result<Vec<Cubie>, String> {
    cube::turn(&cube, &movement)
}

#[tauri::command]
async fn solve_cross(cube: Vec<Cubie>) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || cube::solve_cross(&cube))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn solve_f2l(cube: Vec<Cubie>) -> Result<Vec<cube::F2lStep>, String> {
    tauri::async_runtime::spawn_blocking(move || cube::solve_f2l(&cube))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn solve_oll(cube: Vec<Cubie>, front: Option<char>) -> Result<cube::OllSolution, String> {
    tauri::async_runtime::spawn_blocking(move || cube::solve_oll_front(&cube, front.unwrap_or('B')))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn solve_pll(cube: Vec<Cubie>, front: Option<char>) -> Result<cube::PllSolution, String> {
    tauri::async_runtime::spawn_blocking(move || cube::solve_pll_front(&cube, front.unwrap_or('B')))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn solve_all(cube: Vec<Cubie>, front: Option<char>) -> Result<Vec<cube::FullStage>, String> {
    tauri::async_runtime::spawn_blocking(move || cube::solve_all_front(&cube, front.unwrap_or('B')))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            turn_cube,
            solve_cross,
            solve_f2l,
            solve_oll,
            solve_pll,
            solve_all
        ])
        .run(tauri::generate_context!())
        .expect("error while running Hunia Cube");
}
