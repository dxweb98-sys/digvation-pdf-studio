#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod workspace_commands;
mod workspace_store;

use tauri::Manager;

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let path = app.path().app_local_data_dir()?.join("workspace.sqlite");
            app.manage(workspace_commands::Storage::new(path));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            workspace_commands::load_workspace,
            workspace_commands::save_workspace
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Digvation PDF Studio");
}
