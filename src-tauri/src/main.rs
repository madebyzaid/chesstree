// Hides the console window in Windows release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod files;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![files::read_pgn, files::save_pgn])
        .run(tauri::generate_context!())
        .expect("failed to start ChessTree");
}
