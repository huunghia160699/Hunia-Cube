use cube::Cubie;
use hunia_cube_core as cube;

#[tauri::command]
fn turn_cube(cube: Vec<Cubie>, movement: String) -> Result<Vec<Cubie>, String> {
    cube::turn(&cube, &movement)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![turn_cube])
        .run(tauri::generate_context!())
        .expect("error while running Hunia Cube");
}
