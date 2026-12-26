/* Run: node tests.js. No external dependencies. */
'use strict';
const assert=require('node:assert/strict');
const E=require('./engine');
const tests=[];
function test(name,fn){tests.push([name,fn]);}
const sample=()=>E.generateScenarios(1,42)[0];
test('seeded generator is repeatable',()=>assert.deepEqual(E.generateScenarios(30,12),E.generateScenarios(30,12)));
test('different seeds alter non-anchor cases',()=>assert.notDeepEqual(E.generateScenarios(20,12),E.generateScenarios(20,13)));
test('pairs differ only by shift and case ID',()=>{const rows=E.generateScenarios(35,123);assert.equal(rows.length,70);for(let i=0;i<rows.length;i+=2){const {id:a,shift:x,...aRest}=rows[i];const {id:b,shift:y,...bRest}=rows[i+1];assert.deepEqual(aRest,bRest);assert.notEqual(a,b);assert.notEqual(x,y);}});
test('strict policy schema rejects missing, extra, invalid and wrong-type fields',()=>{
  assert.throws(()=>E.validatePolicy({...E.BASELINE,minTenureDays:-1}));
  assert.throws(()=>E.validatePolicy({...E.BASELINE,blockNightLeave:'false'}));
  assert.throws(()=>E.validatePolicy({...E.BASELINE,unknown:4}));
  const {minTenureDays,...rest}=E.BASELINE;assert.throws(()=>E.validatePolicy(rest));
});
test('invalid generation dimensions rejected',()=>{assert.throws(()=>E.generateScenarios(0));assert.throws(()=>E.generateScenarios(5001));assert.throws(()=>E.generateScenarios(1,-1));});
test('benchmark meets declared invariants on all standard stress scenarios',()=>{const a=E.audit(E.generateScenarios(),E.BASELINE).summary;assert.equal(a.flagged,0);assert.equal(a.mismatchedPairs,0);assert.equal(a.shortfall,0);assert.equal(a.proposedTotal,a.baselineTotal);});
test('flawed policy triggers all six audit checks',()=>{const a=E.audit(E.generateScenarios(),E.FLAWED).summary;for(const v of Object.values(a.counts))assert.ok(v>0);assert.ok(a.flagged>0);assert.ok(a.mismatchedPairs>0);});
test('pay calculation decomposes exactly in integer paise',()=>{for(const r of E.audit(E.generateScenarios(100),E.FLAWED).rows){const p=r.proposed;assert.equal(p.net,p.basePay-p.unpaidDeduction-p.paidLeaveDeduction-p.lateDeduction+p.overtimePay);assert.ok(Number.isSafeInteger(p.net));}});
test('90-day threshold includes exactly 90',()=>{const p={...E.BASELINE,minTenureDays:90};let s={...sample(),tenureDays:89};assert.equal(E.evaluate(s,p).approved,0);s.tenureDays=90;assert.equal(E.evaluate(s,p).approved,24);});
test('paid leave cannot exceed accrued or requested entitlement',()=>{const s={...sample(),accruedHours:5,requestedHours:12};assert.equal(E.evaluate(s,E.BASELINE).approved,5);});
test('night-only leave restriction changes only otherwise-matched shift results',()=>{const s={...sample(),tenureDays:180};const p={...E.BASELINE,blockNightLeave:true};assert.equal(E.evaluate(s,p).approved,24);assert.equal(E.evaluate({...s,shift:'night'},p).approved,0);});
test('overlap repair reduces late penalty without altering unrelated pay components',()=>{let s={...sample(),lateMinutes:45,overlapMinutes:20};const a=E.evaluate(s,{...E.BASELINE,allowOverlapPenalty:true});const b=E.evaluate(s,E.BASELINE);assert.ok(a.lateDeduction>b.lateDeduction);assert.equal(a.paidLeaveDeduction,b.paidLeaveDeduction);assert.equal(a.overtimePay,b.overtimePay);});
test('overtime cap and multiplier applied precisely',()=>{let s={...sample(),hourlyRate:40000,overtimeHours:10};const r=E.evaluate(s,{...E.BASELINE,maxOvertimeHours:8,overtimeMultiplierPct:150});assert.equal(r.overtimePaid,8);assert.equal(r.overtimePay,480000);assert.ok(r.flags.includes('overtime_gap'));});
test('baseline repair returns zero delta and zero flags for the same scenarios',()=>{const rows=E.generateScenarios(300,9);assert.ok(E.audit(rows,E.FLAWED).summary.flagged);const fixed=E.audit(rows,E.BASELINE);assert.equal(fixed.summary.delta,0);assert.equal(fixed.summary.flagged,0);});
test('paired difference does not count mismatched workload input',()=>{const rows=E.generateScenarios(1);rows[1].overtimeHours+=1;const a=E.audit(rows,E.FLAWED);assert.equal(a.summary.completePairs,0);assert.equal(a.summary.mismatchedPairs,0);});
test('audit row aggregation reconciles independently',()=>{const result=E.audit(E.generateScenarios(60,0),E.FLAWED);assert.equal(result.rows.reduce((s,r)=>s+r.delta,0),result.summary.delta);assert.equal(result.rows.filter(r=>r.flags.length).length,result.summary.flagged);assert.equal(result.rows.reduce((s,r)=>s+Math.max(0,-r.delta),0),result.summary.shortfall);});
test('mutation analysis uses independent fixes, no input mutation',()=>{const rows=E.generateScenarios(100);const p={...E.FLAWED};const results=E.riskRank(rows,p);assert.equal(results.length,5);assert.deepEqual(p,E.FLAWED);assert.ok(results.every((r,i)=>!i||results[i-1].issuesResolved>=r.issuesResolved));});
test('CSV escapes special text and spreadsheet formulas',()=>{assert.equal(E.csvCell('hello "world"'),'"hello ""world"""');assert.equal(E.csvCell('=SUM(A1)'), '"'+ "'" +'=SUM(A1)"');assert.equal(E.csvCell(-12),'"-12"');const csv=E.exportCSV(E.audit(E.generateScenarios(5),E.FLAWED));assert.equal(csv.trim().split('\r\n').length,11);});
test('invalid scenario overlap fails validation',()=>assert.throws(()=>E.evaluate({...sample(),overlapMinutes:9999},E.BASELINE)));
test('equal-pay pair 0057 is classified as a leave-only mismatch, not a pay mismatch',()=>{const a=E.audit(E.generateScenarios(),E.FLAWED);const [d,n]=a.rows.filter(r=>r.scenario.pairId===57);assert.equal(d.proposed.net,7800000);assert.equal(n.proposed.net,7800000);assert.equal(d.proposed.approved,16);assert.equal(n.proposed.approved,0);assert.equal(d.matched.payGap,0);assert.equal(d.matched.approvedLeaveGapHours,16);assert.ok(d.flags.includes('shift_disparity'));assert.equal(a.summary.payDifferencePairs,393);assert.equal(a.summary.equalPayDifferentLeavePairs,34);assert.equal(a.summary.leaveDifferencePairs,190);assert.equal(a.summary.mismatchedPairs,427);assert.equal(a.summary.payDifferencePairs+a.summary.equalPayDifferentLeavePairs,a.summary.mismatchedPairs);});
test('benchmark separates zero pay and zero leave mismatches',()=>{const a=E.audit(E.generateScenarios(),E.BASELINE).summary;assert.equal(a.payDifferencePairs,0);assert.equal(a.leaveDifferencePairs,0);assert.equal(a.equalPayDifferentLeavePairs,0);});
test('CSV includes explicit match measures and corrected flag',()=>{const csv=E.exportCSV(E.audit(E.generateScenarios(),E.FLAWED));assert.match(csv,/matched_pay_gap_inr/);assert.match(csv,/matched_approved_leave_gap_hours/);assert.match(csv,/Shift difference in pay or approved leave/);assert.doesNotMatch(csv,/Shift-only pay difference/);});
let failures=0;
for(const [name,fn] of tests){try{fn();console.log('PASS '+name);}catch(e){failures++;console.error('FAIL '+name,e.message);}}
console.log((tests.length-failures)+'/'+tests.length+' tests passed');
process.exitCode=failures?1:0;
