fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(
            tauri_build::AppManifest::new().commands(&["open_external","discover_known_apps","open_known_app","read_local_ram_usage"])
        )
    ).expect("launcher ACL build failed");
}
