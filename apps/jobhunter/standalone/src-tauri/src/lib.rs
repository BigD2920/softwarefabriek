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
/// Clear live memory before attempting optional OS-vault deletion. A failed
/// delete cannot enable automatic refresh, even after restarting the app.
fn invalidate(st:&mut AuthState,erase:bool)->Result<(),&'static str>{
    st.invalidate();
    #[cfg(target_os="windows")]
    if erase { if !auth_windows::forget(){st.cleanup_failed=true;return Err("LOCAL_CREDENTIAL_ERASE_FAILED");} st.cleanup_failed=false; }
    let _=erase;Ok(())
}

#[tauri::command]
async fn native_auth_status(app:tauri::AppHandle,state:State<'_,SharedAuth>)->Result<Value,String>{
    Ok(native_auth_status_inner(app,state).await)
}
async fn native_auth_status_inner(app:tauri::AppHandle,state:State<'_,SharedAuth>)->Value{
    let cfg=config(&app);
    let Ok(mut s)=state.0.try_lock()else{return auth::status(cfg.is_some(),false,false,false,false);};
    if s.session.as_ref().is_some_and(|session|!cfg.as_ref().is_some_and(|c|session.matches_config(c))){
        let _=invalidate(&mut s,true);
    }
    let verified=cfg.as_ref().and_then(|c|s.session.as_ref().filter(|session|session.valid_for(c)));
    #[cfg(target_os="windows")]
    let can_resume=!s.cleanup_failed&&cfg.as_ref().and_then(auth_windows::remembered).is_some();
    #[cfg(not(target_os="windows"))]
    let can_resume=false;
    auth::status(cfg.is_some(),verified.is_some(),verified.is_some_and(|v|v.remembered),can_resume,s.cleanup_failed)
}

/// Explicit new authorization. No URL, script ID, email, OAuth client or
/// token accepted from JS. Clear previous stored grant before fresh consent.
#[tauri::command]
async fn native_auth_start(app:tauri::AppHandle,webview:tauri::Webview,state:State<'_,SharedAuth>,remember:bool)->Result<Value,String>{
    Ok(native_auth_start_inner(app,webview,state,remember).await)
}
async fn native_auth_start_inner(app:tauri::AppHandle,webview:tauri::Webview,state:State<'_,SharedAuth>,remember:bool)->Value{
    let Ok(mut st)=state.0.try_lock()else{return auth::error("BUSY");};
    st.invalidate();
    let Some(cfg)=config(&app)else{return auth::error("CONFIG");};
    if let Err(e)=invalidate(&mut st,true){return auth::error(e);}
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
    if remember{
        session.remembered=grant.refresh.as_deref().is_some_and(|r|auth_windows::remember(session.config(),r));
        if !session.remembered&&!auth_windows::forget(){st.cleanup_failed=true;return auth::error("LOCAL_CREDENTIAL_ERASE_FAILED");}
    }
    let remembered=session.remembered;
    st.block_refresh=!remembered;
    st.session=Some(session);
    json!({"ok":true,"authorized":true,"remembered":remembered})
}
#[tauri::command]
async fn native_auth_logout(state:State<'_,SharedAuth>)->Result<Value,String>{
    Ok(native_auth_logout_inner(state).await)
}
async fn native_auth_logout_inner(state:State<'_,SharedAuth>)->Value{
    let Ok(mut st)=state.0.try_lock()else{return auth::error("BUSY");};
    if let Err(e)=invalidate(&mut st,true){return auth::error(e);}
    json!({"ok":true,"authorized":false,"remembered":false})
}
#[cfg(target_os="windows")]
async fn resume(st:&mut AuthState,cfg:NativeConfig,explicit:bool)->Result<(),&'static str>{
    if !explicit&&!st.auto_refresh_allowed(){return Err("AUTH_REQUIRED");}
    let saved=auth_windows::remembered(&cfg).ok_or("AUTH_REQUIRED")?;
    let grant=auth_windows::refresh(&cfg,&saved).await?;
    let mut session=auth::verify(&grant,cfg,true).await?;
    if let Some(new)=grant.refresh.as_deref(){
        session.remembered=auth_windows::remember(session.config(),new);
        if !session.remembered&&!auth_windows::forget(){st.cleanup_failed=true;return Err("LOCAL_CREDENTIAL_ERASE_FAILED");}
    }
    st.block_refresh=!session.remembered;
    st.session=Some(session);Ok(())
}
#[cfg(not(target_os="windows"))]
async fn resume(_st:&mut AuthState,_cfg:NativeConfig,_explicit:bool)->Result<(),&'static str>{Err("UNSUPPORTED")}

/// Fresh process may resume an OS-stored grant ONLY via this explicit command.
#[tauri::command]
async fn native_auth_resume(app:tauri::AppHandle,state:State<'_,SharedAuth>)->Result<Value,String>{
    Ok(native_auth_resume_inner(app,state).await)
}
async fn native_auth_resume_inner(app:tauri::AppHandle,state:State<'_,SharedAuth>)->Value{
    let Ok(mut st)=state.0.try_lock()else{return auth::error("BUSY");};
    st.invalidate();
    if st.cleanup_failed{return auth::error("LOCAL_CREDENTIAL_ERASE_FAILED");}
    let Some(cfg)=config(&app)else{return auth::error("CONFIG");};
    if let Err(e)=resume(&mut st,cfg,true).await{
        return auth::error(invalidate(&mut st,true).err().unwrap_or(e));
    }
    json!({"ok":true,"authorized":true,"remembered":st.session.as_ref().is_some_and(|s|s.remembered)})
}

/// Native credential boundary: no arguments, no direct Sheets fallback,
/// no write methods. Automatic refresh only within explicitly authenticated
/// remembered session; never a fresh process, mismatch or revoked grant.
#[tauri::command]
async fn lees_vacatures(app:tauri::AppHandle,state:State<'_,SharedAuth>)->Result<Value,String>{
    Ok(lees_vacatures_inner(app,state).await)
}
async fn lees_vacatures_inner(app:tauri::AppHandle,state:State<'_,SharedAuth>)->Value{
    let Ok(mut st)=state.0.try_lock()else{return auth::error("BUSY");};
    let Some(cfg)=config(&app)else{
        let had=st.session.is_some();
        let cleanup=invalidate(&mut st,had);
        return auth::error(cleanup.err().unwrap_or("CONFIG"));
    };
    if st.session.as_ref().is_some_and(|s|!s.matches_config(&cfg)){
        return auth::error(invalidate(&mut st,true).err().unwrap_or("AUTH_REQUIRED"));
    }
    if !st.session.as_ref().is_some_and(|s|s.valid_for(&cfg)){
        st.session=None;
        if !st.auto_refresh_allowed(){return auth::error("AUTH_REQUIRED");}
        if let Err(e)=resume(&mut st,cfg,false).await{
            return auth::error(invalidate(&mut st,true).err().unwrap_or(e));
        }
    }
    let Some(session)=st.session.as_ref()else{return auth::error("AUTH_REQUIRED");};
    let result=read_api::read_script(&session.config().script_id,session.access()).await;
    if matches!(result["code"].as_str(),Some("AUTH_REQUIRED"|"GEEN_TOEGANG"|"CONFIG")){
        if let Err(e)=invalidate(&mut st,true){return auth::error(e);}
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
        .invoke_handler(tauri::generate_handler![lees_vacatures,native_auth_status,native_auth_start,native_auth_resume,native_auth_logout])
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
