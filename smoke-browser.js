/* Optional real browser smoke test: requires Playwright + Chromium installed locally. */
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const E=require('./engine');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1020},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
  await page.locator('#cases').waitFor(); assert.equal(await page.locator('#cases').innerText(),'1,000');
  assert.equal(await page.locator('#flagged').innerText(),'990');
  assert.equal(await page.locator('#shiftGap').innerText(),'427');
  assert.match(await page.locator('#trace').innerText(),/Matched scenario/);
  assert.equal(await page.locator('#issues .barRow').count(),6);
  assert.equal(await page.locator('#repairs .repairRow').count(),5);
  const evidencePromise=page.waitForEvent('download');await page.locator('#download').click();const evidence=await evidencePromise;
  assert.equal(evidence.suggestedFilename(),'policycrash-evidence.csv');
  const reportPromise=page.waitForEvent('download');await page.locator('#downloadReport').click();const report=await reportPromise;
  assert.equal(report.suggestedFilename(),'policycrash-report.json');
  await page.locator('#filter').selectOption('overtime_gap'); assert.match(await page.locator('#pageCount').innerText(),/436 matches/);
  await page.locator('#next').click(); assert.match(await page.locator('#pageCount').innerText(),/Page 2\//);
  await page.getByRole('button',{name:'View evidence'}).first().click(); assert.match(await page.locator('#trace').innerText(),/Pay trace/);
  await page.locator('#repair').click();assert.equal(await page.locator('#flagged').innerText(),'0');assert.match(await page.locator('#verdict').innerText(),/NO FLAGS/);
  await page.locator('#filter').selectOption('all'); assert.match(await page.locator('#pageCount').innerText(),/1,000 matches/);
  await page.locator('#reset').click();assert.equal(await page.locator('#flagged').innerText(),'990');
  await page.locator('#filter').selectOption('flagged');
  await page.locator('#minTenureDays').fill('90');
  await page.locator('#pairCount').fill('20');await page.getByRole('button',{name:'Run policy stress test'}).click();assert.equal(await page.locator('#cases').innerText(),'40');
  await page.locator('#pairCount').fill('500');
  await page.locator('#importPolicy').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(E.BASELINE))});assert.match(await page.locator('#error').innerText(),/Imported rule values/);
  await page.getByRole('button',{name:'Run policy stress test'}).click();assert.equal(await page.locator('#flagged').innerText(),'0');
  await page.locator('#importPolicy').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"unknown":true}')});assert.match(await page.locator('#error').innerText(),/rejected/);
  await page.locator('#reset').click();await page.locator('#filter').selectOption('flagged');
  await page.evaluate(()=>window.scrollTo(0,0));
  if(process.env.SAVE_PREVIEW)await page.screenshot({path:path.join(__dirname,'preview.png'),fullPage:false});
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await page.locator('#repair').click();assert.equal(await page.locator('#flagged').innerText(),'0');
  assert.deepEqual(errors,[]);
  console.log('Browser smoke passed: initial run, export, filtering, paging, case trace, repairs, scenario count, JSON import, validation, responsive viewport; no page errors.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
