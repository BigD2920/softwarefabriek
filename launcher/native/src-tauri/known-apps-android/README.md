# Android native known-app boundary (JobHunter only)

Source-only private Rust adapter. Does not launch anything at build/test time; no device access or registration. The only visible package declared by this plugin is `com.bigd2920.jobhunter`. No `QUERY_ALL_PACKAGES`, wildcard intent query, URI, webview package/path arguments, filesystem search or package manager shell command. No signing certificate is trusted yet: the immutable compile-time pin is **null**, so even an installed JobHunter is unverified and cannot be launched. Only separately reviewed authenticated release-signing evidence may supply a future SHA-256 pin; never trust a debug/preview/TOFU certificate.

New native-only Android dependency (does not add a JS capability):
```toml
[target.'cfg(target_os = "android")'.dependencies]
jobhunter_known_apps_android = { package = "tauri-plugin-jobhunter-known-apps-android", path = "known-apps-android" }
```

With Tauri 2.13+ contextual mobile calls:
```rust
#[cfg(target_os = "android")]
let builder = builder.plugin(jobhunter_known_apps_android::init());
```

Trusted Rust caller:
```rust
let observation = jobhunter_known_apps_android::observe(&webview).await;
// Only upon explicit user action, after consuming the outer fresh observation ticket:
let result = jobhunter_known_apps_android::launch(&webview).await;
```
Both functions return closed enums; no package, signer hash, component, activity or raw error details. The outer caller must bind and consume a fresh ticket for the exact known app before invoking `launch`. This adapter independently checks the current single signer (API 28+), refuses non-matching and multi-signers, resolves exactly one package-scoped exported enabled MAIN/LAUNCHER component, verifies the signer again, and repeats the entire inspection just before explicit fixed-component launch from the originating foreground activity. Android PackageManager is not a transactional signer+launch API; the checks reduce the race window but cannot prove atomicity when a package is replaced concurrently. No implicit external intent, URI, intent extras or fallback. `launch_requested` means Android accepted the start request, not proof of a successful opening.

Do not add this plugin to app capability grants: empty build command list, no guest API, no Rust invoke handler. Verify compile in integrated Android CI and test device visibility/foreground/cancel/replacement behavior before considering native launch. The pin must remain null until signed durable artifacts and signing identity are independently established. Synthetic tests only.
