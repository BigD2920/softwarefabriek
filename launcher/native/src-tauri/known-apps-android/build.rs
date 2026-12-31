// Native Rust only: no guest JS/ACL commands.
fn main() {
    tauri_plugin::Builder::new(&[]).android_path("android").build();
}
