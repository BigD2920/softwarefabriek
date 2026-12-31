//! One fixed app, no shell/argument/path from UI. Native observation is not
//! installation proof until a reviewed durable release pin exists.
use serde::Serialize;
use std::time::{Duration,Instant};
const APP_ID:&str="jobhunter";
const TTL:Duration=Duration::from_secs(30);

#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum NativeStatus { Unverified, Verified, Unavailable }
#[derive(Clone,Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct AppObservation { app_id:&'static str, status:&'static str, observation_id:Option<String> }

#[derive(Default)]
pub struct TicketBook { next:u64, active:Option<(u64,Instant)> }
impl TicketBook {
    fn observe(&mut self, status:NativeStatus, now:Instant)->AppObservation{
        self.active=None;
        let mut label=match status {NativeStatus::Unverified=>"unverified",NativeStatus::Verified=>"verified",NativeStatus::Unavailable=>"unavailable"};
        let observation_id=if status==NativeStatus::Verified{
            match self.next.checked_add(1){Some(next)=>{self.next=next;self.active=Some((next,now));Some(next.to_string())},None=>{label="unavailable";None}}
        }else{None};
        AppObservation{app_id:APP_ID,status:label,observation_id}
    }
    fn consume(&mut self, app:&str, ticket:&str, now:Instant)->Option<Instant>{
        if app!=APP_ID || ticket.len()>20 || ticket.is_empty() || !ticket.bytes().all(|b|b.is_ascii_digit()){return None;}
        let (id,at)=self.active.take()?;
        let deadline=at.checked_add(TTL)?;
        (ticket==id.to_string() && now>=at && now<=deadline).then_some(deadline)
    }
}
pub type Book=std::sync::Mutex<TicketBook>;

#[cfg(target_os="windows")]
mod windows {
    use super::NativeStatus;
    use sha2::{Digest,Sha256};
    use std::{ffi::{c_void,OsString},fs::{File,OpenOptions},io::{self,Read},os::windows::{ffi::OsStringExt,fs::{OpenOptionsExt,MetadataExt}},path::{Path,PathBuf,Component,Prefix},process::{Command,Stdio}};
    const MAX_EXE:u64=512*1024*1024;
    struct ReleasePin { bytes:u64, sha256:&'static str }
    // Only a reviewed durable release's exact installed executable may be pinned.
    // Current unsigned/development installers do not qualify. No local override.
    const JOBHUNTER_PIN:Option<ReleasePin>=None;
    #[repr(C)] struct Guid { a:u32,b:u16,c:u16,d:[u8;8] }
    const PROGRAM_FILES:Guid=Guid{a:0x905e63b6,b:0xc1bf,c:0x494e,d:[0xb2,0x9c,0x65,0xb7,0x32,0xd3,0xd2,0x1a]};
    #[link(name="shell32")] extern "system" { fn SHGetKnownFolderPath(id:*const Guid,flags:u32,token:*mut c_void,path:*mut *mut u16)->i32; }
    #[link(name="ole32")] extern "system" { fn CoTaskMemFree(ptr:*mut c_void); }
    fn program_files()->Option<PathBuf>{
        let mut p: *mut u16=std::ptr::null_mut();
        let code=unsafe{SHGetKnownFolderPath(&PROGRAM_FILES,0,std::ptr::null_mut(),&mut p)};
        if p.is_null(){return None;}
        let result=if code<0{None}else{
            let mut n=0usize;
            while n<32768 && unsafe{*p.add(n)}!=0{n+=1;}
            if n==0||n==32768{None}else{Some(PathBuf::from(OsString::from_wide(unsafe{std::slice::from_raw_parts(p,n)})))}
        };
        unsafe{CoTaskMemFree(p.cast())};result
    }
    // Require canonical protected install location, not a configurable or redirected
    // user folder. No registry command, network UNC, drive-relative or junction.
    fn standard_root(path:&Path)->bool{
        let mut c=path.components();
        matches!(c.next(),Some(Component::Prefix(p)) if matches!(p.kind(),Prefix::Disk(_))) &&
        matches!(c.next(),Some(Component::RootDir)) &&
        matches!(c.next(),Some(Component::Normal(n)) if n.to_string_lossy().eq_ignore_ascii_case("Program Files")) &&
        c.next().is_none()
    }
    fn lock(path:&Path,dir:bool)->io::Result<File>{
        // FILE_SHARE_READ only: deny competing write/delete handles; inspect the
        // actual object opened with OPEN_REPARSE_POINT, not a followed junction.
        const READ_SHARE:u32=1;
        const OPEN_REPARSE:u32=0x00200000;
        const BACKUP_SEMANTICS:u32=0x02000000;
        const REPARSE:u32=0x400;
        let f=OpenOptions::new().read(true).share_mode(READ_SHARE).custom_flags(OPEN_REPARSE|if dir{BACKUP_SEMANTICS}else{0}).open(path)?;
        let m=f.metadata()?;
        if m.file_attributes()&REPARSE!=0 || (if dir{!m.is_dir()}else{!m.is_file()}){return Err(io::Error::other("unsafe identity"));}
        Ok(f)
    }
    fn hash_matches(mut reader:impl Read,pin:&ReleasePin)->bool{
        if pin.bytes==0||pin.bytes>MAX_EXE||pin.sha256.len()!=64||pin.sha256.bytes().any(|b|!b.is_ascii_digit()&&!(b'a'..=b'f').contains(&b))||pin.sha256.bytes().all(|b|b==b'0'){return false;}
        let mut hasher=Sha256::new();
        let mut total=0u64;let mut buf=[0u8;65536];
        loop{let Ok(n)=reader.read(&mut buf)else{return false;};if n==0{break;}
            total+=n as u64;if total>pin.bytes{return false;}hasher.update(&buf[..n]);}
        total==pin.bytes && hasher.finalize().iter().map(|b|format!("{:02x}",b)).collect::<String>()==pin.sha256
    }
    // This is a separate activation gate, NOT an editable boolean or an exe hash.
    // Future implementation must hold actual package tree/ACL, local volume and
    // DLL/resource integrity proof until OS process creation, and enforce a clean
    // launch environment. A pinned executable alone CANNOT satisfy this gate.
    struct PackageTrust { _proof: () }
    fn verified_package_trust(_root:&Path,_pin:&ReleasePin)->Option<PackageTrust>{None}
    struct VerifiedExecutable{ path:PathBuf, install:PathBuf, _package:PackageTrust, _root:File, _dir:File, _file:File }
    fn verified_at(root:PathBuf,pin:&ReleasePin)->Option<VerifiedExecutable>{
        if !standard_root(&root){return None;}
        let package=verified_package_trust(&root,pin)?;
        let root_guard=lock(&root,true).ok()?;
        let install=root.join("JobHunter");let dir_guard=lock(&install,true).ok()?;
        let path=install.join("jobhunter.exe");let mut exe_guard=lock(&path,false).ok()?;
        if exe_guard.metadata().ok()?.len()!=pin.bytes || !hash_matches(&mut exe_guard,pin){return None;}
        Some(VerifiedExecutable{path,install,_package:package,_root:root_guard,_dir:dir_guard,_file:exe_guard})
    }
    pub fn observe()->NativeStatus{
        let Some(pin)=JOBHUNTER_PIN.as_ref()else{return NativeStatus::Unverified;};
        match program_files().and_then(|root|verified_at(root,pin)){Some(_)=>NativeStatus::Verified,None=>NativeStatus::Unverified}
    }
    pub fn launch(deadline:std::time::Instant)->bool{
        if std::time::Instant::now()>deadline{return false;}
        let Some(pin)=JOBHUNTER_PIN.as_ref()else{return false;};
        let Some(exe)=program_files().and_then(|root|verified_at(root,pin))else{return false;};
        // Handles remain open through process creation. No shell, URI, user-supplied
        // arguments or elevation; launch request is not a running-app/health proof.
        if std::time::Instant::now()>deadline{return false;}
        Command::new(&exe.path).current_dir(&exe.install).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).spawn().is_ok()
    }
    #[cfg(test)]mod tests{
        use super::*;
        #[test]fn no_pin_no_scan_or_launch(){assert_eq!(observe(),NativeStatus::Unverified);assert!(!launch(std::time::Instant::now()+std::time::Duration::from_secs(1)));}
        #[test]fn exact_root_and_hash(){
            assert!(standard_root(Path::new(r"C:\Program Files")));
            for path in [r"C:Program Files",r"C:\Users\Me\Program Files",r"\\server\share\Program Files",r"C:\Program Files\other"]{assert!(!standard_root(Path::new(path)));}
            let pin=ReleasePin{bytes:3,sha256:"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"};
            assert!(verified_package_trust(Path::new(r"C:\Program Files"),&pin).is_none());assert!(verified_at(PathBuf::from(r"C:\Program Files"),&pin).is_none());
            assert!(hash_matches(&b"abc"[..],&pin));for bad in [&b"ab"[..],&b"abcd"[..],&b"abd"[..]]{assert!(!hash_matches(bad,&pin));}
        }
    }
}

async fn platform_observe(window:&tauri::Webview)->NativeStatus{
    #[cfg(target_os="windows")] {let _=window;return tauri::async_runtime::spawn_blocking(windows::observe).await.unwrap_or(NativeStatus::Unavailable);}
    #[cfg(target_os="android")] {use jobhunter_known_apps_android::ObservationStatus as S;return match jobhunter_known_apps_android::observe(window).await{S::InstalledVerified=>NativeStatus::Verified,S::NotInstalled|S::InstalledUnverified=>NativeStatus::Unverified,_=>NativeStatus::Unavailable};}
    #[cfg(not(any(target_os="windows",target_os="android")))] {let _=window;NativeStatus::Unavailable}
}
async fn platform_launch(window:&tauri::Webview,deadline:Instant)->bool{
    if Instant::now()>deadline{return false;}
    #[cfg(target_os="windows")] {let _=window;return tauri::async_runtime::spawn_blocking(move||windows::launch(deadline)).await.unwrap_or(false);}
    #[cfg(target_os="android")] {return jobhunter_known_apps_android::launch(window).await==jobhunter_known_apps_android::LaunchStatus::LaunchRequested;}
    #[cfg(not(any(target_os="windows",target_os="android")))] {let _=window;false}
}
#[tauri::command]
pub async fn discover_known_apps(window:tauri::Webview,book:tauri::State<'_,Book>)->Result<Vec<AppObservation>,String>{
    let status=platform_observe(&window).await;
    let mut tickets=book.lock().map_err(|_|"Appwaarneming niet beschikbaar.")?;
    Ok(vec![tickets.observe(status,Instant::now())])
}
#[tauri::command]
pub async fn open_known_app(window:tauri::Webview,book:tauri::State<'_,Book>,app_id:String,observation_id:String)->Result<(),String>{
    let deadline=book.lock().map_err(|_|"Appwaarneming niet beschikbaar.")?.consume(&app_id,&observation_id,Instant::now()).ok_or("App niet (meer) geverifieerd; vernieuw de waarneming.")?;
    if platform_launch(&window,deadline).await{Ok(())}else{Err("Geïnstalleerde app kon niet veilig worden geopend.".into())}
}
#[cfg(test)]mod tests{
    use super::*;
    #[test]fn only_fresh_exact_single_use_ticket(){
        let mut b=TicketBook::default();let n=Instant::now();
        for status in [NativeStatus::Unverified,NativeStatus::Unavailable]{assert!(b.observe(status,n).observation_id.is_none());assert!(b.consume(APP_ID,"1",n).is_none());}
        let first=b.observe(NativeStatus::Verified,n).observation_id.unwrap();
        assert!(b.consume("other",&first,n).is_none());assert!(b.consume(APP_ID,&first,n).is_some());assert!(b.consume(APP_ID,&first,n).is_none());
        let next=b.observe(NativeStatus::Verified,n).observation_id.unwrap();
        assert_ne!(first,next);assert!(b.consume(APP_ID,&next,n+TTL+Duration::from_millis(1)).is_none());
        let old=b.observe(NativeStatus::Verified,n).observation_id.unwrap();
        let fresh=b.observe(NativeStatus::Verified,n).observation_id.unwrap();
        assert!(b.consume(APP_ID,&old,n).is_none());assert!(b.consume(APP_ID,&fresh,n).is_none()); // wrong ticket invalidates current
        let now=b.observe(NativeStatus::Verified,n).observation_id.unwrap();assert_eq!(b.consume(APP_ID,&now,n+TTL),Some(n+TTL));
    }
}
