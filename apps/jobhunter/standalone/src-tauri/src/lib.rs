mod read_api;
mod auth;
#[cfg(target_os="windows")]
mod auth_windows;

use serde_json::{json,Value};
use tauri::{Manager,State};
use auth::{AuthState,NativeConfig,SharedAuth};

fn config(app:&tauri::AppHandle)->Option<NativeConfig>{
    let dir=app.path().app_config_dir().ok()?;
    auth::load_config(&dir)
}

#[tauri::command]
async fn native_auth_status(app:tauri::AppHandle,state:State<'_,SharedAuth>)->Value{
    let cfg=config(&app);
    let Ok(mut s)=state.0.try_lock()else{return auth::status(cfg.is_some(),false,false);};
    if cfg.is_none(){s.session=None;s.block_refresh=true;}
    let verified=cfg.as_ref().and_then(|c|s.session.as_ref().filter(|session|session.valid_for(c)));
    auth::status(cfg.is_some(),verified.is_some(),verified.is_some_and(|v|v.remembered))
}

/// Only a user gesture in the local webview calls this command. No URL,
/// private script ID, email, OAuth client or token may be supplied by JS.
#[tauri::command]
async fn native_auth_start(app:tauri::AppHandle,webview:tauri::Webview,state:State<'_,SharedAuth>,remember:bool)->Value{
    let Ok(mut st)=state.0.try_lock()else{return auth::error("BUSY");};
    st.session=None;st.block_refresh=true;
    let Some(cfg)=config(&app)else{return auth::error("CONFIG");};
    #[cfg(target_os="windows")]
    let grant=auth_windows::authorize(&cfg,remember).await;
    #[cfg(target_os="android")]
    let grant={
        if remember{return auth::error("REMEMBER_UNSUPPORTED");}
        jobhunter_android_auth::authorize(&webview).await
          .map(|g|auth::Grant{access:g.access_token.clone(),refresh:None,scopes:g.granted_scopes.clone(),expires:None})
          .map_err(|_|"AUTH")
    };
    #[cfg(not(any(target_os="windows",target_os="android")))]
    let grant:Result<auth::Grant,&'static str>=Err("UNSUPPORTED");
    let _=&webview;
    let grant=match grant{Ok(g)=>g,Err(e)=>return auth::error(e)};
    let mut session=match auth::verify(&grant,cfg,false).await{Ok(s)=>s,Err(e)=>return auth::error(e)};
    #[cfg(target_os="windows")]
    {
        if remember{
            session.remembered=grant.refresh.as_deref().is_some_and(|r|auth_windows::remember(session.config(),r));
            if !session.remembered&&!auth_windows::forget(){return auth::error("LOCAL_CREDENTIAL_ERASE_FAILED");}
        }else if !auth_windows::forget(){
            // Don't silently claim session-only mode if a previous credential
            // could not be removed. Keep fail-closed and report local cleanup.
            return auth::error("LOCAL_CREDENTIAL_ERASE_FAILED");
        }
    }
    let remembered=session.remembered;
    st.block_refresh=!remembered;
    st.session=Some(session);
    json!({"ok":true,"authorized":true,"remembered":remembered})
}
#[tauri::command]
async fn native_auth_logout(state:State<'_,SharedAuth>)->Value{
    let Ok(mut st)=state.0.try_lock()else{return auth::error("BUSY");};
    st.session=None;st.block_refresh=true;
    #[cfg(target_os="windows")]
    if !auth_windows::forget(){return auth::error("LOCAL_CREDENTIAL_ERASE_FAILED");}
    json!({"ok":true,"authorized":false,"remembered":false})
}

#[cfg(target_os="windows")]
async fn resume(st:&mut AuthState,cfg:NativeConfig)->Result<(),&'static str>{
    if st.block_refresh{return Err("AUTH_REQUIRED");}
    let saved=auth_windows::remembered(&cfg).ok_or("AUTH_REQUIRED")?;
    let grant=auth_windows::refresh(&cfg,&saved).await?;
    let mut session=auth::verify(&grant,cfg,true).await?;
    // Rotation is allowed only after the new access token passed owner/scope verification.
    if let Some(new)=grant.refresh.as_deref(){
        session.remembered=auth_windows::remember(session.config(),new);
        if !session.remembered{st.block_refresh=true;if !auth_windows::forget(){return Err("LOCAL_CREDENTIAL_ERASE_FAILED");}}
    }
    st.session=Some(session);Ok(())
}
#[cfg(not(target_os="windows"))]
async fn resume(_st:&mut AuthState,_cfg:NativeConfig)->Result<(),&'static str>{Err("AUTH_REQUIRED")}

/// Native credential boundary: no arguments for a caller, no direct Sheets
/// fallback, no write methods. An unconfigured build remains empty.
#[tauri::command]
async fn lees_vacatures(app:tauri::AppHandle,state:State<'_,SharedAuth>)->Value{
    let Ok(mut st)=state.0.try_lock()else{return auth::error("BUSY");};
    let Some(cfg)=config(&app)else{st.session=None;st.block_refresh=true;return auth::error("CONFIG");};
    if !st.session.as_ref().is_some_and(|s|s.valid_for(&cfg)){
        st.session=None;
        if let Err(e)=resume(&mut st,cfg).await{
            st.block_refresh=true;return auth::error(e);
        }
    }
    let Some(session)=st.session.as_ref()else{return auth::error("AUTH_REQUIRED");};
    let result=read_api::read_script(&session.config().script_id,session.access()).await;
    if matches!(result["code"].as_str(),Some("AUTH_REQUIRED"|"GEEN_TOEGANG")){
        st.session=None;
        if result["code"]=="GEEN_TOEGANG"{st.block_refresh=true;}
    }
    result
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder=tauri::Builder::default().manage(SharedAuth::default());
    #[cfg(target_os="android")]
    let builder=builder.plugin(jobhunter_android_auth::init());
    builder
        .setup(|app| {
            let config = app.config().app.windows.first().ok_or("missing local window config")?;
            tauri::WebviewWindowBuilder::from_config(app, config)?
                .on_navigation(|url| read_api::local_navigation(url))
                .build()?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![lees_vacatures,native_auth_status,native_auth_start,native_auth_logout])
        .run(tauri::generate_context!())
        .expect("JobHunter native application could not start");
}

#[cfg(test)]
mod tests{
    #[test]fn disconnected_error_never_returns_native_secrets_or_data(){
        let v=crate::auth::error("CONFIG");
        assert_eq!(v["ok"],false);assert_eq!(v["alleen_lezen"],true);
        assert_eq!(v["items"],serde_json::json!([]));
        assert!(v.get("token").is_none());assert!(v.get("script_id").is_none());
    }
}
