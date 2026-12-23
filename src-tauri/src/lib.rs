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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![turn_cube, solve_cross])
        .run(tauri::generate_context!())
        .expect("error while running Hunia Cube");
}
