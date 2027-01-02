use tauri_plugin_opener::OpenerExt;
use url::Url;
mod known_apps;
mod memory_status;

/// Geen commando's, custom protocollen, bestanden, credentials of onbegrensde invoer.
fn external_url(raw: &str) -> Option<Url> {
    if raw.is_empty() || raw.len() > 2048 || raw.chars().any(|c| c.is_control() || c.is_whitespace() || c == '\\') {
        return None;
    }
    let url = Url::parse(raw).ok()?;
    if !url.username().is_empty() || url.password().is_some() { return None; }
    let host = url.host_str()?;
    let normalized_host = host.trim_end_matches('.').to_ascii_lowercase();
    if matches!(normalized_host.as_str(), "tauri.localhost" | "ipc.localhost") { return None; }
    if url.scheme() == "https" && raw.starts_with("https://") {
        return Some(url);
    }
    if url.scheme() == "http" && raw.starts_with("http://") && matches!(host, "localhost" | "127.0.0.1") {
        return Some(url);
    }
    None
}

/// De privileged webview blijft bij de gebundelde launcher. App-/weblinks openen extern.
fn local_navigation(url: &Url) -> bool {
    if !url.username().is_empty() || url.password().is_some() || url.port().is_some() { return false; }
    let origin = matches!((url.scheme(), url.host_str()),
        ("tauri", Some("localhost")) |
        ("https", Some("tauri.localhost")) |
        ("http", Some("tauri.localhost")));
    origin && matches!(url.path(), "/" | "/index.html" | "/launcher/index.html" | "/launcher/")
}

#[tauri::command]
fn open_external(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let checked = external_url(&url).ok_or("Dit adres is niet toegelaten.")?;
    // Nooit het adres, parameters of OS-foutdetails loggen/tonen.
    app.opener().open_url(checked.as_str(), None::<&str>)
        .map_err(|_| "De app-link kon niet worden geopend.".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder=tauri::Builder::default();
    #[cfg(target_os="android")]
    let builder=builder.plugin(jobhunter_known_apps_android::init());
    builder.manage(known_apps::Book::default())
        .plugin(tauri_plugin_opener::Builder::new().open_js_links_on_click(false).build())
        .invoke_handler(tauri::generate_handler![open_external,known_apps::discover_known_apps,known_apps::open_known_app,memory_status::read_local_ram_usage])
        .setup(|app| {
            let config = app.config().app.windows.iter().find(|c| c.label == "main")
                .ok_or("Launcher-venster ontbreekt.")?;
            let builder = tauri::webview::WebviewWindowBuilder::from_config(app, config)?
                .on_navigation(local_navigation)
                .on_permission_request(|_, _| tauri::webview::PermissionResponse::Deny);
            #[cfg(desktop)]
            let builder = builder.on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny);
            builder.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Softwarefabriek kon niet starten");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_allowed_external_urls() {
        for good in ["https://example.test/a?x=1", "http://localhost:3000", "http://127.0.0.1:4173/"] {
            assert!(external_url(good).is_some(), "{good}");
        }
        for bad in ["javascript:alert(1)", "file:///tmp/test", "mailto:a@example.test",
            "http://example.test", "https://name:secret@example.test", "https://tauri.localhost",
            "https://ipc.localhost", "https://TAURI.localhost.", "https://ipc.localhost./", "https://example.test/a b", "https://example.test/\\a"] {
            assert!(external_url(bad).is_none(), "{bad}");
        }
    }
    #[test]
    fn only_packaged_navigation() {
        for good in ["tauri://localhost/launcher/index.html", "https://tauri.localhost/launcher/index.html",
            "http://tauri.localhost/launcher/index.html"] {
            assert!(local_navigation(&Url::parse(good).unwrap()), "{good}");
        }
        for bad in ["https://example.test/launcher/index.html", "https://tauri.localhost.evil.test/launcher/index.html",
            "https://tauri.localhost/private", "https://tauri.localhost:8000/launcher/index.html",
            "http://localhost:4173/launcher/index.html", "file:///launcher/index.html"] {
            assert!(!local_navigation(&Url::parse(bad).unwrap()), "{bad}");
        }
    }
}
