//! Windows installed-app OAuth: system browser + PKCE/state loopback, never
//! WebView login. All endpoints fixed to Google; no token or config via IPC.
#![cfg(target_os="windows")]
use crate::auth::{Grant,NativeConfig,Remembered,REQUESTED_SCOPES};
use oauth2::{AuthType,AuthUrl,AuthorizationCode,ClientId,ClientSecret,CsrfToken,
    PkceCodeChallenge,RedirectUrl,RefreshToken,Scope,TokenResponse,TokenUrl};
use oauth2::basic::{BasicClient,BasicTokenType,BasicErrorResponseType,BasicRequestTokenError};
use oauth2::RequestTokenError;
use std::{io::{Read,Write},net::TcpListener,thread,time::{Duration,Instant}};
use zeroize::Zeroize;

const AUTH:&str="https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN:&str="https://oauth2.googleapis.com/token";
const SERVICE:&str="JobHunter Native OAuth";
const ACCOUNT:&str="owner-refresh-v1";

fn http()->Result<reqwest::Client,&'static str>{
    reqwest::Client::builder().redirect(reqwest::redirect::Policy::none()).timeout(Duration::from_secs(20)).build().map_err(|_|"AUTH")
}
#[derive(PartialEq,Eq)]
enum Callback{Code(String),Cancelled,Ignore}
fn callback(line:&str,expected:&str)->Callback{
    if line.len()>4096{return Callback::Ignore;}
    let mut parts=line.trim_end_matches(['\r','\n']).split_ascii_whitespace();
    let (Some("GET"),Some(target),Some(http),None)=(parts.next(),parts.next(),parts.next(),parts.next()) else{return Callback::Ignore;};
    if !matches!(http,"HTTP/1.1"|"HTTP/1.0")||!target.starts_with("/oauth2/callback?")||target.contains('#'){return Callback::Ignore;}
    let Ok(url)=url::Url::parse(&format!("http://127.0.0.1{target}"))else{return Callback::Ignore;};
    if url.path()!="/oauth2/callback"{return Callback::Ignore;}
    let(mut state,mut code,mut error)=(None,None,None);
    for(k,v)in url.query_pairs(){
        let slot=match k.as_ref(){"state"=>&mut state,"code"=>&mut code,"error"=>&mut error,_=>continue};
        if slot.is_some()||v.len()>2048{return Callback::Ignore;}
        *slot=Some(v.into_owned());
    }
    if state.as_deref()!=Some(expected){return Callback::Ignore;}
    match(code,error){
        (Some(c),None) if !c.is_empty()&&!c.chars().any(|z|z.is_control()||z.is_whitespace())=>Callback::Code(c),
        (None,Some(_))=>Callback::Cancelled,
        _=>Callback::Ignore,
    }
}
fn listener_wait(listener:TcpListener,expected:String)->Result<String,&'static str>{
    let deadline=Instant::now()+Duration::from_secs(120);
    listener.set_nonblocking(true).map_err(|_|"AUTH")?;
    let mut attempts=0;
    while Instant::now()<deadline&&attempts<24{
        let(mut stream,peer)=match listener.accept(){
            Ok(s)=>s,
            Err(e) if e.kind()==std::io::ErrorKind::WouldBlock=>{thread::sleep(Duration::from_millis(30));continue;},
            Err(_)=>return Err("AUTH"),
        };
        attempts+=1;
        if !peer.ip().is_loopback(){continue;}
        let _=stream.set_nonblocking(false);
        let mut line=Vec::new();let mut buf=[0u8;512];
        while line.len()<4096&&Instant::now()<deadline{
            let remain=deadline.saturating_duration_since(Instant::now()).min(Duration::from_secs(2));
            if remain.is_zero(){break;}
            let _=stream.set_read_timeout(Some(remain));
            match stream.read(&mut buf){
                Ok(0)|Err(_)=>break,
                Ok(n)=>{if let Some(i)=buf[..n].iter().position(|b|*b==b'\n'){
                    if line.len()+i+1<=4096{line.extend_from_slice(&buf[..=i]);}
                    break;
                }else{if line.len()+n>4096{break;}line.extend_from_slice(&buf[..n]);}}
            }
        }
        let result=if line.last()==Some(&b'\n'){std::str::from_utf8(&line).ok().map_or(Callback::Ignore,|s|callback(s,&expected))}else{Callback::Ignore};
        let _=stream.set_write_timeout(Some(Duration::from_secs(1)));
        let body=if matches!(result,Callback::Ignore){"Request rejected."}else{"You can close this tab and return to JobHunter."};
        let status=if matches!(result,Callback::Ignore){"400 Bad Request"}else{"200 OK"};
        let _=write!(stream,"HTTP/1.1 {status}\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Security-Policy: default-src 'none'\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{}",body.len(),body);
        match result{Callback::Code(c)=>return Ok(c),Callback::Cancelled=>return Err("CANCELLED"),Callback::Ignore=>{}}
    }
    Err("TIMEOUT")
}

pub async fn authorize(cfg:&NativeConfig,remember:bool)->Result<Grant,&'static str>{
    let listener=TcpListener::bind(("127.0.0.1",0)).map_err(|_|"AUTH")?;
    let port=listener.local_addr().map_err(|_|"AUTH")?.port();
    let redirect=RedirectUrl::new(format!("http://127.0.0.1:{port}/oauth2/callback")).map_err(|_|"AUTH")?;
    let client=BasicClient::new(ClientId::new(cfg.desktop_client_id.clone().ok_or("CONFIG")?))
        .set_client_secret(ClientSecret::new(cfg.desktop_client_secret.clone().ok_or("CONFIG")?))
        .set_auth_uri(AuthUrl::new(AUTH.to_owned()).map_err(|_|"AUTH")?)
        .set_token_uri(TokenUrl::new(TOKEN.to_owned()).map_err(|_|"AUTH")?)
        .set_auth_type(AuthType::RequestBody).set_redirect_uri(redirect);
    let(challenge,verifier)=PkceCodeChallenge::new_random_sha256();
    let mut req=client.authorize_url(CsrfToken::new_random).set_pkce_challenge(challenge)
        .add_extra_param("include_granted_scopes","false")
        .add_extra_param("access_type",if remember{"offline"}else{"online"})
        .add_extra_param("prompt",if remember{"consent"}else{"select_account"});
    for scope in REQUESTED_SCOPES{req=req.add_scope(Scope::new(scope.to_owned()));}
    let(url,state)=req.url();
    if url.scheme()!="https"||url.host_str()!=Some("accounts.google.com"){return Err("AUTH");}
    open::that_detached(url.as_str()).map_err(|_|"BROWSER")?;
    let expected=state.secret().to_owned();
    let code=tokio::task::spawn_blocking(move||listener_wait(listener,expected)).await.map_err(|_|"AUTH")??;
    let token=client.exchange_code(AuthorizationCode::new(code)).set_pkce_verifier(verifier)
        .request_async(&http()?).await.map_err(|_|"AUTH")?;
    if token.token_type()!=&BasicTokenType::Bearer{return Err("AUTH");}
    Ok(Grant{access:token.access_token().secret().to_owned(),
        refresh:if remember{token.refresh_token().map(|r|r.secret().to_owned())}else{None},
        expires:token.expires_in().map(|d|d.as_secs()),
        scopes:token.scopes().map(|ss|ss.iter().map(|s|s.as_str().to_owned()).collect()).unwrap_or_default()})
}
// Map only the typed OAuth error, never include Google's raw description/body.
fn refresh_error<E:std::error::Error+'static>(err:BasicRequestTokenError<E>)->&'static str{
    match err{
        RequestTokenError::ServerResponse(e) if e.error()==&BasicErrorResponseType::InvalidGrant => "AUTH_REQUIRED",
        _=>"AUTH",
    }
}
pub async fn refresh(cfg:&NativeConfig,saved:&Remembered)->Result<Grant,&'static str>{
    if !saved.matches(cfg){return Err("CONFIG");}
    let client=BasicClient::new(ClientId::new(cfg.desktop_client_id.clone().ok_or("CONFIG")?))
      .set_client_secret(ClientSecret::new(cfg.desktop_client_secret.clone().ok_or("CONFIG")?))
      .set_auth_type(AuthType::RequestBody)
      .set_token_uri(TokenUrl::new(TOKEN.to_owned()).map_err(|_|"AUTH")?);
    let key=RefreshToken::new(saved.refresh.clone());
    let mut request=client.exchange_refresh_token(&key);
    for scope in REQUESTED_SCOPES{request=request.add_scope(Scope::new(scope.to_owned()));}
    let token=request.request_async(&http()?).await.map_err(refresh_error)?;
    if token.token_type()!=&BasicTokenType::Bearer{return Err("AUTH");}
    Ok(Grant{access:token.access_token().secret().to_owned(),refresh:token.refresh_token().map(|r|r.secret().to_owned()),
        expires:token.expires_in().map(|d|d.as_secs()),
        scopes:token.scopes().map(|ss|ss.iter().map(|s|s.as_str().to_owned()).collect()).unwrap_or_default()})
}
fn entry()->Result<keyring::Entry,keyring::Error>{keyring::Entry::new(SERVICE,ACCOUNT)}
pub fn remembered(cfg:&NativeConfig)->Option<Remembered>{
    let mut raw=entry().ok()?.get_password().ok()?;
    let result=serde_json::from_str::<Remembered>(&raw).ok().filter(|r|r.matches(cfg));
    raw.zeroize();result
}
pub fn remember(cfg:&NativeConfig,token:&str)->bool{
    let Some(record)=Remembered::new(cfg,token)else{return false;};
    let Ok(mut raw)=serde_json::to_string(&record)else{return false;};
    let ok=entry().and_then(|e|e.set_password(&raw)).is_ok();raw.zeroize();ok
}
pub fn forget()->bool{
    match entry().and_then(|e|e.delete_credential()){Ok(())|Err(keyring::Error::NoEntry)=>true,_=>false}
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]fn expired_or_revoked_refresh_requires_new_consent_without_raw_error(){
        use oauth2::basic::BasicErrorResponse;
        let invalid:BasicRequestTokenError<std::io::Error>=RequestTokenError::ServerResponse(BasicErrorResponse::new(BasicErrorResponseType::InvalidGrant,Some("PRIVATE_SENTINEL".into()),None));
        assert_eq!(refresh_error(invalid),"AUTH_REQUIRED");
        let other:BasicRequestTokenError<std::io::Error>=RequestTokenError::ServerResponse(BasicErrorResponse::new(BasicErrorResponseType::InvalidClient,None,None));
        assert_eq!(refresh_error(other),"AUTH");
    }
    #[test]fn callback_exact_path_state_and_single_code(){
        assert!(matches!(callback("GET /oauth2/callback?code=FAKE&state=STATE HTTP/1.1\r\n","STATE"),Callback::Code(c) if c=="FAKE"));
        assert!(matches!(callback("GET /oauth2/callback?error=access_denied&state=STATE HTTP/1.1","STATE"),Callback::Cancelled));
        for req in ["GET /oauth2/callback?code=FAKE&state=OTHER HTTP/1.1","GET /oauth2/callback?code=A&code=B&state=STATE HTTP/1.1",
            "GET /oauth2/callback?code=A&state=STATE&state=STATE HTTP/1.1","GET /wrong?code=FAKE&state=STATE HTTP/1.1",
            "POST /oauth2/callback?code=FAKE&state=STATE HTTP/1.1","GET /oauth2/callback?code=FAKE&error=x&state=STATE HTTP/1.1"]{
            assert!(matches!(callback(req,"STATE"),Callback::Ignore));
        }
    }
}
