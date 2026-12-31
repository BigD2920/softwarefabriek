'use strict';
// Deliberate opt-in real-browser smoke check; no network, no personal data.
// Run: node apps/jobhunter/ontwerpen/browser.check.cjs
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=pathToFileURL(path.join(__dirname,'index.html')).href;
(async()=>{
 const options={headless:true};
 if(process.env.CHROMIUM_PATH)options.executablePath=process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(options);
 try{
  for(const width of [360,390,1440]){
   const page=await browser.newPage({viewport:{width,height:900}});
   const errors=[],network=[];
   page.on('pageerror',err=>errors.push(err.message));
   page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url())});
   await page.goto(url);
   await page.waitForSelector('.job-card');
   assert.equal(await page.locator('.job-card').count(),6);
   const fit=await page.locator('.fit').first().textContent();assert.match(fit,/5\/5/);
   for(const theme of ['folio','signal','nordic','lounge']){
    await page.locator('#theme').selectOption(theme);
    assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
    assert.equal(await page.locator('#mascot').isVisible(),['nordic','lounge'].includes(theme));
    const sizes=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
    assert.ok(sizes.scroll<=sizes.client+1,'horizontal scroll at '+width+' '+theme);
   }
   const nav=view=>page.locator('.sidebar button[data-view="'+view+'"]:visible,.mobile-nav button[data-view="'+view+'"]:visible').first();
   if(width<721){
    assert.equal(await page.locator('.sidebar').isHidden(),true);
    const b=await nav('jobs').boundingBox();assert.ok(b.width>=44&&b.height>=44);
   }else{
    assert.equal(await page.locator('.sidebar').isVisible(),true);
    const b=await page.locator('.sidebar').boundingBox();assert.equal(b.width,64);
   }
   await page.locator('button[data-quick="travel"][data-value="30"]').click();
   assert.equal(await page.locator('.job-card').count(),2);
   await page.locator('#resetFilters').click();
   await page.locator('#salary').fill('3000');
   assert.equal(await page.locator('.job-card').count(),2);
   await page.locator('#resetFilters').click();
   await page.locator('#sort').selectOption('deadline');await page.locator('.group-label').first().waitFor();
   assert.match(await page.locator('.group-label').first().textContent(),/Vandaag/);
   await page.locator('#resetFilters').click();
   for(const id of ['DEMO-01','DEMO-02','DEMO-03'])await page.locator('.job-card[data-job="'+id+'"] button[data-action="compare"]').click();
   assert.equal(await page.locator('#headCount').textContent(),'2');
   await nav('compare').click();assert.equal(await page.locator('.compare-card').count(),2);
   await nav('jobs').click();
   await page.locator('.job-card[data-job="DEMO-01"] button[data-action="detail"]').click();
   if(width>=1061)await page.locator('#previewDetailButton').click();
   assert.equal(await page.locator('#detailDialog').isVisible(),true);
   assert.match(await page.locator('#detailBody').textContent(),/Voorbeeldbrief/);
   await page.keyboard.press('Escape');assert.equal(await page.locator('#detailDialog').isHidden(),true);
   const card=page.locator('.job-card[data-job="DEMO-01"]');
   await card.locator('[data-action="reject"]').click();
   assert.equal(await card.locator('[data-action="confirm-reject"]').isDisabled(),true);
   await card.locator('[data-reason="other"]').click();
   await page.locator('#reject-note').fill('Fictieve eigen reden');
   await card.locator('[data-action="confirm-reject"]').click();
   assert.equal(await page.locator('.job-card').count(),5);
   assert.equal(await page.locator('#notice [data-action="undo"]').isVisible(),true);
   await nav('history').click();
   assert.match(await page.locator('#historyContent').textContent(),/Fictieve eigen reden/);
   await page.locator('#historyContent [data-action="undo"][data-id="DEMO-01"]').click();
   await nav('jobs').click();assert.equal(await page.locator('.job-card').count(),6);
   await nav('design').click();await page.locator('#mascotPref').uncheck();
   assert.equal(await page.locator('#mascot').isHidden(),true);
   await page.locator('#rating').selectOption('5');await page.locator('#feedback').fill('Verzonnen testvoorkeur');
   await page.locator('#saveFeedback').click();assert.match(await page.locator('#savedNotice').textContent(),/bewaard/);
   await page.reload();assert.equal(await page.locator('html').getAttribute('data-theme'),'lounge');
   await nav('design').click();assert.equal(await page.locator('#feedback').inputValue(),'Verzonnen testvoorkeur');
   assert.equal(network.length,0);assert.deepEqual(errors,[]);
   console.log(width+' px: four themes, filters, deadline sort, compare, brief, reject/undo, history, local prefs, no external traffic OK');
   await page.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
