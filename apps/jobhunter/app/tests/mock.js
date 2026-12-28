window.__calls=[];window.__drafts=0;
(function(){
 const store=window.__zonderProfiel?{}:{'jh/profiel':{profiel:'- Woont in Voorbeelddorp.\n- Voorkeur functies: 1) administratie; 2) helpdesk.',reistijd:'Trein: Voorbeeldstad 7 min, Teststad 35 min.',samenvatting:'Voorbeeldprofiel voor de tests',cvMap:'voorbeeldmap_cvs_1234567890'}};const subs=[];
 const notify=()=>subs.forEach(f=>f());
 function snapDoc(p){const v=store[p];return {id:p.split('/').pop(),exists:!!v,data:()=>v?JSON.parse(JSON.stringify(v)):undefined,metadata:{fromCache:false}};}
 const db={doc:(p)=>({set:async(d)=>{store[p]=JSON.parse(JSON.stringify(d));notify();},update:async(d)=>{if(!store[p])throw new Error('nf');Object.assign(store[p],JSON.parse(JSON.stringify(d)));notify();},get:async()=>snapDoc(p),onSnapshot:(cb)=>{const f=()=>cb(snapDoc(p));subs.push(f);setTimeout(f,10);return()=>{};}}),
 collection:(c)=>({onSnapshot:(cb)=>{const f=()=>cb({docs:Object.keys(store).filter(k=>k.startsWith(c+'/')&&k.split('/').length===2).map(snapDoc),metadata:{fromCache:false}});subs.push(f);setTimeout(f,10);return()=>{};}})};
 window.__store=store;
 const mail=(b)=>({messages:[{sender:'jobat@jobs.jobat.be',date:'2026-12-14',plaintextBody:b}]});
 const mcp={callTool:async(s,t,i)=>{window.__calls.push([s,t,i]);
  if(t==='search_threads')return{payload:{threads:[{id:'t1',messages:[{sender:'jobat@jobs.jobat.be'}]},{id:'t2',messages:[{sender:'no-reply@vdab.be'}]}]}};
  if(t==='get_thread')return{payload:mail('Vacature admin bediende Voorbeeldstad https://x.example/1')};
  if(t==='search_files')return{payload:{files:[{id:'cv1',title:'CV_X_Administratie.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',parentId:'voorbeeldmap_cvs_1234567890',modifiedTime:'2026-11-18T19:07:40Z',viewUrl:'https://drive.google.com/x'},{id:'cv2',title:'CV_X_IT.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',parentId:'voorbeeldmap_cvs_1234567890',modifiedTime:'2026-11-18T19:07:34Z',viewUrl:'https://drive.google.com/y'}]}};
  if(t==='read_file_content')return{payload:{content:'CV tekst: operator, Excel, planning'}};
  if(t==='download_file_content')return window.__cvStuk?{payload:{content:'ditisgeenbestandmaareenfoutmelding'.repeat(5)}}:{payload:{content:'UEsDBBQAAAAIA'.repeat(20)}};
  if(t==='create_draft'){if(window.__draftFout)throw{code:'tool_error',message:'Gmail stuk'};if(window.__draftWacht)await new Promise(r=>setTimeout(r,window.__draftWacht));return{payload:{id:'d'+(++window.__drafts),threadId:'x',viewUrl:'https://mail.google.com/mail/#drafts/abc'}};}
  throw {code:'tool_error',message:'onbekend'};}};
 const sample={json:async(p)=>{window.__calls.push(['sample',p.slice(0,40)]);(window.__prompts=window.__prompts||[]).push(p);
  if(p.includes('jobalert-e-mails'))return{vacatures:[{mail:0,titel:'Administratief bediende <script>',bedrijf:'Voorbeeld NV',plaats:'Voorbeeldstad',url:'https://x.example/1',email:'jobs@voorbeeld.example',categorie:'admin',contract:'Voltijds',loonTekst:'€ 3.000 bruto',brutoMaand:3000,taal:'nl',score:91,reden:'Admin, geen diploma nodig.',verborgen:false,reisModus:'trein',reisMinuten:7},{mail:1,titel:'Heftruckchauffeur',bedrijf:'Haven BV',plaats:'Havenstad',url:'javascript:alert(1)',categorie:'magazijn',score:20,reden:'x',verborgen:true,filterReden:'Heftruckattest verplicht',reisModus:'onbekend'},{mail:1,titel:'Helpdesk IT',bedrijf:'Fictief IT',plaats:'Teststad',url:'https://x.example/2',email:'',categorie:'it',score:85,reden:'IT',verborgen:false,reisModus:'trein',reisMinuten:35}]};
  if(p.includes('Schrijf een sollicitatie'))return{onderwerp:'Sollicitatie administratief bediende',brief:'Beste heer, mevrouw,\n\nIk solliciteer graag (zie bijlage) – met € en ‘quotes’.\n\nMet vriendelijke groeten',mailtekst:'Geachte,\n\nIn bijlage mijn CV en motivatiebrief.\n\nGroeten',controle:[{ok:true,tekst:'Alles staat in het CV'},{ok:false,tekst:'2 van 3 eisen'}]};
  if(p.includes('link naar een vacature'))return{titel:'Werkvoorbereider',bedrijf:'Link BV',plaats:'Voorbeelddorp',email:'',categorie:'admin',taal:'nl',score:77,reden:'Uit de link.',reisModus:'fiets',reisKm:2};
  if(p.includes('recruiter'))return{vraag:'Vertel iets over jezelf.'};
  return{feedback:'Goed. Voeg een resultaat toe.',vraag:'Waarom deze job?'};}};
 window.__saved=[];window.__inst=[];
 const downloads={save:async(o)=>{window.__saved.push({filename:o.filename,len:o.data.length,head:String.fromCharCode(...o.data.slice(0,8)),txt:Array.from(o.data).map(c=>String.fromCharCode(c)).join('')});return true;}};
 const desktop={install:{state:async()=>window.__instState||'available',request:async()=>{window.__inst.push('request');return 'installed';},open:async()=>'opened'}};
 window.claude={use:async(n)=>({db,mcp,sample,downloads,desktop}[n]||null)};
})();
