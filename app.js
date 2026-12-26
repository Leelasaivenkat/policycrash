(function () {
  'use strict';
  const E=window.PolicyCrash;
  const $=id=>document.getElementById(id);
  const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2,maximumFractionDigits:2});
  const fmt=n=>currency.format(n/100);
  const num=n=>n.toLocaleString('en-IN');
  const compact=n=>{let v=n/100;return Math.abs(v)>=10000000?'₹'+(v/10000000).toFixed(2)+'Cr':Math.abs(v)>=100000?'₹'+(v/100000).toFixed(2)+'L':fmt(n)};
  const percent=(n,total)=>total?(n*100/total).toFixed(1)+'%':'0%';
  let activePolicy, scenarios=[], current=null, page=0, selected=null, config=null;
  const pageSize=12;
  function element(tag,text,className){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;}
  function setPolicy(policy){Object.keys(E.RANGES).forEach(k=>{$(k).value=policy[k]});E.BOOLEAN_KEYS.forEach(k=>{$(k).checked=policy[k]});}
  function readPolicy(){
    const p={};Object.keys(E.RANGES).forEach(k=>{if(!$(k).value.trim())throw new Error('Please fill '+k);p[k]=Number($(k).value)});
    E.BOOLEAN_KEYS.forEach(k=>{p[k]=$(k).checked});return E.validatePolicy(p);
  }
  function readConfig(){const count=$('pairCount').value,seed=$('seed').value;if(!count.trim()||!seed.trim())throw new Error('Enter pairs and seed.');return {pairCount:Number(count),seed:Number(seed)};}
  function refresh(){
    try{
      $('error').textContent='';
      const proposed=readPolicy(), c=readConfig();
      const rows=E.generateScenarios(c.pairCount,c.seed), audited=E.audit(rows,proposed);
      activePolicy=proposed; scenarios=rows; current=audited; config=c;page=0;selected=null;
      const s=audited.summary;
      $('runMeta').textContent='Seed '+c.seed+' • '+num(c.pairCount)+' identical day/night pairs • benchmark v1.0';
      $('cases').textContent=num(s.cases);$('pairMeta').textContent=num(s.completePairs)+' complete matched pairs';
      $('flagged').textContent=num(s.flagged);$('flagRate').textContent=percent(s.flagged,s.cases)+' of stress-test cases';
      $('shiftGap').textContent=num(s.mismatchedPairs);$('shiftMeta').textContent=num(s.payDifferencePairs)+' pay • '+num(s.equalPayDifferentLeavePairs)+' equal-pay, unequal-leave pairs; max pay gap '+fmt(s.maximumShiftGap);
      $('shortfall').textContent=compact(s.shortfall);$('payMeta').textContent=num(s.negativeCases)+' lower-pay cases vs reference; not a forecast';
      const verdict=$('verdict');verdict.textContent=s.flagged?'REVIEW REQUIRED':'NO FLAGS IN THIS RUN';verdict.classList.toggle('safe',!s.flagged);
      renderBars(s);renderRepairs(E.riskRank(scenarios,activePolicy));renderTable(true);
    }catch(err){$('error').textContent=err.message;}
  }
  function renderBars(s){
    const area=$('issues');area.replaceChildren();
    Object.entries(s.counts).sort((a,b)=>b[1]-a[1]).forEach(([key,val])=>{
      const row=element('div',undefined,'barRow'), track=element('div',undefined,'barTrack'), fill=element('div',undefined,'barFill');
      fill.style.width=(s.cases?val/s.cases*100:0)+'%';track.append(fill);
      row.append(element('span',E.LABELS[key]),track,element('span',num(val),'barNum'));area.append(row);
    });
    $('segments').replaceChildren(...Object.entries(s.segments).map(([k,v])=>{
      const box=element('div',undefined,'segment');
      box.append(element('b',k==='day'?'Day shift':'Night shift'),
        element('span',num(v.flagged)+' / '+num(v.count)+' flagged • total change '+fmt(v.delta)));
      return box;
    }));
  }
  function renderRepairs(items){
    const area=$('repairs');area.replaceChildren();
    for(const r of items){
      const row=element('div',undefined,'repairRow'),label=element('div');
      label.append(element('strong',r.name),element('small',num(r.flaggedResolved)+' fewer flagged cases • '+num(r.pairsResolved)+' fewer mismatched pairs'));
      const gain=element('div',undefined,'gain');gain.append(element('div',num(r.issuesResolved)+' issue flags removed'),element('small',fmt(r.shortfallReduced)+' shortfall reduced'));
      const button=element('button','Apply fix','secondary');button.type='button';button.disabled=!Object.entries(r.patch).some(([k,v])=>activePolicy[k]!==v);
      button.addEventListener('click',()=>{setPolicy({...activePolicy,...r.patch});refresh();});
      row.append(label,gain,button);area.append(row);
    }
  }
  function renderTrace(r){
    const area=$('trace');area.replaceChildren();
    if(!r){area.append(element('h3','No case matches the filter.'),element('p','Select another filter to inspect example scenarios.'));return;}
    const s=r.scenario,p=r.proposed,b=r.baseline;
    const peer=current.rows.find(x=>x.scenario.pairId===s.pairId&&x.scenario.shift!==s.shift);
    const header=element('h3',s.id+' · '+s.department+' / '+s.shift+' shift');area.append(header,
      element('p','Inputs: '+num(s.tenureDays)+' days tenure • '+s.requestedHours+'h leave requested / '+s.accruedHours+'h accrued • '+s.lateMinutes+' min late ('+s.overlapMinutes+' overlapping) • '+s.overtimeHours+'h overtime • '+fmt(s.hourlyRate)+'/h.'));
    const grid=element('div',undefined,'traceGrid');
    for(const [name,value] of [['Baseline model pay',fmt(b.net)],['Proposed model pay',fmt(p.net)],['Difference',fmt(r.delta)],['Paid leave approved',p.approved+' / '+p.earned+'h'],['Overtime compensated',p.overtimePaid+' / '+s.overtimeHours+'h'],['Late penalty',fmt(p.lateDeduction)]]){
      const box=element('div',name);box.append(element('b',value));grid.append(box);
    }
    area.append(grid,element('p','Pay trace: regular base '+fmt(p.basePay)+' − unpaid leave '+fmt(p.unpaidDeduction)+' − approved leave deduction '+fmt(p.paidLeaveDeduction)+' − late penalty '+fmt(p.lateDeduction)+' + overtime '+fmt(p.overtimePay)+' = '+fmt(p.net)+'.'));
    if(peer && r.matched)area.append(element('p','Matched scenario '+peer.scenario.id+' differs only in shift: '+fmt(peer.proposed.net)+' modeled pay, '+peer.proposed.approved+'h approved leave. Absolute shift pay gap: '+fmt(r.matched.payGap)+'; approved leave gap: '+r.matched.approvedLeaveGapHours+'h.'),element('p',r.matched.payGap===0&&r.matched.approvedLeaveGapHours>0?'Equal modeled pay does not imply equal leave approval. This pair is flagged for leave, not for pay.':'Matched pair checks both pay and approved leave.'));
    const flags=element('div');
    if(!r.flags.length)flags.append(element('strong','No design-invariant flags for this case.'));
    else for(const f of r.flags)flags.append(element('span',E.LABELS[f],'tag'));
    area.append(flags);
  }
  function renderTable(reselect=false){
    const filter=$('filter').value;
    const filtered=current.rows.filter(r=>filter==='all'||(filter==='flagged'?r.flags.length>0:filter==='leave_only'?r.matched?.payGap===0&&r.matched.approvedLeaveGapHours>0:r.flags.includes(filter)))
      .filter(r=>!$('caseSearch').value.trim()||r.scenario.id.toLowerCase().includes($('caseSearch').value.trim().toLowerCase())||String(r.scenario.pairId) === $('caseSearch').value.trim())
      .sort((a,b)=>b.flags.length-a.flags.length||a.delta-b.delta||a.scenario.id.localeCompare(b.scenario.id));
    const pages=Math.max(1,Math.ceil(filtered.length/pageSize));
    page=Math.max(0,Math.min(pages-1,page));
    const visible=filtered.slice(page*pageSize,(page+1)*pageSize);
    if(reselect||!selected||!filtered.some(r=>r.scenario.id===selected.scenario.id))selected=visible[0]||null;
    renderTrace(selected);
    const tbody=$('caseRows');tbody.replaceChildren();
    for(const r of visible){
      const tr=element('tr');
      tr.append(element('td',r.scenario.id),element('td',r.scenario.shift),element('td',num(r.flags.length)),element('td',fmt(r.delta),r.delta<0?'negative':''));
      const action=element('td'),b=element('button','View evidence');b.type='button';b.addEventListener('click',()=>{selected=r;renderTrace(r);$('trace').scrollIntoView({block:'nearest',behavior:'smooth'});});
      action.append(b);tr.append(action);tbody.append(tr);
    }
    if(!visible.length){const tr=element('tr'),td=element('td','No cases. Try All scenarios.');td.colSpan=5;tr.append(td);tbody.append(tr);}
    $('pageCount').textContent=num(filtered.length)+' matches • Page '+(page+1)+'/'+pages;
    $('prev').disabled=page===0;$('next').disabled=page>=pages-1;
  }
  function download(name,type,data){
    const url=URL.createObjectURL(new Blob([data],{type}));
    const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('policy-form').addEventListener('submit',e=>{e.preventDefault();refresh();});
  $('reset').addEventListener('click',()=>{setPolicy(E.FLAWED);$('caseSearch').value='';$('filter').value='flagged';refresh();});
  $('repair').addEventListener('click',()=>{setPolicy(E.BASELINE);$('caseSearch').value='';$('filter').value='flagged';refresh();});
  $('filter').addEventListener('change',()=>{page=0;renderTable(true)});
  $('caseSearch').addEventListener('input',()=>{page=0;renderTable(true)});
  $('showExample').addEventListener('click',()=>{const p=E.FLAWED;setPolicy(p);$('pairCount').value='500';$('seed').value='20261226';$('filter').value='leave_only';$('caseSearch').value='57';refresh();$('trace').scrollIntoView({block:'nearest',behavior:'smooth'});});
  $('prev').addEventListener('click',()=>{page--;renderTable(true)});
  $('next').addEventListener('click',()=>{page++;renderTable(true)});
  $('download').addEventListener('click',()=>{if(current)download('policycrash-evidence.csv','text/csv;charset=utf-8',E.exportCSV(current));});
  $('downloadReport').addEventListener('click',()=>{if(current)download('policycrash-report.json','application/json',JSON.stringify({version:2,simulation:config,policy:activePolicy,benchmark:E.BASELINE,summary:current.summary,repairs:E.riskRank(scenarios,activePolicy),note:'All data synthetic; stress test, not payroll or legal advice.'},null,2));});
  $('exportPolicy').addEventListener('click',()=>{try{download('policycrash-policy.json','application/json',JSON.stringify(readPolicy(),null,2));}catch(e){$('error').textContent=e.message;}});
  $('importPolicy').addEventListener('change',async e=>{
    const f=e.target.files?.[0];if(!f)return;
    try{if(f.size>16384)throw Error('Policy JSON must be under 16 KB.');const p=E.validatePolicy(JSON.parse(await f.text()));setPolicy(p);$('error').textContent='Imported rule values. Review the controls, then Run policy stress test.';}
    catch(err){$('error').textContent='Policy import rejected: '+err.message;}finally{e.target.value='';}
  });
  $('promptExport').addEventListener('click',()=>{
    let prompt='Convert a FICTIONAL HR policy text into valid PolicyCrash JSON using only the schema below. Do not invent missing rule values. Return a list of ambiguities separately; ask me to resolve each, then supply a JSON object only. This is a drafting aid, not legal advice; I will review every value before importing. Never request employee or personal data.\n\nFIELDS (integer ranges):\n'+Object.entries(E.RANGES).map(([k,r])=>k+': '+r.join('..')).join('\n')+'\nBOOLEAN FIELDS:\n'+E.BOOLEAN_KEYS.join('\n')+'\n\nEXAMPLE BASELINE:\n'+JSON.stringify(E.BASELINE,null,2)+'\n\nFICTIONAL POLICY TEXT: [insert here]\n';
    download('policycrash-ai-drafting-prompt.txt','text/plain',prompt);
  });
  setPolicy(E.FLAWED);refresh();
})();
