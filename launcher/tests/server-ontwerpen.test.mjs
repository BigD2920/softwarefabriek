import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { request } from "node:http";
import { createHash } from "node:crypto";
import { mkdtemp,mkdir,writeFile,readFile,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { leesCorpus } from "../ontwerpen/mount-contract.mjs";
const start=fileURLToPath(new URL("../start.mjs",import.meta.url));
async function startServer(t,script=start){
 const proc=spawn(process.execPath,[script],{env:{...process.env,PORT:"0"}});
 t.after(async()=>{if(proc.exitCode===null&&proc.signalCode===null){proc.kill();await once(proc,"exit");}});
 const [chunk]=await once(proc.stdout,"data");const match=String(chunk).match(/http:\/\/localhost:(\d+)\/launcher\//);
 assert.ok(match);return {port:Number(match[1]),base:"http://127.0.0.1:"+match[1]};
}
function raw(port,path,headers={},method="GET"){
 return new Promise((ok,fail)=>{const req=request({host:"127.0.0.1",port,path,method,headers},res=>{
   const chunks=[];res.on("data",b=>chunks.push(b));res.on("end",()=>ok({status:res.statusCode,headers:res.headers,bytes:Buffer.concat(chunks)}));
 });req.on("error",fail);req.end();});
}
test("same launcher strict gallery route, exact 53 PNGs, security headers, no broad docs or aliases",{timeout:30000},async t=>{
 const {base,port}=await startServer(t);
 const canonical=await fetch(base+"/launcher/");assert.equal(canonical.status,200);
 const page=await fetch(base+"/launcher/ontwerpen/");assert.equal(page.status,200);
 assert.equal(page.headers.get("x-content-type-options"),"nosniff");
 assert.equal(page.headers.get("cross-origin-resource-policy"),"same-origin");
 assert.match(page.headers.get("content-security-policy"),/frame-ancestors 'none'/);
 assert.match(page.headers.get("content-security-policy"),/img-src 'self' blob:/);
 assert.match(await page.text(),/Stijlbibliotheek/);
 const redirect=await fetch(base+"/launcher/ontwerpen",{redirect:"manual"});assert.equal(redirect.status,302);assert.equal(redirect.headers.get("location"),"/launcher/ontwerpen/");
 for(const path of ["mount.mjs","mount-page.mjs","mount-contract.mjs","mount.css","galerij.mjs","galerij.css","kern.mjs"]){
   const r=await fetch(base+"/launcher/ontwerpen/"+path);assert.equal(r.status,200,path);
   assert.match(r.headers.get("content-type"),path.endsWith(".css")?/^text\/css/:/^text\/javascript/);
 }
 const res=await fetch(base+"/launcher/ontwerpen/corpus.json");assert.equal(res.status,200);
 assert.equal(res.headers.get("content-type"),"application/json; charset=utf-8");
 const corpus=leesCorpus(await res.text());assert.ok(corpus);assert.ok(corpus.every(g=>g.state==="ready"));
 let count=0;
 for(const g of corpus)for(const r of g.items){
   const path="/launcher/ontwerpen/assets/"+g.appId+"/"+g.scope+"/"+r.assetPath, asset=await fetch(base+path);
   assert.equal(asset.status,200,path);assert.equal(asset.headers.get("content-type"),"image/png");
   assert.equal(createHash("sha256").update(Buffer.from(await asset.arrayBuffer())).digest("hex"),r.assetSha256);
   if(count===0){const head=await fetch(base+path,{method:"HEAD"});assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);assert.equal(head.headers.get("content-length"),asset.headers.get("content-length"));}
   count++;
 }
 assert.equal(count,53);
 for(const path of [
   "/launcher/ontwerpen/corpus.json?raw=1","/launcher/ontwerpen//corpus.json","/launcher/ontwerpen/./corpus.json",
   "/launcher/ontwerpen/%63orpus.json","/launcher/ontwerpen/../index.html","/launcher/ontwerpen/%2e%2e/index.html",
   "/launcher/ontwerpen/assetregister.mjs","/launcher/ontwerpen/kandidaat-pins.mjs","/launcher/ontwerpen/levenscyclus.mjs",
   "/launcher/ontwerpen/assets/jobhunter/selected-reference/index.json",
   "/launcher/ontwerpen/assets/jobhunter/not-selected/candidate-index-r04.json",
   "/launcher/ontwerpen/assets/softwarefabriek/not-selected/candidate-index-r02.json",
   "/launcher/ontwerpen/assets/jobhunter/not-selected/r01-04-folio/v1/reference.png",
   "/docs/design/templates/jobhunter/index.json","/.git/config"
 ])assert.equal((await raw(port,path)).status,404,path);
 assert.equal((await raw(port,"/launcher/ontwerpen/corpus.json",{Host:"evil.example:"+port})).status,403);
 assert.equal((await raw(port,"/launcher/ontwerpen/corpus.json",{Origin:"https://evil.example"})).status,403);
 for(const [a,b] of [["127.0.0.1","localhost"],["localhost","127.0.0.1"]]){
   assert.equal((await raw(port,"/launcher/ontwerpen/corpus.json",{Host:a+":"+port,Origin:"http://"+b+":"+port})).status,403);
   assert.equal((await raw(port,"/launcher/ontwerpen/corpus.json",{Host:a+":"+port,Origin:"http://"+a+":"+port})).status,200);
 }
 assert.equal((await raw(port,"/launcher/ontwerpen/corpus.json",{"Sec-Fetch-Site":"cross-site"})).status,403);
 assert.equal((await raw(port,"/launcher/ontwerpen/corpus.json",{},"POST")).status,405);
 assert.equal((await fetch(base+"/launcher/")).status,200);
});
test("missing gallery adapter is isolated: original launcher stays available",{timeout:10000},async t=>{
 const root=await mkdtemp(join(tmpdir(),"stijl-server-"));t.after(()=>rm(root,{recursive:true,force:true}));
 await mkdir(join(root,"launcher"));await writeFile(join(root,"launcher","start.mjs"),await readFile(start));await writeFile(join(root,"launcher","index.html"),"test");
 const {base}=await startServer(t,join(root,"launcher","start.mjs"));
 assert.equal((await fetch(base+"/launcher/ontwerpen/")).status,503);
 assert.equal((await fetch(base+"/launcher/")).status,200);
 assert.equal((await fetch(base+"/launcher/kern.mjs")).status,404);
});
