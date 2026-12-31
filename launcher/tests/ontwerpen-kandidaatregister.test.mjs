import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, copyFile, readFile, symlink, link, rm, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { maakKandidaatAssetregister, maakJobHunterAssetregister, AssetregisterFout } from "../ontwerpen/assetregister.mjs";
import { KANDIDAAT_PINS } from "../ontwerpen/kandidaat-pins.mjs";
import { leesIndex, leesKandidaat, controleerReferentieBytes, LIMIET } from "../ontwerpen/kern.mjs";
const HASH = bytes => createHash("sha256").update(bytes).digest("hex");
const repo = await realpath(resolve(fileURLToPath(new URL("../../",import.meta.url))));
const corpus = app => join(repo,"docs","design","templates",app);
const failed = code => e => e instanceof AssetregisterFout && e.code === code && e.message === "Ontwerpbestanden niet beschikbaar.";
const make = (app, projectRoot=repo, catalogusPad) => maakKandidaatAssetregister({projectRoot,appId:app,...(catalogusPad?{catalogusPad}:{})});
async function temporary(t, fn) {
  const parent=await mkdtemp(join(tmpdir(),"kandidaatregister-"));
  const root=await realpath(parent);
  t.after(()=>rm(parent,{recursive:true,force:true}));
  await fn(root);
}
async function copy(root, app, path) {
  const doel=join(root,"catalogus",...path.split("/"));
  await mkdir(dirname(doel),{recursive:true});
  await copyFile(join(corpus(app),...path.split("/")),doel);
  return doel;
}

test("actual canonical candidate corpora: 40 unique PNGs, 40 manifests, 4 indexes, exact bytes and no arbitrary paths",async()=>{
  const allHashes=new Set();
  for(const [app,count] of [["jobhunter",20],["softwarefabriek",20]]){
    const pin=KANDIDAAT_PINS[app], reg=await make(app);
    assert.equal(reg.appId,app);assert.equal(reg.selectionStatus,"not-selected");
    assert.equal(reg.candidateCount,count);assert.equal(reg.paths.length,2+count*2);
    assert.ok(Object.isFrozen(reg)&&Object.isFrozen(reg.paths)&&Object.isFrozen(reg.indexPaths)&&Object.isFrozen(pin.batches));
    assert.deepEqual(reg.indexPaths,pin.batches.map(b=>b.indexName));
    assert.ok(pin.batches.every(b=>Object.isFrozen(b)&&Object.isFrozen(b.rows)&&b.rows.every(Object.isFrozen)));
    const expected=pin.batches.flatMap(b=>[b.indexName,...b.rows.flatMap(([id])=>[id+"/v1/manifest.json",id+"/v1/reference.png"])]);
    assert.deepEqual(reg.paths,expected);
    for(const path of expected){
      const asset=reg.zoek(path);
      assert.ok(asset&&Object.isFrozen(asset));
      assert.equal(HASH(asset.bytes),asset.sha256);
      assert.deepEqual(asset.bytes,await readFile(join(corpus(app),...path.split("/"))));
      assert.equal(asset.mediaType,path.endsWith(".png")?"image/png":"application/json; charset=utf-8");
      const clone=reg.zoek(path);asset.bytes[0]^=255;
      assert.deepEqual(clone.bytes,reg.zoek(path).bytes);
    }
    let n=0;
    for(const batch of pin.batches){
      const idx=leesIndex(reg.zoek(batch.indexName).bytes.toString("utf8"),app);
      assert.equal(idx.entries.length,batch.rows.length);
      for(const row of idx.entries){
        assert.equal(row.selectionStatus,"not-selected");
        const ref=leesKandidaat(reg.zoek(row.manifest).bytes.toString("utf8"),app,row);
        assert.ok(ref);assert.ok(await controleerReferentieBytes(reg.zoek(ref.assetPath).bytes,ref));
        assert.ok(!allHashes.has(ref.assetSha256));allHashes.add(ref.assetSha256);n++;
      }
    }
    assert.equal(n,count);
    const first=pin.batches[0].indexName;
    for(const alias of ["index.json","README.md","../index.json","/"+first,"./"+first,
      first+"?raw=1",first+"#x","%63andidate-index-r03.json","r01-04-folio/v1/reference.png",
      "docs/design/templates/"+app+"/"+first, "\\", null,{}]) assert.equal(reg.zoek(alias),null);
  }
  assert.equal(allHashes.size,40);
});
test("selected JobHunter pilot remains separate with its original 27 exact entries",async()=>{
 const selected=await maakJobHunterAssetregister({projectRoot:repo}), candidates=await make("jobhunter");
 assert.equal(selected.paths.length,27);assert.equal(candidates.paths.length,42);
 assert.equal(selected.zoek(KANDIDAAT_PINS.jobhunter.batches[0].indexName),null);
 assert.equal(candidates.zoek("index.json"),null);
 assert.ok(selected.zoek("r01-04-folio/v1/reference.png"));
 assert.equal(candidates.zoek("r01-04-folio/v1/reference.png"),null);
});
test("invalid or untrusted server config rejected before any filesystem discovery",async()=>{
 for(const bad of [{},{projectRoot:repo,appId:"../../x"},{projectRoot:repo,appId:"constructor"},{projectRoot:repo,appId:"__proto__"},
   {projectRoot:"relative",appId:"jobhunter"},{projectRoot:repo,appId:"jobhunter",catalogusPad:"../catalogus"},
   {projectRoot:repo,appId:"jobhunter",catalogusPad:"https://x"},{projectRoot:repo,appId:"jobhunter",catalogusPad:"docs/%63atalogus"},
   {projectRoot:repo,appId:"jobhunter",requestPath:"/x"}]) await assert.rejects(maakKandidaatAssetregister(bad),failed("CONFIG"));
});
test("missing, modified or oversized candidate index fail closed",async t=>temporary(t,async root=>{
 const name=KANDIDAAT_PINS.jobhunter.batches[0].indexName;
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("BESTAND"));
 await mkdir(join(root,"catalogus"));
 await writeFile(join(root,"catalogus",name),'{"schemaVersion":1,"appId":"jobhunter","entries":[]}');
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("INTEGRITEIT"));
 await writeFile(join(root,"catalogus",name),Buffer.alloc(LIMIET.json+1,32));
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("GROOTTE"));
}));
test("exact index does not admit missing, altered or selected manifest and tampered PNG",async t=>temporary(t,async root=>{
 const [id]=KANDIDAAT_PINS.jobhunter.batches[0].rows[0], index=KANDIDAAT_PINS.jobhunter.batches[0].indexName, manifest=id+"/v1/manifest.json", png=id+"/v1/reference.png";
 await copy(root,"jobhunter",index);
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("BESTAND"));
 const mp=await copy(root,"jobhunter",manifest);
 const m=JSON.parse(await readFile(mp,"utf8"));m.selectionStatus="selected-reference";await writeFile(mp,JSON.stringify(m));
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("INTEGRITEIT"));
 await copy(root,"jobhunter",manifest);
 const pp=await copy(root,"jobhunter",png);const bytes=await readFile(pp);bytes[bytes.length-1]^=1;await writeFile(pp,bytes);
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("INTEGRITEIT"));
}));
test("candidate index hardlinks and symlink aliases rejected",async t=>temporary(t,async root=>{
 const name=KANDIDAAT_PINS.jobhunter.batches[0].indexName;
 await mkdir(join(root,"catalogus"));
 const outside=join(root,"copy.json");await copyFile(join(corpus("jobhunter"),name),outside);
 const target=join(root,"catalogus",name);
 await link(outside,target);await assert.rejects(make("jobhunter",root,"catalogus"),failed("PAD"));
 await rm(target);
 try{await symlink(outside,target,"file");}catch(e){if(["EPERM","EACCES","ENOSYS"].includes(e.code)){t.diagnostic("Symlink creation unavailable on this platform; hardlink checked.");return;}throw e;}
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("PAD"));
}));

test("a complete first round cannot conceal missing, tampered or aliased second-round index or PNG",async t=>temporary(t,async root=>{
 const [old,next]=KANDIDAAT_PINS.jobhunter.batches;
 for(const path of [old.indexName,...old.rows.flatMap(([id])=>[id+"/v1/manifest.json",id+"/v1/reference.png"])])await copy(root,"jobhunter",path);
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("BESTAND"));
 const np=await copy(root,"jobhunter",next.indexName),bytes=await readFile(np);bytes[0]^=1;await writeFile(np,bytes);
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("INTEGRITEIT"));
 await rm(np);const outside=join(root,"second-index.json");await copyFile(join(corpus("jobhunter"),next.indexName),outside);await link(outside,np);
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("PAD"));
 await rm(np);await copy(root,"jobhunter",next.indexName);
 const [id]=next.rows[0],manifest=id+"/v1/manifest.json",png=id+"/v1/reference.png";
 await copy(root,"jobhunter",manifest);
 const pp=await copy(root,"jobhunter",png),image=await readFile(pp);image[image.length-1]^=1;await writeFile(pp,image);
 await assert.rejects(make("jobhunter",root,"catalogus"),failed("INTEGRITEIT"));
}));
