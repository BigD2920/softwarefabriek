//! Private native API boundary. No OAuth registration/config/token currently
//! exists in this build. The transport is deliberately not exposed via IPC
//! until a reviewed native credential provider supplies the approved token.
use serde_json::{json, Value};
use std::time::Duration;
use url::Url;

const LIMIT: usize = 8 * 1024 * 1024;
const MAX_ITEMS: usize = 2000;
const FIELDS: [&str; 13] = ["id","titel","bedrijf","gemeente","reistijd_min","loon_van",
    "loon_tot","kanaal","score","deadline","status","brief","link"];

pub fn local_navigation(url: &Url) -> bool {
    matches!((url.scheme(),url.host_str()), ("tauri",Some("localhost")) |
      ("http",Some("tauri.localhost")) | ("https",Some("tauri.localhost"))) &&
      url.port().is_none() && url.username().is_empty() && url.password().is_none()
}
fn script_request(script_id: &str) -> Option<(Url,Value)> {
    if !(20..=200).contains(&script_id.len()) ||
      !script_id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') {return None;}
    let url=Url::parse(&format!("https://script.googleapis.com/v1/scripts/{}:run",script_id)).ok()?;
    Some((url,json!({"function":"jhNativeLijst","parameters":[],"devMode":false})))
}
fn error() -> Value {json!({"ok":false,"code":"LEZEN","alleen_lezen":true,"items":[]})}
fn valid_timestamp(s:&str)->bool{
    let b=s.as_bytes();if b.len()!=24{return false;}
    if b[4]!=b'-'||b[7]!=b'-'||b[10]!=b'T'||b[13]!=b':'||b[16]!=b':'||b[19]!=b'.'||b[23]!=b'Z'{return false;}
    let n=|start:usize,end:usize|->Option<u32>{
        if !b[start..end].iter().all(u8::is_ascii_digit){return None;}
        std::str::from_utf8(&b[start..end]).ok()?.parse().ok()
    };
    let(Some(y),Some(m),Some(d),Some(h),Some(min),Some(sec),Some(_ms))=(n(0,4),n(5,7),n(8,10),n(11,13),n(14,16),n(17,19),n(20,23))else{return false;};
    if !(2000..=9999).contains(&y)||!(1..=12).contains(&m)||h>23||min>59||sec>59{return false;}
    let max=match m{2 if y%4==0&&(y%100!=0||y%400==0)=>29,2=>28,4|6|9|11=>30,_=>31};
    (1..=max).contains(&d)
}
fn read_result(raw: &[u8]) -> Value {
    if raw.len()>LIMIT{return error();}
    let Ok(v)=serde_json::from_slice::<Value>(raw) else {return error();};
    if v["done"]!=true || v.get("error").is_some() {return error();}
    let r=&v["response"]["result"];
    if r["schema_version"]!=1 || r["alleen_lezen"]!=true{return error();}
    if r["ok"]!=true {
        return match r["code"].as_str(){Some("GEEN_TOEGANG")=>crate::auth::error("GEEN_TOEGANG"),Some("CONFIG")=>crate::auth::error("CONFIG"),_=>error()};
    }
    let Some(gelezen)=r["gelezen_op"].as_str().filter(|s|valid_timestamp(s))else{return error();};
    let Some(noodstop)=r["noodstop"].as_bool()else{return error();};
    let Some(max)=r["score_max"].as_u64().filter(|n|[5,10,100].contains(n))else{return error();};
    let Some(items)=r["items"].as_array().filter(|rows|rows.len()<=MAX_ITEMS)else{return error();};
    let mut out=Vec::with_capacity(items.len());
    for row in items {
        if !row.is_object(){return error();}
        let mut item=serde_json::Map::new();
        for f in FIELDS {
            let v=row.get(f).unwrap_or(&Value::Null);
            let valid=if matches!(f,"reistijd_min"|"loon_van"|"loon_tot"|"score"){
                v.is_null() || v.as_f64().is_some_and(|n| n.is_finite())
            }else{
                v.is_null() || v.as_str().is_some_and(|s|s.len()<=if f=="brief"{65536}else{4096})
            };
            if !valid{return error();}
            item.insert(f.to_owned(),v.clone());
        }
        if item.get("id").and_then(Value::as_str).is_none_or(|s|s.trim().is_empty()){return error();}
        out.push(Value::Object(item));
    }
    json!({"ok":true,"alleen_lezen":true,"score_max":max,
      "noodstop":noodstop,"gelezen_op":gelezen,"items":out})
}

/// Fixed Google endpoint, fixed read-only method, no redirects and bounded
/// response. Only call after a separate reviewed native auth provider verifies
/// the OAuth owner + scopes and obtains the token locally. Never accept either
/// argument from IPC, web pages, logs or public source.
#[allow(dead_code)]
pub(super) async fn read_script(script_id: &str, bearer: &str) -> Value {
    let Some((url,body))=script_request(script_id)else{return error();};
    if bearer.is_empty() || bearer.len()>8192 || bearer.bytes().any(|b| b.is_ascii_whitespace()){return error();}
    let Ok(client)=reqwest::Client::builder().redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(15)).build()else{return error();};
    let Ok(mut response)=client.post(url).bearer_auth(bearer).json(&body).send().await else {return error();};
    if response.status()==reqwest::StatusCode::UNAUTHORIZED{return crate::auth::error("AUTH_REQUIRED");}
    if response.status()==reqwest::StatusCode::FORBIDDEN{return crate::auth::error("GEEN_TOEGANG");}
    if !response.status().is_success() || response.content_length().is_some_and(|n|n>LIMIT as u64){return error();}
    let mut bytes=Vec::new();
    loop {
        match response.chunk().await {
            Ok(Some(chunk)) if chunk.len()<=LIMIT.saturating_sub(bytes.len()) => bytes.extend_from_slice(&chunk),
            Ok(None)=>break,
            _=>return error()
        }
    }
    read_result(&bytes)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn exact_fixed_api_no_write_or_injection(){
        let (url,body)=script_request("synthetic_script_identifier_abc").unwrap();
        assert_eq!(url.as_str(),"https://script.googleapis.com/v1/scripts/synthetic_script_identifier_abc:run");
        assert_eq!(body,json!({"function":"jhNativeLijst","parameters":[],"devMode":false}));
        assert!(script_request("../../private").is_none());
        assert!(script_request("https://example.invalid/x").is_none());
    }
    #[test] fn response_must_be_read_only_and_projection_removes_extra_fields(){
        let raw=json!({"done":true,"response":{"result":{"schema_version":1,"ok":true,"alleen_lezen":true,"gelezen_op":"2027-01-01T10:00:00.000Z",
          "score_max":5,"noodstop":false,"items":[{"id":"fictief","titel":"Voorbeeld","score":4,"notitie":"not for the UI","token":"fake"}]}}});
        let v=read_result(raw.to_string().as_bytes());
        assert_eq!(v["ok"],true);assert_eq!(v["items"][0]["score"],4);
        assert!(v["items"][0].get("notitie").is_none());assert!(v["items"][0].get("token").is_none());
        let mut missing=raw.clone();missing["response"]["result"].as_object_mut().unwrap().remove("noodstop");
        assert_eq!(read_result(missing.to_string().as_bytes())["ok"],false);
        let mut denied=raw;denied["response"]["result"]["alleen_lezen"]=json!(false);
        assert_eq!(read_result(denied.to_string().as_bytes())["items"],json!([]));
        assert_eq!(read_result(b"bad")["ok"],false);
        assert!(valid_timestamp("2028-02-29T23:59:59.999Z"));
        assert!(!valid_timestamp("2027-02-29T00:00:00.000Z"));
        assert!(!valid_timestamp("2027-01-01 10:00:00"));
        assert!(!valid_timestamp("2027-01-01T25:00:00.000Z"));
    }
    #[test] fn navigation_local_only(){
        assert!(local_navigation(&Url::parse("http://tauri.localhost/index.html").unwrap()));
        assert!(local_navigation(&Url::parse("tauri://localhost/index.html").unwrap()));
        assert!(!local_navigation(&Url::parse("https://accounts.google.com/").unwrap()));
        assert!(!local_navigation(&Url::parse("https://tauri.localhost.example.invalid/").unwrap()));
    }
}
