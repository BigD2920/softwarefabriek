'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const MAPPER_BLOB = '63fe31e79ae352c568d1aaa13e7115f0fc904c09';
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
function bundel(mapperSource, templateSource) {
  const mapper=canonical(mapperSource),template=canonical(templateSource);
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
  // Parse and load the package in an empty context: top-level helper, object,
  // service access or initialization fails the build itself.
  const sandbox=vm.createContext({});
  new vm.Script(out,{filename:'Code.gs'}).runInContext(sandbox,{timeout:1000});
  if(Object.keys(sandbox).join(',')!=='jhNativeLijst'||typeof sandbox.jhNativeLijst!=='function') throw new Error('Meer dan één native export.');
  return out;
}
function bouw(uit,map=__dirname){
  const read=(basis,name)=>fs.readFileSync(path.join(basis,name),'utf8');
  const code=bundel(read(path.resolve(map,'..'),'logica.js'),read(map,'Code.gs.template'));
  const manifest=read(map,'appsscript.json');
  fs.mkdirSync(uit,{recursive:false}); // requires a new private output folder
  fs.writeFileSync(path.join(uit,'Code.gs'),code,{flag:'wx'});
  fs.writeFileSync(path.join(uit,'appsscript.json'),manifest,{flag:'wx'});
}
if(require.main===module){
  if(process.argv.length!==3)throw new Error('Geef één nieuwe uitvoermap buiten de repo op.');
  const out=path.resolve(process.argv[2]),root=path.resolve(__dirname,'../../../..');
  if(out===root||!path.relative(root,out).startsWith('..'+path.sep))throw new Error('Gebruik een uitvoermap buiten de repo.');
  bouw(out);
}
module.exports={bundel,bouw,MAPPER_BLOB};
