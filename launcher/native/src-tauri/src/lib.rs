use tauri_plugin_opener::OpenerExt;
use tauri_plugin_updater::UpdaterExt;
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

/// Strikte x.y.z-versie (#672). Alleen cijfers, hoogstens 32 tekens.
fn geldige_versie(raw: &str) -> Option<(u64, u64, u64)> {
    if raw.is_empty() || raw.len() > 32 { return None; }
    let mut delen = raw.split('.');
    let (a, b, c) = (delen.next()?, delen.next()?, delen.next()?);
    if delen.next().is_some() { return None; }
    let getal = |x: &str| if !x.is_empty() && x.len() <= 9 && x.bytes().all(|b| b.is_ascii_digit()) { x.parse::<u64>().ok() } else { None };
    Some((getal(a)?, getal(b)?, getal(c)?))
}

/// Alleen een echt nieuwere versie telt; downgrade of gelijke versie nooit.
fn is_nieuwer(huidig: &str, doel: &str) -> bool {
    match (geldige_versie(huidig), geldige_versie(doel)) {
        (Some(a), Some(b)) => b > a,
        _ => false,
    }
}

/// Controleert de ondertekende updater ([#672]) en geeft alleen korte, geschoonde velden terug.
#[tauri::command]
async fn check_native_update(app: tauri::AppHandle) -> Result<serde_json::Value, String> {
    let huidig = app.package_info().version.to_string();
    let updater = app.updater().map_err(|_| "De updatecontrole is niet beschikbaar.".to_string())?;
    match updater.check().await {
        Ok(Some(update)) if is_nieuwer(&huidig, &update.version) && !update.signature.is_empty() => Ok(serde_json::json!({
            "available": true,
            "currentVersion": huidig,
            "version": update.version,
            "signatureVerified": true,
            "notes": update.body.unwrap_or_default(),
        })),
        Ok(_) => Ok(serde_json::json!({
            "available": false,
            "currentVersion": huidig,
            "version": huidig,
            "signatureVerified": true,
            "notes": "",
        })),
        Err(_) => Err("De updatecontrole is mislukt.".to_string()),
    }
}

/// Installeert alleen de exact gevraagde, ondertekende nieuwere versie en herstart daarna.
#[tauri::command]
async fn install_native_update(app: tauri::AppHandle, expected_version: String) -> Result<serde_json::Value, String> {
    if geldige_versie(&expected_version).is_none() {
        return Err("Ongeldige versie.".to_string());
    }
    let huidig = app.package_info().version.to_string();
    if !is_nieuwer(&huidig, &expected_version) {
        return Err("Deze versie is niet nieuwer dan de huidige.".to_string());
    }
    let updater = app.updater().map_err(|_| "De updater is niet beschikbaar.".to_string())?;
    match updater.check().await.map_err(|_| "De updatecontrole is mislukt.".to_string())? {
        Some(update) if update.version == expected_version && !update.signature.is_empty() => {
            update.download_and_install(|_, _| {}, || {})
                .await
                .map_err(|_| "De update kon niet worden geïnstalleerd.".to_string())?;
        }
        _ => return Err("Geen ondertekende update voor deze versie.".to_string()),
    }
    let herstart = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_millis(500));
        herstart.request_restart();
    });
    Ok(serde_json::json!({ "installed": true, "restarted": false, "restartRequested": true }))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder=tauri::Builder::default();
    #[cfg(target_os="android")]
    let builder=builder.plugin(jobhunter_known_apps_android::init());
    builder.manage(known_apps::Book::default())
        .plugin(tauri_plugin_opener::Builder::new().open_js_links_on_click(false).build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![open_external,check_native_update,install_native_update,known_apps::discover_known_apps,known_apps::open_known_app,memory_status::read_local_ram_usage])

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
    fn versies_alleen_strikt_nieuwers() {
        for (huidig, doel, verwacht) in [("0.1.0", "0.1.1", true), ("0.1.1", "0.2.0", true), ("0.2.0", "0.1.9", false), ("0.1.1", "0.1.1", false)] {
            assert_eq!(is_nieuwer(huidig, doel), verwacht, "{huidig} -> {doel}");
        }
        for rot in ["", "v0.1.1", "0.1", "0.1.2.3", "0.1.x", "../0.1.1", "0.1.1 ", "9999999999.0.0"] {
            assert!(geldige_versie(rot).is_none(), "{rot}");
        }
        assert_eq!(geldige_versie("1.24.300"), Some((1, 24, 300)));
    }
    #[test]
    fn publieke_updater_sleutel_staat_vast_in_de_config() {
        let conf = include_str!("../tauri.conf.json");
        assert!(conf.contains("\"createUpdaterArtifacts\": true"));
        assert!(conf.contains("dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEQ5NTk4MjIxMUVDMENDNUUKUldSZXpNQWVJWUpaMmZZQzgxSlJjK1VDc0hPcGh3MXJiNk1YNkpDVjZlaVNQYmJoT0hqQzhTSFoK"));
        assert!(conf.contains("https://github.com/BigD2920/softwarefabriek/releases/latest/download/latest.json"));
        assert!(!conf.contains("TAURI_SIGNING_PRIVATE_KEY"));
    }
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
