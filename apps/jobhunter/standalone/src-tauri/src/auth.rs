//! Native-only authorization state and exact least-privilege boundary.
//! No secrets/token/script-id/email are ever returned to the local web UI.
use serde::{Deserialize,Serialize};
use serde_json::{json,Value};
use std::{fs,path::Path,time::{Duration,Instant}};
use zeroize::Zeroize;

pub const REQUESTED_SCOPES:[&str;2]=["https://www.googleapis.com/auth/userinfo.email","https://www.googleapis.com/auth/spreadsheets.readonly"];
const CONFIG_NAME:&str="native-oauth.json";

#[derive(Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields)]
pub struct NativeConfig{
    schema_version:u8,
    pub platform:String,
    pub owner_email:String,
    pub script_id:String,
    pub desktop_client_id:Option<String>,
    pub desktop_client_secret:Option<String>,
}
impl Drop for NativeConfig{
    fn drop(&mut self){if let Some(s)=self.desktop_client_secret.as_mut(){s.zeroize();}}
}
fn bounded(s:&str,n:usize)->bool{!s.is_empty()&&s.len()<=n&&!s.chars().any(|c|c.is_control()||c.is_whitespace())}
fn script_id(s:&str)->bool{(20..=200).contains(&s.len())&&s.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'-'||b==b'_')}
fn email(s:&str)->bool{bounded(s,254)&&s.split_once('@').is_some_and(|(a,b)|!a.is_empty()&&!b.is_empty()&&!b.contains('@'))}
fn desktop_client(s:&str)->bool{
    bounded(s,200)&&s.strip_suffix(".apps.googleusercontent.com").is_some_and(|p|!p.is_empty()&&p.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'-'||b==b'_'))
}
pub fn parse_config(raw:&[u8],platform:&str)->Option<NativeConfig>{
    if raw.len()>8192{return None;}
    let c=serde_json::from_slice::<NativeConfig>(raw).ok()?;
    if c.schema_version!=1||c.platform!=platform||!script_id(&c.script_id)||!email(&c.owner_email){return None;}
    match platform{
        "windows" if c.desktop_client_id.as_deref().is_some_and(desktop_client)&&c.desktop_client_secret.as_deref().is_some_and(|s|bounded(s,256))=>Some(c),
        "android" if c.desktop_client_id.is_none()&&c.desktop_client_secret.is_none()=>Some(c),
        _=>None,
    }
}
pub fn platform()->&'static str{
    if cfg!(target_os="windows"){"windows"}else if cfg!(target_os="android"){"android"}else{"unsupported"}
}
pub fn load_config(dir:&Path)->Option<NativeConfig>{
    let p=dir.join(CONFIG_NAME);
    let meta=fs::symlink_metadata(&p).ok()?;
    if !meta.is_file()||meta.file_type().is_symlink()||meta.len()>8192{return None;}
    let raw=fs::read(p).ok()?;
    parse_config(&raw,platform())
}
pub fn exact_scopes(scopes:&[String])->bool{
    // Exact currently approved Apps Script scope pair, no openid/profile alias.
    let mut mail=false;let mut sheets=false;
    for s in scopes{match s.as_str(){
        "https://www.googleapis.com/auth/userinfo.email"=>mail=true,
        "https://www.googleapis.com/auth/spreadsheets.readonly"=>sheets=true,
        _=>return false,
    }}
    mail&&sheets
}
pub fn verified_owner(body:&[u8],expected:&str)->bool{
    if body.len()>16384{return false;}
    let Ok(v)=serde_json::from_slice::<Value>(body)else{return false;};
    v["verified_email"]==true&&v["email"].as_str().is_some_and(|s|s.eq_ignore_ascii_case(expected))
}
pub struct Grant{
    pub access:String,
    pub refresh:Option<String>,
    pub scopes:Vec<String>,
    pub expires:Option<u64>,
}
impl Drop for Grant{
    fn drop(&mut self){self.access.zeroize();if let Some(r)=self.refresh.as_mut(){r.zeroize();}}
}
pub struct Session{
    access:String,
    expires_at:Instant,
    pub remembered:bool,
    config:NativeConfig,
}
impl Drop for Session{fn drop(&mut self){self.access.zeroize();}}
impl Session{
    pub fn matches_config(&self,cfg:&NativeConfig)->bool{self.config==*cfg}
    pub fn valid_for(&self,cfg:&NativeConfig)->bool{self.matches_config(cfg)&&self.expires_at>Instant::now()+Duration::from_secs(10)}
    pub fn access(&self)->&str{&self.access}
    pub fn config(&self)->&NativeConfig{&self.config}
}
pub async fn verify(grant:&Grant,cfg:NativeConfig,remembered:bool)->Result<Session,&'static str>{
    if !bounded(&grant.access,8192)||!exact_scopes(&grant.scopes){return Err("SCOPE");}
    // Android foreground tokens don't report expiry here. Keep a conservative
    // app-side session cap, not a claim about actual token expiry.
    let seconds=match(grant.expires,cfg.platform.as_str()){
        (Some(n),_) if (30..=86400).contains(&n)=>n,
        (None,"android")=>300,
        _=>return Err("AUTH"),
    };
    let http=reqwest::Client::builder().redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(15)).build().map_err(|_|"AUTH")?;
    let mut response=http.get("https://www.googleapis.com/oauth2/v2/userinfo?fields=email,verified_email")
        .bearer_auth(&grant.access).send().await.map_err(|_|"AUTH")?;
    if !response.status().is_success()||response.content_length().is_some_and(|n|n>16384){return Err("AUTH");}
    let mut bytes=Vec::new();
    loop{match response.chunk().await{
        Ok(Some(c)) if c.len()<=16384usize.saturating_sub(bytes.len())=>bytes.extend_from_slice(&c),
        Ok(None)=>break,_=>return Err("AUTH"),
    }}
    if !verified_owner(&bytes,&cfg.owner_email){return Err("OWNER");}
    Ok(Session{access:grant.access.clone(),expires_at:Instant::now()+Duration::from_secs(seconds),remembered,config:cfg})
}
pub struct AuthState{pub session:Option<Session>,pub block_refresh:bool,pub cleanup_failed:bool}
// A fresh process never resumes a stored token without explicit owner action.
impl Default for AuthState{fn default()->Self{Self{session:None,block_refresh:true,cleanup_failed:false}}}
impl AuthState{pub fn invalidate(&mut self){self.session=None;self.block_refresh=true;}pub fn auto_refresh_allowed(&self)->bool{!self.block_refresh&&!self.cleanup_failed}}
pub struct SharedAuth(pub tokio::sync::Mutex<AuthState>);
impl Default for SharedAuth{fn default()->Self{Self(tokio::sync::Mutex::new(AuthState::default()))}}
pub fn error(code:&str)->Value{json!({"ok":false,"code":code,"alleen_lezen":true,"items":[]})}
pub fn status(configured:bool,authorized:bool,remembered:bool,can_resume:bool,cleanup_failed:bool)->Value{
    json!({"configured":configured,"authorized":authorized,"remembered":remembered,"platform":platform(),
      "remember_supported":cfg!(target_os="windows"),"can_resume":can_resume,"cleanup_failed":cleanup_failed})
}

/// Only an OS credential store may retain this record. Never serialize to a
/// browser or ordinary file; config/identity binding prevents cross-account reuse.
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Remembered{pub client_id:String,pub owner_email:String,pub script_id:String,pub refresh:String}
impl Drop for Remembered{fn drop(&mut self){self.refresh.zeroize();}}
impl Remembered{
    pub fn new(cfg:&NativeConfig,refresh:&str)->Option<Self>{
        if !bounded(refresh,2048){return None;}
        Some(Self{client_id:cfg.desktop_client_id.clone()?,owner_email:cfg.owner_email.clone(),script_id:cfg.script_id.clone(),refresh:refresh.to_owned()})
    }
    pub fn matches(&self,cfg:&NativeConfig)->bool{
        cfg.desktop_client_id.as_deref()==Some(self.client_id.as_str())&&cfg.owner_email==self.owner_email&&cfg.script_id==self.script_id&&bounded(&self.refresh,2048)
    }
}
#[cfg(test)]
mod tests{
    use super::*;
    fn config(platform:&str)->Value{
        let mut v=json!({"schema_version":1,"platform":platform,"owner_email":"owner@example.invalid","script_id":"synthetic_script_identifier_abc"});
        if platform=="windows"{v["desktop_client_id"]=json!("synthetic-client.apps.googleusercontent.com");v["desktop_client_secret"]=json!("SYNTHETIC_CLIENT_ONLY");}
        v
    }
    #[test]fn strict_config_requires_platform_and_no_android_secret(){
        let w=config("windows");
        assert!(parse_config(w.to_string().as_bytes(),"windows").is_some());
        assert!(parse_config(w.to_string().as_bytes(),"android").is_none());
        let mut a=config("android");assert!(parse_config(a.to_string().as_bytes(),"android").is_some());
        a["desktop_client_secret"]=json!("test");assert!(parse_config(a.to_string().as_bytes(),"android").is_none());
        let mut x=w;x["redirect_uri"]=json!("https://example.invalid");assert!(parse_config(x.to_string().as_bytes(),"windows").is_none());
    }
    #[test]fn strict_scope_and_identity(){
        let good=REQUESTED_SCOPES.map(String::from);
        assert!(exact_scopes(&good));
        let bad=[good[0].clone(),"https://www.googleapis.com/auth/spreadsheets".into()];
        assert!(!exact_scopes(&bad));
        let mut broad=good.to_vec();broad.push("openid".into());assert!(!exact_scopes(&broad));
        assert!(!exact_scopes(&good[..1]));
        assert!(!exact_scopes(&["email".into(),good[1].clone()]));
        assert!(verified_owner(br#"{"email":"OWNER@example.invalid","verified_email":true}"#,"owner@example.invalid"));
        assert!(!verified_owner(br#"{"email":"other@example.invalid","verified_email":true}"#,"owner@example.invalid"));
        assert!(!verified_owner(br#"{"email":"owner@example.invalid","verified_email":false}"#,"owner@example.invalid"));
    }
    #[test]fn remember_binding_rejects_other_config(){
        let w=parse_config(config("windows").to_string().as_bytes(),"windows").unwrap();
        let k=Remembered::new(&w,"FAKE_REFRESH_NOT_REAL").unwrap();assert!(k.matches(&w));
        let mut other=config("windows");other["owner_email"]=json!("other@example.invalid");
        let o=parse_config(other.to_string().as_bytes(),"windows").unwrap();assert!(!k.matches(&o));
        assert!(!status(false,false,false,false,false).to_string().contains("owner@example"));
        assert!(!AuthState::default().auto_refresh_allowed()); // restart never auto-resumes
        let mut live=AuthState{session:None,block_refresh:false,cleanup_failed:false};assert!(live.auto_refresh_allowed());
        live.invalidate();live.cleanup_failed=true;assert!(!live.auto_refresh_allowed());
        // even if OS deletion fails and an old encrypted record remains, a new process can't read automatically
        assert!(k.matches(&w));assert!(!AuthState::default().auto_refresh_allowed());
    }
}
