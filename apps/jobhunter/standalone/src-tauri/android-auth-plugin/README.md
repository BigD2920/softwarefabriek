# JobHunter Android-native authorization boundary

Native source only; not enabled independently. This plugin doesn't have JS command permissions or guest JS. It is an Android-target dependency of the reviewed standalone Rust application. The Rust caller must validate private configuration and obtain an explicit user gesture, and it must validate Google's granted scopes and the account owner before any tracker read. See #649 and the private API-executable review.

Tauri 2.13+ contextual mobile calls are used; non-contextual calls fail closed. Google Play services' AuthorizationClient presents the foreground account/consent resolution through Android's activity result API. No WebView login, loopback listener, auth code, refresh token, extra requested scopes, logs or credentials on disk. A successful native response is the access token and the returned granted scopes; these are delivered to Rust only. It is not proof of authorization until Rust validates them.

Android integration in app Cargo.toml:
```toml
[target.'cfg(target_os = "android")'.dependencies]
jobhunter_android_auth = { package = "tauri-plugin-jobhunter-android-auth", path = "android-auth-plugin" }
```

Register the plugin only for Android:
```rust
#[cfg(target_os = "android")]
let builder = builder.plugin(jobhunter_android_auth::init());
```

Within the trusted native command, after config/intent checks:
```rust
let grant = jobhunter_android_auth::authorize(&webview).await;
// Validate returned scopes and owner before use; never serialize the grant.
```

Do not add this plugin to any capability permissions. Its build command list is deliberately empty. Real authorization still requires a Google-registered Android OAuth client for the exact application ID and signing certificate (and appropriate Play services), plus the approved private scripts deployment/configuration and owner consent. No real OAuth registration, authorization, write, release or deployment is performed here. Verify Android build and actual foreground lifecycle with a registered device separately. Official references: https://developers.google.com/identity/protocols/oauth2/resources/loopback-migration and https://v2.tauri.app/develop/plugins/develop-mobile/.
