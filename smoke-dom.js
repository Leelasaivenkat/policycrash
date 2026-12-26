/* Local DOM-contract smoke: checks app.js wiring without a browser dependency.
   This is not a replacement for a real browser rendering test. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const E=require('./engine');
const standalone=process.env.STANDALONE==='1';
const html=fs.readFileSync(__dirname+(standalone?'/policycrash-standalone.html':'/index.html'),'utf8');
class Element {
  constructor(tag,id){this.tagName=tag;this.id=id;this.children=[];this._value='';this.checked=false;this.disabled=false;this.className='';this.style={};this.handlers={};this.textContent='';this.files=[];this.classList={toggle:(name,active)=>{const c=new Set(this.className.split(' ').filter(Boolean));if(active)c.add(name);else c.delete(name);this.className=[...c].join(' ')}}}
  get value(){return this._value}
  set value(v){this._value=String(v)}
  append(...els){this.children.push(...els)}
  replaceChildren(...els){this.children=[...els];this.textContent=''}
  addEventListener(name,fn){this.handlers[name]=fn}
  click(){if(this.handlers.click)this.handlers.click({target:this,preventDefault(){}});else if(this.tagName==='a')downloads.push(this.download)}
  async fire(name){return this.handlers[name]?.({target:this,preventDefault(){}})}
  remove(){}scrollIntoView(){}
  get allText(){return [this.textContent,...this.children.map(c=>c.allText)].join(' ')}
}
const ids={};for(const match of html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"[^>]*>/g)){ids[match[2]]=new Element(match[1],match[2]);const value=match[0].match(/\bvalue="([^"]*)"/);if(value)ids[match[2]].value=value[1]}
ids.filter.value='flagged';const downloads=[];
const ctx={window:{PolicyCrash:E},document:{getElementById:id=>ids[id],createElement:tag=>new Element(tag),body:new Element('body')},Intl,Blob,URL:{createObjectURL:()=> 'blob:local',revokeObjectURL(){}},setTimeout:f=>f()};
vm.createContext(ctx);
if(standalone){const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.equal(scripts.length,2);vm.runInContext(scripts[0][1],ctx);ctx.window.PolicyCrash=ctx.PolicyCrash;vm.runInContext(scripts[1][1],ctx);}else vm.runInContext(fs.readFileSync(__dirname+'/app.js','utf8'),ctx);
(async()=>{
 assert.equal(ids.cases.textContent,'1,000');assert.equal(ids.flagged.textContent,'990');assert.equal(ids.shiftGap.textContent,'427');assert.equal(ids.issues.children.length,6);assert.equal(ids.repairs.children.length,5);assert.match(ids.trace.allText,/Pay trace/);
 assert.match(ids.shiftMeta.textContent,/393 pay.*34 equal-pay/);
 ids.showExample.click();assert.match(ids.pageCount.textContent,/2 matches/);assert.match(ids.trace.allText,/PC-0057/);assert.match(ids.trace.allText,/Equal modeled pay does not imply equal leave approval/);assert.match(ids.trace.allText,/₹0.00; approved leave gap: 16h/);ids.reset.click();
 ids.download.click();ids.downloadReport.click();assert.deepEqual(downloads,['policycrash-evidence.csv','policycrash-report.json']);
 ids.filter.value='overtime_gap';await ids.filter.fire('change');assert.match(ids.pageCount.textContent,/436 matches/);
 ids.next.click();assert.match(ids.pageCount.textContent,/Page 2\//);
 ids.caseRows.children[0].children[4].children[0].click();assert.match(ids.trace.allText,/Matched scenario/);
 ids.repair.click();assert.equal(ids.flagged.textContent,'0');assert.match(ids.verdict.textContent,/NO FLAGS/);
 ids.reset.click();assert.equal(ids.flagged.textContent,'990');ids.pairCount.value='20';await ids['policy-form'].fire('submit');assert.equal(ids.cases.textContent,'40');
 ids.pairCount.value='500';ids.importPolicy.files=[{size:400,text:async()=>JSON.stringify(E.BASELINE)}];await ids.importPolicy.fire('change');assert.match(ids.error.textContent,/Imported/);await ids['policy-form'].fire('submit');assert.equal(ids.flagged.textContent,'0');
 ids.importPolicy.files=[{size:2,text:async()=> '{}'}];await ids.importPolicy.fire('change');assert.match(ids.error.textContent,/rejected/);
 ids.promptExport.click();assert.equal(downloads.at(-1),'policycrash-ai-drafting-prompt.txt');
 console.log('DOM contract smoke passed: initial simulation, exports, filter, pagination, case trace, repair/reset, count, strict import, AI prompt export.');
})().catch(err=>{console.error(err);process.exitCode=1;});
