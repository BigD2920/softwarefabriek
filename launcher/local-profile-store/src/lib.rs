//! Private native storage reference for #674. Not mounted, no Tauri commands,
//! provider, secrets, account creation or transport. Only a trusted future
//! native host may construct the namespace or choose its private database path.
use rusqlite::{params, Connection, OpenFlags, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{collections::HashSet, fs, path::Path, time::Duration};

const MAX_BYTES: usize = 64 * 1024;
const SCHEMA_SQL:&str="CREATE TABLE journal (subject TEXT NOT NULL, client TEXT NOT NULL, generation INTEGER NOT NULL, payload BLOB NOT NULL CHECK(length(payload)>0 AND length(payload)<=65536), PRIMARY KEY(subject,client))";
const MAX_COUNTER: u64 = 9_007_199_254_740_990;
const APPS: [&str; 9] = ["hey-lola","the-council","launcher","jobhunter","teampulse","studybuddy","sneakpeak","webshop-projectplanner","tradebot"];
const FIELDS: [&str; 5] = ["thema","taal","tekstgrootte","minderBeweging","appVolgorde"];
#[derive(Clone, PartialEq, Eq)]
pub struct NativeNamespace { subject: String, client: String }
impl NativeNamespace {
    // This constructor does NOT authenticate or register anyone. Future host
    // must supply authenticated subject and verified registered device ID from
    // its private native boundary, never UI, filesystem alias, email or token.
    pub fn from_verified_host(subject: [u8;32], client: [u8;16]) -> Option<Self> {
        if subject.iter().all(|x|*x==0)||client.iter().all(|x|*x==0){return None;}
        let hex=|b:&[u8]|b.iter().map(|x|format!("{x:02x}")).collect::<String>();
        Some(Self { subject:hex(&subject), client:format!("device-{}",hex(&client)) })
    }
}
/// Trusted host assertion, not evidence by itself. A future remote adapter
/// must verify fresh registration; never manufacture one after loss/restore.
pub struct FreshRegistration(NativeNamespace);
impl FreshRegistration {
    pub fn from_verified_host(namespace: NativeNamespace) -> Self { Self(namespace) }
}
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum StoreError { Invalid, Unavailable, UnknownCommit }
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum CasOutcome { Committed, Conflict }

#[derive(Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
struct Profile { thema:String, taal:String, tekstgrootte:u16, minder_beweging:bool, app_volgorde:Vec<String> }
impl Profile {
    fn valid(&self)->bool{matches!(self.thema.as_str(),"systeem"|"licht"|"donker")&&matches!(self.taal.as_str(),"nl"|"en")&&[90,100,112,125].contains(&self.tekstgrootte)&&order(&self.app_volgorde)}
}
fn order(xs:&[String])->bool{xs.len()<=APPS.len()&&xs.iter().all(|x|APPS.contains(&x.as_str()))&&xs.iter().collect::<HashSet<_>>().len()==xs.len()}
#[derive(Serialize,Deserialize,PartialEq,Eq)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
struct Snapshot{soort:String,schema_version:u8,subject_hash:String,revision:u64,profiel:Profile}
impl Snapshot{fn valid(&self,n:&NativeNamespace)->bool{self.soort=="softwarefabriek-native-profiel-v1"&&self.schema_version==1&&self.subject_hash==n.subject&&self.revision<=MAX_COUNTER&&self.profiel.valid()}}
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
struct Op{volgnummer:u64,veld:String,waarde:Value}
fn neutral_op(op:&Op)->bool{
    match op.veld.as_str(){
        "thema"=>op.waarde.as_str().is_some_and(|s|matches!(s,"systeem"|"licht"|"donker")),
        "taal"=>op.waarde.as_str().is_some_and(|s|matches!(s,"nl"|"en")),
        "tekstgrootte"=>op.waarde.as_u64().is_some_and(|n|[90,100,112,125].contains(&n)),
        "minderBeweging"=>op.waarde.is_boolean(),
        "appVolgorde"=>op.waarde.as_array().is_some_and(|a|{let v:Option<Vec<String>>=a.iter().map(|x|x.as_str().map(str::to_owned)).collect();v.is_some_and(|v|order(&v))}),
        _=>false
    }
}
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
struct Pending{verzoek_id:String,remote:Snapshot,tot_volgnummer:u64,profiel:Profile}
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
struct Conflict{remote:Snapshot,velden:Vec<String>}
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields,rename_all="camelCase")]
struct Journal {
    soort:String,schema_version:u8,subject_hash:String,client_id:String,generatie:u64,
    basis:Snapshot,laatst_gezien:Snapshot,afgehandeld:u64,volgend_verzoek:u64,wachtrij:Vec<Op>,
    pending:Option<Pending>,conflict:Option<Conflict>,laatste_afhandeling:Option<String>
}
// Storage-level canonical shape/neutral field cap; NOT the #674 planner or
// verified receipt/account logic. Exact serialized bytes remain authoritative.
fn parse(bytes:&[u8],n:&NativeNamespace)->Result<Journal,StoreError>{
    if bytes.is_empty()||bytes.len()>MAX_BYTES{return Err(StoreError::Invalid);}
    let j:Journal=serde_json::from_slice(bytes).map_err(|_|StoreError::Invalid)?;
    if serde_json::to_vec(&j).map_err(|_|StoreError::Invalid)?!=bytes || j.soort!="softwarefabriek-native-profieljournaal-v1"||j.schema_version!=1||
       j.subject_hash!=n.subject||j.client_id!=n.client||j.generatie>MAX_COUNTER||j.afgehandeld>MAX_COUNTER||
       j.volgend_verzoek==0||j.volgend_verzoek>MAX_COUNTER||j.wachtrij.len()>64||!j.basis.valid(n)||!j.laatst_gezien.valid(n)||
       j.laatst_gezien.revision<j.basis.revision||(j.laatst_gezien.revision==j.basis.revision&&j.laatst_gezien!=j.basis)||
       !matches!(j.laatste_afhandeling.as_deref(),None|Some("waargenomen-gelijk"|"receipt-bevestigd"|"niet-gecommit"|"conflict-keuze")){return Err(StoreError::Invalid);}
    let end=j.afgehandeld.checked_add(j.wachtrij.len() as u64).filter(|x|*x<MAX_COUNTER).ok_or(StoreError::Invalid)?;
    for(i,op)in j.wachtrij.iter().enumerate(){if op.volgnummer!=j.afgehandeld+i as u64+1||!neutral_op(op){return Err(StoreError::Invalid);}}
    if let Some(p)=&j.pending {
        if j.conflict.is_some()||j.volgend_verzoek<2||p.verzoek_id!=format!("{}-r{}",n.client,j.volgend_verzoek-1)||p.tot_volgnummer<=j.afgehandeld||p.tot_volgnummer>end||p.remote!=j.laatst_gezien||!p.profiel.valid(){return Err(StoreError::Invalid);}
    }
    if let Some(c)=&j.conflict {
        if c.remote!=j.laatst_gezien||c.velden.is_empty()||c.velden.len()>FIELDS.len()||!c.velden.iter().all(|f|FIELDS.contains(&f.as_str()))||c.velden.iter().collect::<HashSet<_>>().len()!=c.velden.len(){return Err(StoreError::Invalid);}
    }
    Ok(j)
}
pub struct LocalProfileStore { connection: Connection, namespace:NativeNamespace }
impl LocalProfileStore {
    /// Source-only primitive. Future host must establish app-private local
    /// directory/ACL, path and sidecar provenance, no links/shared volumes.
    /// No default path, no UI IPC, no fallback or destructive migration.
    pub fn create_new(path:&Path,n:NativeNamespace)->Result<Self,StoreError>{
        fs::OpenOptions::new().write(true).create_new(true).open(path).map_err(|_|StoreError::Unavailable)?;
        let mut s=Self::open_file(path,n)?;
        let tx=s.connection.transaction_with_behavior(TransactionBehavior::Immediate).map_err(|_|StoreError::Unavailable)?;
        tx.execute_batch(&format!("{SCHEMA_SQL}; PRAGMA user_version=1;")).map_err(|_|StoreError::Unavailable)?;
        tx.commit().map_err(|_|StoreError::UnknownCommit)?;
        Self::schema(&s.connection)?;Ok(s)
    }
    pub fn open_existing(path:&Path,n:NativeNamespace)->Result<Self,StoreError>{
        let s=Self::open_file(path,n)?;
        Self::schema(&s.connection)?;
        Ok(s)
    }
    fn open_file(path:&Path,n:NativeNamespace)->Result<Self,StoreError>{
        let meta=fs::symlink_metadata(path).map_err(|_|StoreError::Unavailable)?;
        if !meta.is_file()||meta.file_type().is_symlink(){return Err(StoreError::Invalid);}
        let connection=Connection::open_with_flags(path,OpenFlags::SQLITE_OPEN_READ_WRITE|OpenFlags::SQLITE_OPEN_NO_MUTEX).map_err(|_|StoreError::Unavailable)?;
        connection.busy_timeout(Duration::from_millis(150)).map_err(|_|StoreError::Unavailable)?;
        connection.pragma_update(None,"trusted_schema","OFF").map_err(|_|StoreError::Unavailable)?;
        connection.pragma_update(None,"synchronous","FULL").map_err(|_|StoreError::Unavailable)?;
        let mode:String=connection.query_row("PRAGMA journal_mode",[],|r|r.get(0)).map_err(|_|StoreError::Unavailable)?;
        if mode!="delete"{return Err(StoreError::Invalid);}
        Ok(Self{connection,namespace:n})
    }
    // Reject lookalike tables, unexpected schema objects/triggers/views, wrong
    // implicit primary-key index, or a changed schema on another connection.
    fn schema(c:&Connection)->Result<(),StoreError>{
        let version:i64=c.query_row("PRAGMA user_version",[],|r|r.get(0)).map_err(|_|StoreError::Unavailable)?;
        if version!=1{return Err(StoreError::Invalid);}
        let mut stmt=c.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name").map_err(|_|StoreError::Invalid)?;
        let rows=stmt.query_map([],|r|Ok((r.get::<_,String>(0)?,r.get::<_,String>(1)?,r.get::<_,String>(2)?,r.get::<_,Option<String>>(3)?))).map_err(|_|StoreError::Invalid)?;
        let mut actual=Vec::new();for row in rows{if actual.len()>=2{return Err(StoreError::Invalid);}actual.push(row.map_err(|_|StoreError::Invalid)?);}
        let expected:Vec<(String,String,String,Option<String>)>=vec![("index".into(),"sqlite_autoindex_journal_1".into(),"journal".into(),None),("table".into(),"journal".into(),"journal".into(),Some(SCHEMA_SQL.into()))];
        if actual!=expected{return Err(StoreError::Invalid);}Ok(())
    }
    fn row(c:&Connection,n:&NativeNamespace)->Result<Option<Vec<u8>>,StoreError>{
        Self::schema(c)?;
        let row:Option<(u64,Option<Vec<u8>>)>=c.query_row("SELECT generation,CASE WHEN length(payload) BETWEEN 1 AND 65536 THEN payload ELSE NULL END FROM journal WHERE subject=?1 AND client=?2",params![n.subject,n.client],|r|Ok((r.get(0)?,r.get(1)?))).optional().map_err(|_|StoreError::Unavailable)?;
        match row{None=>Ok(None),Some((generation,bytes))=>{let bytes=bytes.ok_or(StoreError::Invalid)?;if parse(&bytes,n)?.generatie!=generation{return Err(StoreError::Invalid);}Ok(Some(bytes))}}
    }
    pub fn read(&self)->Result<Option<Vec<u8>>,StoreError>{Self::row(&self.connection,&self.namespace)}
    // Initialization only with verified fresh registration supplied from native
    // host. Failed/unknown commit is never automatic retry or re-registration.
    pub fn initialize(&mut self,proof:FreshRegistration,bytes:&[u8])->Result<CasOutcome,StoreError>{
        let j=parse(bytes,&self.namespace)?;
        if proof.0!=self.namespace||j.generatie!=0||j.afgehandeld!=0||j.volgend_verzoek!=1||!j.wachtrij.is_empty()||j.pending.is_some()||j.conflict.is_some()||j.basis!=j.laatst_gezien||j.laatste_afhandeling.is_some(){return Err(StoreError::Invalid);}
        let tx=self.connection.transaction_with_behavior(TransactionBehavior::Immediate).map_err(|_|StoreError::Unavailable)?;
        if Self::row(&tx,&self.namespace)?.is_some(){tx.rollback().map_err(|_|StoreError::UnknownCommit)?;return Ok(CasOutcome::Conflict);}
        tx.execute("INSERT INTO journal(subject,client,generation,payload) VALUES(?1,?2,0,?3)",params![self.namespace.subject,self.namespace.client,bytes]).map_err(|_|StoreError::Unavailable)?;
        tx.commit().map_err(|_|StoreError::UnknownCommit)?;Ok(CasOutcome::Committed)
    }
    /// Exact old bytes, not a version-only overwrite. No raw IPC. Host calls
    /// only after trusted #674 transition; storage cannot authenticate receipts.
    pub fn compare_and_swap(&mut self,old:&[u8],next:&[u8])->Result<CasOutcome,StoreError>{
        let before=parse(old,&self.namespace)?;let after=parse(next,&self.namespace)?;
        if before.generatie.checked_add(1)!=Some(after.generatie)||after.afgehandeld<before.afgehandeld||after.volgend_verzoek<before.volgend_verzoek||after.basis.revision<before.basis.revision||after.laatst_gezien.revision<before.laatst_gezien.revision||
            (after.afgehandeld+after.wachtrij.len() as u64)<(before.afgehandeld+before.wachtrij.len() as u64)||
            (after.basis.revision==before.basis.revision&&after.basis!=before.basis)||
            (after.laatst_gezien.revision==before.laatst_gezien.revision&&after.laatst_gezien!=before.laatst_gezien)||
            (after.basis.revision==before.laatst_gezien.revision&&after.basis!=before.laatst_gezien){return Err(StoreError::Invalid);}
        let tx=self.connection.transaction_with_behavior(TransactionBehavior::Immediate).map_err(|_|StoreError::Unavailable)?;
        if Self::row(&tx,&self.namespace)?.as_deref()!=Some(old){tx.rollback().map_err(|_|StoreError::UnknownCommit)?;return Ok(CasOutcome::Conflict);}
        let n=tx.execute("UPDATE journal SET generation=?1,payload=?2 WHERE subject=?3 AND client=?4 AND generation=?5 AND payload=?6",params![after.generatie,next,self.namespace.subject,self.namespace.client,before.generatie,old]).map_err(|_|StoreError::Unavailable)?;
        if n!=1{tx.rollback().map_err(|_|StoreError::UnknownCommit)?;return Ok(CasOutcome::Conflict);}
        tx.commit().map_err(|_|StoreError::UnknownCommit)?;Ok(CasOutcome::Committed)
    }
}

#[cfg(test)]
mod tests{
    use super::*;
    use std::{path::PathBuf,sync::{atomic::{AtomicU64,Ordering},Arc,Barrier},thread};
    static COUNTER:AtomicU64=AtomicU64::new(0);
    struct Temp(PathBuf);
    impl Temp{fn new()->Self{let p=std::env::temp_dir().join(format!("sf-profile-synthetic-{}-{}",std::process::id(),COUNTER.fetch_add(1,Ordering::Relaxed)));fs::create_dir(&p).unwrap();Self(p)} fn db(&self)->PathBuf{self.0.join("profile.db")}}
    impl Drop for Temp{fn drop(&mut self){let _=fs::remove_dir_all(&self.0);}}
    fn ns(a:u8,b:u8)->NativeNamespace{NativeNamespace::from_verified_host([a;32],[b;16]).unwrap()}
    fn profile(theme:&str)->Profile{Profile{thema:theme.into(),taal:"nl".into(),tekstgrootte:100,minder_beweging:false,app_volgorde:vec!["jobhunter".into()]}}
    fn snapshot(n:&NativeNamespace)->Snapshot{Snapshot{soort:"softwarefabriek-native-profiel-v1".into(),schema_version:1,subject_hash:n.subject.clone(),revision:1,profiel:profile("systeem")}}
    fn journal(n:&NativeNamespace)->Journal{Journal{soort:"softwarefabriek-native-profieljournaal-v1".into(),schema_version:1,subject_hash:n.subject.clone(),client_id:n.client.clone(),generatie:0,basis:snapshot(n),laatst_gezien:snapshot(n),afgehandeld:0,volgend_verzoek:1,wachtrij:vec![],pending:None,conflict:None,laatste_afhandeling:None}}
    fn bytes(j:&Journal)->Vec<u8>{serde_json::to_vec(j).unwrap()}
    fn setup()->(Temp,NativeNamespace,LocalProfileStore,Vec<u8>){let t=Temp::new();let n=ns(1,2);let mut s=LocalProfileStore::create_new(&t.db(),n.clone()).unwrap();let b=bytes(&journal(&n));assert_eq!(s.initialize(FreshRegistration::from_verified_host(n.clone()),&b),Ok(CasOutcome::Committed));(t,n,s,b)}
    fn edit(n:&NativeNamespace,theme:&str)->Journal{let mut j=journal(n);j.generatie=1;j.wachtrij.push(Op{volgnummer:1,veld:"thema".into(),waarde:Value::String(theme.into())});j}
    #[test]fn two_independent_connections_one_winner_exact_bytes(){
        let(t,n,s,old)=setup();drop(s);let gate=Arc::new(Barrier::new(2));
        let workers:Vec<_>=["donker","licht"].iter().map(|theme|{let mut store=LocalProfileStore::open_existing(&t.db(),n.clone()).unwrap();let old=old.clone();let next=bytes(&edit(&n,theme));let gate=gate.clone();thread::spawn(move||{gate.wait();store.compare_and_swap(&old,&next)})}).collect();
        let outcomes:Vec<_>=workers.into_iter().map(|w|w.join().unwrap()).collect();
        assert_eq!(outcomes.iter().filter(|x|**x==Ok(CasOutcome::Committed)).count(),1);
        assert_eq!(outcomes.iter().filter(|x|**x==Ok(CasOutcome::Conflict)).count(),1);
        let reopened=LocalProfileStore::open_existing(&t.db(),n.clone()).unwrap();let stored=reopened.read().unwrap().unwrap();assert_ne!(stored,old);assert_eq!(parse(&stored,&n).unwrap().generatie,1);
    }
    #[test]fn pending_and_client_counter_survive_close_and_reopen(){
        let(t,n,mut s,old)=setup();let mut j=edit(&n,"donker");j.volgend_verzoek=2;j.pending=Some(Pending{verzoek_id:format!("{}-r1",n.client),remote:snapshot(&n),tot_volgnummer:1,profiel:profile("donker")});let next=bytes(&j);assert_eq!(s.compare_and_swap(&old,&next),Ok(CasOutcome::Committed));drop(s);
        let mut s=LocalProfileStore::open_existing(&t.db(),n.clone()).unwrap();assert_eq!(s.read().unwrap(),Some(next.clone()));assert_eq!(parse(&next,&n).unwrap().volgend_verzoek,2);assert_eq!(s.compare_and_swap(&old,&bytes(&edit(&n,"licht"))),Ok(CasOutcome::Conflict));assert_eq!(s.initialize(FreshRegistration::from_verified_host(n.clone()),&old),Ok(CasOutcome::Conflict));
    }
    #[test]fn foreign_account_client_and_unknown_fields_refused(){
        let(t,n,mut s,old)=setup();let other=ns(3,2);let mut different=LocalProfileStore::open_existing(&t.db(),other.clone()).unwrap();assert_eq!(different.read(),Ok(None));assert_eq!(different.initialize(FreshRegistration::from_verified_host(n.clone()),&old),Err(StoreError::Invalid));assert_eq!(different.initialize(FreshRegistration::from_verified_host(other.clone()),&bytes(&journal(&other))),Ok(CasOutcome::Committed));
        let other_client=LocalProfileStore::open_existing(&t.db(),ns(1,4)).unwrap();assert_eq!(other_client.read(),Ok(None));
        let mut invalid=edit(&n,"donker");invalid.wachtrij[0].waarde=Value::String("private-address".into());assert_eq!(s.compare_and_swap(&old,&bytes(&invalid)),Err(StoreError::Invalid));
        let text=String::from_utf8(bytes(&edit(&n,"donker"))).unwrap();let extra=text.replacen('{',"{\"token\":\"fake\",",1);assert_eq!(s.compare_and_swap(&old,extra.as_bytes()),Err(StoreError::Invalid));assert_eq!(s.read(),Ok(Some(old)));
    }
    #[test]fn stale_generation_noncanonical_oversize_and_busy_preserve(){
        let(t,n,mut s,old)=setup();let mut j=edit(&n,"donker");j.generatie=2;assert_eq!(s.compare_and_swap(&old,&bytes(&j)),Err(StoreError::Invalid));let mut spaced=bytes(&edit(&n,"donker"));spaced.push(b' ');assert_eq!(s.compare_and_swap(&old,&spaced),Err(StoreError::Invalid));assert_eq!(s.compare_and_swap(&old,&vec![0;MAX_BYTES+1]),Err(StoreError::Invalid));
        let mut other=LocalProfileStore::open_existing(&t.db(),n.clone()).unwrap();let lock=other.connection.transaction_with_behavior(TransactionBehavior::Immediate).unwrap();assert_eq!(s.compare_and_swap(&old,&bytes(&edit(&n,"licht"))),Err(StoreError::Unavailable));lock.rollback().unwrap();assert_eq!(s.read(),Ok(Some(old)));
    }
    #[test]fn malicious_trigger_and_extra_schema_refused_before_any_mutation(){
        let(t,n,mut s,old)=setup();let raw=Connection::open(&t.db()).unwrap();
        raw.execute_batch("CREATE TRIGGER evil AFTER UPDATE ON journal BEGIN UPDATE journal SET payload=OLD.payload,generation=OLD.generation WHERE subject=NEW.subject AND client=NEW.client; END;").unwrap();
        assert!(matches!(LocalProfileStore::open_existing(&t.db(),n.clone()),Err(StoreError::Invalid)));
        assert_eq!(s.compare_and_swap(&old,&bytes(&edit(&n,"donker"))),Err(StoreError::Invalid));
        let unchanged:Vec<u8>=raw.query_row("SELECT payload FROM journal",[],|r|r.get(0)).unwrap();assert_eq!(unchanged,old);
        raw.execute_batch("DROP TRIGGER evil; CREATE VIEW extra AS SELECT payload FROM journal;").unwrap();
        assert!(matches!(LocalProfileStore::open_existing(&t.db(),n),Err(StoreError::Invalid)));
    }
    #[test]fn same_revision_change_and_lost_queue_refused(){
        let(_t,n,mut s,old)=setup();let mut wrong=edit(&n,"donker");wrong.basis.profiel=profile("licht");wrong.laatst_gezien.profiel=profile("licht");assert_eq!(s.compare_and_swap(&old,&bytes(&wrong)),Err(StoreError::Invalid));
        let next=bytes(&edit(&n,"donker"));assert_eq!(s.compare_and_swap(&old,&next),Ok(CasOutcome::Committed));
        let mut lost=journal(&n);lost.generatie=2;assert_eq!(s.compare_and_swap(&next,&bytes(&lost)),Err(StoreError::Invalid));assert_eq!(s.read(),Ok(Some(next)));
    }
    #[test]fn missing_corrupt_and_existing_are_not_recreated(){
        let(t,n,s,old)=setup();assert!(LocalProfileStore::create_new(&t.db(),n.clone()).is_err());assert_eq!(s.read(),Ok(Some(old)));drop(s);
        let missing=t.0.join("missing.db");assert!(LocalProfileStore::open_existing(&missing,n.clone()).is_err());assert!(!missing.exists());let bad=t.0.join("bad.db");fs::write(&bad,b"synthetic-not-sqlite").unwrap();assert!(LocalProfileStore::open_existing(&bad,n).is_err());assert_eq!(fs::read(&bad).unwrap(),b"synthetic-not-sqlite");
    }
}
