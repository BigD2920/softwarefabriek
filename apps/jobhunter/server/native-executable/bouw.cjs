'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const MAPPER_BLOB = '63fe31e79ae352c568d1aaa13e7115f0fc904c09';
const TEMPLATE_SHA256 = '75dade858f71ae494453cbbbeb60149d959c1a0f4b579703febc6d77a7214f59';
const MANIFEST_SHA256 = 'b65419cb1584631865e79500fc8cbdac8bcad32e8b5fecd5e76045d0b3a7e7de';
const MARKER = '/*__JH_READ_MAPPER__*/';
const startA = '  const KEUZES = ';
const endA = '  // ---------- sleutel, snelheidslimiet en idempotentie ----------';
const startB = '  // ---------- lezen ----------';
const endB = '  // ---------- schrijven ----------';
const canonical = text => String(text).replace(/\r\n/g,'\n');
function gitBlob(text) {
  const b=Buffer.from(text,'utf8');
  return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
}
function uniqueIndex(text, token) {
  const i=text.indexOf(token);
  if(i<0||i!==text.lastIndexOf(token)) throw new Error('Onverwachte mapperindeling; nieuwe review nodig.');
  return i;
}
function sha256(text) { return crypto.createHash('sha256').update(text,'utf8').digest('hex'); }
function controleerManifest(source) {
  const text=canonical(source);
  if(sha256(text)!==MANIFEST_SHA256) throw new Error('Manifest gewijzigd; review en pin vereist.');
  const m=JSON.parse(text);
  if(m.executionApi?.access!=='MYSELF'||m.webapp!==undefined||m.runtimeVersion!=='V8'||m.exceptionLogging!=='NONE'||
      JSON.stringify(m.oauthScopes)!==JSON.stringify(['https://www.googleapis.com/auth/spreadsheets.readonly','https://www.googleapis.com/auth/userinfo.email'])||
      JSON.stringify(m.dependencies)!==JSON.stringify({enabledAdvancedServices:[{userSymbol:'Sheets',version:'v4',serviceId:'sheets'}]}))throw new Error('Onveilige manifestconfiguratie.');
  return text;
}
function bundel(mapperSource, templateSource, manifestSource) {
  const mapper=canonical(mapperSource),template=canonical(templateSource);
  // Pin template BEFORE evaluation: enumerable keys in a VM cannot detect
  // top-level lexical bindings or non-enumerable properties. Review/pin any
  // deliberate source/manifest edit, never infer safety from VM enumeration.
  if(sha256(template)!==TEMPLATE_SHA256)throw new Error('Template gewijzigd; review en pin vereist.');
  controleerManifest(manifestSource);
  // Pin exact canonical repository blob (only CRLF→LF allowed). No automatic
  // extraction from unreviewed changes to a shared mapper.
  if(gitBlob(mapper)!==MAPPER_BLOB) throw new Error('Mapperbron gewijzigd; review en pin bijwerken vóór bundelen.');
  const a=uniqueIndex(mapper,startA),b=uniqueIndex(mapper,endA),c=uniqueIndex(mapper,startB),d=uniqueIndex(mapper,endB);
  if(!(a<b&&b<c&&c<d)) throw new Error('Onverwachte mapperindeling.');
  const localRead=mapper.slice(a,b)+'\n'+mapper.slice(c,d);
  // The chosen sections are pure calculation/read functions only; no
  // request/decision orchestration, idempotency stores or logbook insertion.
  if(/\b(?:verwerkBeslis|verwerkVerzoek|planActie|voerActiesUit|schrijfLog|bewaarVerzoek|controleerSleutel|globalThis|module\.exports|eval\s*\(|Function\s*\()\b/.test(localRead)) throw new Error('Onveilige mappersectie.');
  uniqueIndex(template,MARKER);
  const out=template.replace(MARKER,()=>'const logica = (function () {\n'+localRead+'\nreturn Object.freeze({leesConfig,controleerKoppen,verwerkLijst});\n})();');
  // Pins establish the exact reviewed source envelope. The empty-context VM
  // additionally checks syntax and the expected enumerable export; it is a
  // regression check only, not a proof of absence of hidden/lexical globals.
  const sandbox=vm.createContext({});
  new vm.Script(out,{filename:'Code.gs'}).runInContext(sandbox,{timeout:1000});
  if(Object.keys(sandbox).join(',')!=='jhNativeLijst'||typeof sandbox.jhNativeLijst!=='function') throw new Error('Meer dan één native export.');
  return out;
}
// Resolve the real existing parent, not the lexical path: a symlink outside
// the repo may point back into it. No directory is created until validation.
function controleerUitvoer(uit,repoRoot,realpath=fs.realpathSync){
  const root=realpath(path.resolve(repoRoot));
  const target=path.resolve(uit);
  const parent=realpath(path.dirname(target));
  const actual=path.join(parent,path.basename(target));
  const rel=path.relative(root,actual);
  if(!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel))throw new Error('Gebruik een uitvoermap buiten de repo.');
  return actual;
}
function bouw(uit){
  const map=__dirname;
  const read=(basis,name)=>fs.readFileSync(path.join(basis,name),'utf8');
  const manifest=controleerManifest(read(map,'appsscript.json'));
  const code=bundel(read(path.resolve(map,'..'),'logica.js'),read(map,'Code.gs.template'),manifest);
  const target=controleerUitvoer(uit,path.resolve(map,'../../../..'));
  fs.mkdirSync(target,{recursive:false}); // requires a new private output folder
  fs.writeFileSync(path.join(target,'Code.gs'),code,{flag:'wx'});
  fs.writeFileSync(path.join(target,'appsscript.json'),manifest,{flag:'wx'});
}
if(require.main===module){
  if(process.argv.length!==3)throw new Error('Geef één nieuwe uitvoermap buiten de repo op.');
  bouw(process.argv[2]);
}
module.exports={bundel,bouw,controleerManifest,controleerUitvoer,MAPPER_BLOB,TEMPLATE_SHA256,MANIFEST_SHA256};
