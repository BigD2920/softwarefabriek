//! Private Android-native Google authorization bridge.
//! The grant is for a trusted Rust caller only, not a Tauri IPC return value.
use serde::Deserialize;
use zeroize::Zeroize;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AuthorizationGrant {
    pub access_token: String,
    pub granted_scopes: Vec<String>,
}

impl Drop for AuthorizationGrant { fn drop(&mut self) { self.access_token.zeroize(); } }

// No underlying platform/Google errors are propagated to caller/UI.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum AuthorizationError {
    Unavailable,
    AuthorizationFailed,
}

#[cfg(target_os = "android")]
mod android {
    use super::{AuthorizationError, AuthorizationGrant};
    use tauri::{
        plugin::{Builder, PluginHandle, TauriPlugin},
        Manager, Runtime, Webview,
    };

    // The managed state is deliberately private; no command handlers are installed.
    struct AndroidAuthorization<R: Runtime>(PluginHandle<R>);

    pub fn init<R: Runtime>() -> TauriPlugin<R> {
        Builder::new("jobhunter-android-auth")
            .setup(|app, api| {
                let handle = api.register_android_plugin(
                    "com.bigd2920.jobhunter.auth",
                    "GoogleAuthorizationPlugin",
                )?;
                app.manage(AndroidAuthorization(handle));
                Ok(())
            })
            .build()
    }

    /// Requires the trusted caller to supply the actual originating webview,
    /// after explicit user interaction and private config validation.
    /// No arguments from the webview are passed to Google. The caller must
    /// validate owner and exact granted scopes before making a Google API call.
    pub async fn authorize<R: Runtime>(
        webview: &Webview<R>,
    ) -> Result<AuthorizationGrant, AuthorizationError> {
        let state = webview
            .try_state::<AndroidAuthorization<R>>()
            .ok_or(AuthorizationError::Unavailable)?;
        state
            .inner().0
            .run_mobile_plugin_with_webview_async(webview, "authorize", ())
            .await
            .map_err(|_| AuthorizationError::AuthorizationFailed)
    }
}

#[cfg(target_os = "android")]
pub use android::{authorize, init};

#[cfg(test)]
mod tests {
    use super::AuthorizationGrant;

    #[test]
    fn native_response_shape_is_strict_without_exposing_real_tokens() {
        let grant = serde_json::from_str::<AuthorizationGrant>(
            r#"{"accessToken":"synthetic-fixture","grantedScopes":["https://www.googleapis.com/auth/userinfo.email","https://www.googleapis.com/auth/spreadsheets.readonly"]}"#,
        ).unwrap();
        assert_eq!(grant.granted_scopes, ["https://www.googleapis.com/auth/userinfo.email", "https://www.googleapis.com/auth/spreadsheets.readonly"]);
        assert!(serde_json::from_str::<AuthorizationGrant>(
            r#"{"accessToken":"synthetic-fixture","grantedScopes":[],"serverAuthCode":"forbidden"}"#,
        ).is_err());
        assert!(serde_json::from_str::<AuthorizationGrant>(r#"{"grantedScopes":[]}"#).is_err());
    }
}
