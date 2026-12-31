mod read_api;

use serde_json::{json, Value};

/// Future implementation may call read_api only after approved native
/// authorization. Never accept credentials or script IDs from JavaScript.
#[tauri::command]
fn lees_vacatures() -> Value {
    // No configured native provider. Never fall back to demo or a direct Sheets API.
    json!({"ok":false,"code":"CONFIG","alleen_lezen":true,"items":[]})
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let config = app.config().app.windows.first().ok_or("missing local window config")?;
            tauri::WebviewWindowBuilder::from_config(app, config)?
                .on_navigation(|url| read_api::local_navigation(url))
                .build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![lees_vacatures])
        .run(tauri::generate_context!())
        .expect("JobHunter native application could not start");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn default_is_disconnected_read_only_no_records() {
        let v = lees_vacatures();
        assert_eq!(v["ok"], false);
        assert_eq!(v["alleen_lezen"], true);
        assert_eq!(v["items"], json!([]));
        assert_eq!(v["code"], "CONFIG");
    }
}
