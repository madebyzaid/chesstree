// Hides the console window in Windows release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod engine;
mod files;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(engine::Engine::default())
        .invoke_handler(tauri::generate_handler![
            files::read_pgn,
            files::save_pgn,
            engine::engine_start,
            engine::engine_send,
            engine::engine_stop
        ])
        .run(tauri::generate_context!())
        .expect("failed to start ChessTree");
}
