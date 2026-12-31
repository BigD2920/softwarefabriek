//! Private Android-native observation/launch adapter for the fixed JobHunter
//! package. All returned statuses are sanitized. No guest IPC is installed.
use serde::Deserialize;

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ObservationStatus {
    NotInstalled,
    InstalledUnverified,
    InstalledVerified,
    Unsupported,
    Unavailable,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum LaunchStatus {
    LaunchRequested,
    NotInstalled,
    InstalledUnverified,
    Unsupported,
    Unavailable,
    LaunchFailed,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct NativeStatus<T> {
    status: T,
}

#[cfg(target_os = "android")]
mod android {
    use super::{LaunchStatus, NativeStatus, ObservationStatus};
    use tauri::{
        plugin::{Builder, PluginHandle, TauriPlugin},
        Manager, Runtime, Webview,
    };

    struct KnownApps<R: Runtime>(PluginHandle<R>);

    pub fn init<R: Runtime>() -> TauriPlugin<R> {
        Builder::new("jobhunter-known-apps-android")
            .setup(|app, api| {
                let handle = api.register_android_plugin(
                    "com.bigd2920.softwarefabriek.knownapps",
                    "KnownAppsPlugin",
                )?;
                app.manage(KnownApps(handle));
                Ok(())
            })
            .build()
    }

    /// The caller supplies the actual originating webview, not an arbitrary
    /// package or path. Only an opaque sanitized status is returned.
    pub async fn observe<R: Runtime>(webview: &Webview<R>) -> ObservationStatus {
        let Some(state) = webview.try_state::<KnownApps<R>>() else {
            return ObservationStatus::Unavailable;
        };
        match state.inner().0
            .run_mobile_plugin_with_webview_async::<NativeStatus<ObservationStatus>>(
                webview, "observe", (),
            )
            .await
        {
            Ok(result) => result.status,
            Err(_) => ObservationStatus::Unavailable,
        }
    }

    /// The trusted outer Rust command must consume its fresh, single-use
    /// observation ticket and require the user's explicit launch action first.
    /// Android independently revalidates the current signer and exact
    /// launcher component before asking the OS to start the fixed app.
    pub async fn launch<R: Runtime>(webview: &Webview<R>) -> LaunchStatus {
        let Some(state) = webview.try_state::<KnownApps<R>>() else {
            return LaunchStatus::Unavailable;
        };
        match state.inner().0
            .run_mobile_plugin_with_webview_async::<NativeStatus<LaunchStatus>>(
                webview, "launch", (),
            )
            .await
        {
            Ok(result) => result.status,
            Err(_) => LaunchStatus::Unavailable,
        }
    }
}

#[cfg(target_os = "android")]
pub use android::{init, launch, observe};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn native_status_has_only_sanitized_values() {
        let result = serde_json::from_str::<NativeStatus<ObservationStatus>>(
            r#"{"status":"installed_unverified"}"#,
        ).unwrap();
        assert_eq!(result.status, ObservationStatus::InstalledUnverified);
        assert!(serde_json::from_str::<NativeStatus<ObservationStatus>>(
            r#"{"status":"installed_verified","package":"unexpected"}"#,
        ).is_err());
        assert!(serde_json::from_str::<NativeStatus<ObservationStatus>>(
            r#"{"status":"https://unexpected.invalid"}"#,
        ).is_err());
        let result = serde_json::from_str::<NativeStatus<LaunchStatus>>(
            r#"{"status":"launch_requested"}"#,
        ).unwrap();
        assert_eq!(result.status, LaunchStatus::LaunchRequested);
    }
}
