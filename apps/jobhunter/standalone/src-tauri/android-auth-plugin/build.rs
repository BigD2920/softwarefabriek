// Deliberately empty command list: there is no guest JS/ACL authorization command.
fn main() {
    tauri_plugin::Builder::new(&[]).android_path("android").build();
}
