/* PolicyCrash - offline, deterministic policy simulation. All money uses paise. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PolicyCrash = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const BASELINE = Object.freeze({
    minTenureDays: 0, maxPaidLeaveHours: 80, maxOvertimeHours: 80,
    overtimeMultiplierPct: 150, dayGraceMinutes: 15, nightGraceMinutes: 15,
    latePenaltyMultiplierPct: 100, blockNightLeave: false,
    deductApprovedLeave: false, allowOverlapPenalty: false
  });
  const FLAWED = Object.freeze({
    minTenureDays: 90, maxPaidLeaveHours: 16, maxOvertimeHours: 8,
    overtimeMultiplierPct: 100, dayGraceMinutes: 15, nightGraceMinutes: 0,
    latePenaltyMultiplierPct: 100, blockNightLeave: true,
    deductApprovedLeave: true, allowOverlapPenalty: true
  });
  const RANGES = {
    minTenureDays:[0,365], maxPaidLeaveHours:[0,80], maxOvertimeHours:[0,80],
    overtimeMultiplierPct:[0,300], dayGraceMinutes:[0,120], nightGraceMinutes:[0,120],
    latePenaltyMultiplierPct:[0,300]
  };
  const BOOLEAN_KEYS = ['blockNightLeave','deductApprovedLeave','allowOverlapPenalty'];
  const GROUPS = ['day','night'];
  const LABELS = Object.freeze({
    earned_leave_gap:'Earned leave gap', approved_leave_deducted:'Paid leave deducted',
    overtime_gap:'Uncompensated overtime', overtime_rate_gap:'Overtime rate below benchmark',
    overlap_penalty:'Overlapping attendance penalty', shift_disparity:'Shift difference in pay or approved leave'
  });
  function whole(value, low, high, field) {
    if (!Number.isInteger(value) || value < low || value > high)
      throw new RangeError(field + ' must be an integer from ' + low + ' to ' + high);
    return value;
  }
  function validatePolicy(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Policy must be an object');
    const policy = {};
    Object.keys(RANGES).forEach(k => { policy[k]=whole(input[k], ...RANGES[k], k); });
    BOOLEAN_KEYS.forEach(k => { if(typeof input[k] !== 'boolean') throw new TypeError(k+' must be boolean'); policy[k]=input[k]; });
    const known = Object.keys(RANGES).concat(BOOLEAN_KEYS);
    if(Object.keys(input).some(k=>!known.includes(k))) throw new TypeError('Unexpected policy field');
    return policy;
  }
  function rng(seed) {
    let x = whole(seed, 0, 4294967295, 'seed') >>> 0;
    return () => { x = (x + 0x6D2B79F5) | 0; let t = Math.imul(x ^ x>>>15, 1|x);
      t = t + Math.imul(t ^ t>>>7, 61|t) ^ t; return ((t ^ t>>>14)>>>0)/4294967296; };
  }
  const pick = (r, values) => values[Math.floor(r()*values.length)];
  // Every pair differs only by work shift; workload, entitlement, rate, and tenure are identical.
  function generateScenarios(pairCount=500, seed=20261226) {
    whole(pairCount,1,5000,'pairCount');
    const r=rng(seed), out=[];
    const anchors = [
      {tenureDays:89, accruedHours:24, requestedHours:24, lateMinutes:20, overlapMinutes:10, overtimeHours:9, hourlyRate:45000, department:'Customer Ops'},
      {tenureDays:90, accruedHours:8, requestedHours:8, lateMinutes:15, overlapMinutes:0, overtimeHours:8, hourlyRate:35000, department:'Finance'},
      {tenureDays:365, accruedHours:32, requestedHours:32, lateMinutes:45, overlapMinutes:30, overtimeHours:20, hourlyRate:65000, department:'Engineering'},
      {tenureDays:0, accruedHours:0, requestedHours:8, lateMinutes:10, overlapMinutes:10, overtimeHours:0, hourlyRate:25000, department:'People'}
    ];
    for(let i=0;i<pairCount;i++){
      const a=anchors[i] || (() => {
        const requestedHours=pick(r,[0,4,8,8,16,16,24,32,40]);
        const lateMinutes=pick(r,[0,0,5,14,15,16,25,30,45,60]);
        return {tenureDays:pick(r,[0,14,30,60,89,90,91,180,365,720]),
          accruedHours:pick(r,[0,4,8,16,24,32,40,56]), requestedHours,
          lateMinutes, overlapMinutes: requestedHours ? Math.min(lateMinutes,pick(r,[0,0,5,10,20,30])):0,
          overtimeHours:pick(r,[0,0,4,7,8,9,12,16,24]),
          hourlyRate:pick(r,[25000,35000,45000,55000,65000,75000]),
          department:pick(r,['Customer Ops','Finance','Engineering','People','Sales'])};
      })();
      GROUPS.forEach(shift => out.push({id:'PC-'+String(i+1).padStart(4,'0')+'-'+shift[0].toUpperCase(),pairId:i+1,shift,...a}));
    }
    return out;
  }
  function validateScenario(s) {
    if (!s || typeof s !== 'object' || !GROUPS.includes(s.shift)) throw new TypeError('Invalid scenario shift');
    ['tenureDays','accruedHours','requestedHours','lateMinutes','overlapMinutes','overtimeHours','hourlyRate'].forEach(k=>whole(s[k],0,k==='hourlyRate'?1000000:k==='tenureDays'?36500:k==='lateMinutes'||k==='overlapMinutes'?4800:160,k));
    if(!s.hourlyRate || s.overlapMinutes>s.lateMinutes || s.overlapMinutes>s.requestedHours*60) throw new RangeError('Scenario overlap or rate invalid');
  }
  const minuteCost=(minutes,hourlyRate,multiplier=100)=>Math.round(minutes*hourlyRate*multiplier/6000);
  function evaluate(s, p, benchmark=BASELINE) {
    validateScenario(s); p=validatePolicy(p); benchmark=validatePolicy(benchmark);
    return evaluateValidated(s,p,benchmark);
  }
  function evaluateValidated(s,p,benchmark) {
    const earned=Math.min(s.accruedHours,s.requestedHours);
    const eligible=s.tenureDays>=p.minTenureDays && !(s.shift==='night' && p.blockNightLeave);
    const approved=eligible?Math.min(earned,p.maxPaidLeaveHours):0;
    const unpaid=s.requestedHours-approved;
    const paidLeaveDeduction=p.deductApprovedLeave?approved*s.hourlyRate:0;
    const grace=s.shift==='night'?p.nightGraceMinutes:p.dayGraceMinutes;
    const beyondGrace=Math.max(0,s.lateMinutes-grace);
    // Overlap scenario says minutes are recorded elsewhere in the same leave request.
    const duplicateMinutes=Math.min(beyondGrace,s.overlapMinutes);
    const penalizedMinutes=p.allowOverlapPenalty?beyondGrace:Math.max(0,beyondGrace-duplicateMinutes);
    const lateDeduction=minuteCost(penalizedMinutes,s.hourlyRate,p.latePenaltyMultiplierPct);
    const overtimePaid=Math.min(s.overtimeHours,p.maxOvertimeHours);
    const overtimePay=minuteCost(overtimePaid*60,s.hourlyRate,p.overtimeMultiplierPct);
    const basePay=160*s.hourlyRate;
    const unpaidDeduction=unpaid*s.hourlyRate;
    const net=basePay-unpaidDeduction-paidLeaveDeduction-lateDeduction+overtimePay;
    const flags=[];
    if(approved<earned) flags.push('earned_leave_gap');
    if(paidLeaveDeduction>0) flags.push('approved_leave_deducted');
    if(overtimePaid<s.overtimeHours) flags.push('overtime_gap');
    if(overtimePaid>0 && p.overtimeMultiplierPct<benchmark.overtimeMultiplierPct) flags.push('overtime_rate_gap');
    if(p.allowOverlapPenalty && duplicateMinutes>0 && lateDeduction>0) flags.push('overlap_penalty');
    return {approved, earned, unpaid, overtimePaid, overtimePay, basePay, unpaidDeduction, paidLeaveDeduction, lateDeduction, penalizedMinutes, duplicateMinutes, net, flags};
  }
  function audit(scenarios, policy, benchmark=BASELINE) {
    policy=validatePolicy(policy); benchmark=validatePolicy(benchmark);
    const pairs=new Map();
    const rows=scenarios.map(s=>{
      validateScenario(s);
      const baseline=evaluateValidated(s,benchmark,benchmark);
      const proposed=evaluateValidated(s,policy,benchmark);
      const row={scenario:s,baseline,proposed,delta:proposed.net-baseline.net,flags:[...proposed.flags]};
      if(!pairs.has(s.pairId)) pairs.set(s.pairId,[]);
      pairs.get(s.pairId).push(row);
      return row;
    });
    let mismatchedPairs=0, payDifferencePairs=0, leaveDifferencePairs=0, equalPayDifferentLeavePairs=0, maximumShiftGap=0, completePairs=0;
    for(const pair of pairs.values()){
      if(pair.length!==2 || pair[0].scenario.shift===pair[1].scenario.shift) continue;
      const A=pair[0],B=pair[1];
      const fields=['tenureDays','accruedHours','requestedHours','lateMinutes','overlapMinutes','overtimeHours','hourlyRate','department'];
      if(fields.some(k=>A.scenario[k]!==B.scenario[k])) continue;
      completePairs++;
      const gap=Math.abs(A.proposed.net-B.proposed.net);
      const leaveGap=Math.abs(A.proposed.approved-B.proposed.approved);
      if(gap)payDifferencePairs++;
      if(leaveGap)leaveDifferencePairs++;
      if(!gap&&leaveGap)equalPayDifferentLeavePairs++;
      pair.forEach(r=>{r.matched={payGap:gap,approvedLeaveGapHours:leaveGap,peerId:r===A?B.scenario.id:A.scenario.id};});
      if(gap || leaveGap){
        mismatchedPairs++; maximumShiftGap=Math.max(maximumShiftGap,gap);
        pair.forEach(r=>r.flags.push('shift_disparity'));
      }
    }
    const counts=Object.fromEntries(Object.keys(LABELS).map(k=>[k,0]));
    const segments=Object.fromEntries(GROUPS.map(k=>[k,{count:0,flagged:0,delta:0}]));
    let flagged=0, baselineTotal=0, proposedTotal=0, shortfall=0, negativeCases=0;
    rows.forEach(r=>{
      const g=segments[r.scenario.shift]; g.count++; g.delta+=r.delta;
      if(r.flags.length){ flagged++;g.flagged++; }
      r.flags.forEach(f=>counts[f]++);
      baselineTotal+=r.baseline.net; proposedTotal+=r.proposed.net;
      shortfall+=Math.max(0,-r.delta); if(r.delta<0)negativeCases++;
    });
    return {rows,summary:{cases:rows.length,flagged,counts,segments,completePairs,mismatchedPairs,payDifferencePairs,leaveDifferencePairs,equalPayDifferentLeavePairs,maximumShiftGap,baselineTotal,proposedTotal,delta:proposedTotal-baselineTotal,shortfall,negativeCases}};
  }
  function riskRank(scenarios, proposed, baseline=BASELINE) {
    const current=audit(scenarios,proposed,baseline).summary;
    const fixes=[
      ['Leave eligibility', {minTenureDays:baseline.minTenureDays, maxPaidLeaveHours:baseline.maxPaidLeaveHours, blockNightLeave:baseline.blockNightLeave}],
      ['Paid leave deduction', {deductApprovedLeave:baseline.deductApprovedLeave}],
      ['Overtime cap & multiplier', {maxOvertimeHours:baseline.maxOvertimeHours,overtimeMultiplierPct:baseline.overtimeMultiplierPct}],
      ['Shift grace consistency', {nightGraceMinutes:proposed.dayGraceMinutes}],
      ['Duplicate penalty', {allowOverlapPenalty:baseline.allowOverlapPenalty}]
    ];
    return fixes.map(([name,patch])=>{
      let result=audit(scenarios,{...proposed,...patch},baseline).summary;
      return {name,patch,flaggedResolved:current.flagged-result.flagged,issuesResolved:Object.values(current.counts).reduce((a,b)=>a+b,0)-Object.values(result.counts).reduce((a,b)=>a+b,0),shortfallReduced:current.shortfall-result.shortfall,pairsResolved:current.mismatchedPairs-result.mismatchedPairs};
    }).sort((a,b)=>b.issuesResolved-a.issuesResolved||b.shortfallReduced-a.shortfallReduced);
  }
  // Spreadsheet formula-injection mitigation, even if future scenarios contain arbitrary text.
  function csvCell(value) {
    let s=String(value??'');
    if(typeof value === 'string' && /^[\s]*[=+\-@]/.test(s)) s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  }
  function exportCSV(result) {
    const cols=['id','pair_id','shift','department','tenure_days','accrued_hours','requested_hours','late_minutes','overlap_minutes','overtime_hours','hourly_rate_inr','baseline_net_inr','proposed_net_inr','delta_inr','approved_leave_hours','deduction_inr','overtime_pay_inr','matched_pay_gap_inr','matched_approved_leave_gap_hours','flags'];
    const rows=result.rows.map(r=>[r.scenario.id,r.scenario.pairId,r.scenario.shift,r.scenario.department,r.scenario.tenureDays,r.scenario.accruedHours,r.scenario.requestedHours,r.scenario.lateMinutes,r.scenario.overlapMinutes,r.scenario.overtimeHours,r.scenario.hourlyRate/100,r.baseline.net/100,r.proposed.net/100,r.delta/100,r.proposed.approved,(r.proposed.unpaidDeduction+r.proposed.paidLeaveDeduction+r.proposed.lateDeduction)/100,r.proposed.overtimePay/100,r.matched?r.matched.payGap/100:'',r.matched?r.matched.approvedLeaveGapHours:'',r.flags.map(f=>LABELS[f]).join('; ')]);
    return [cols,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
  }
  return {BASELINE,FLAWED,RANGES,BOOLEAN_KEYS,LABELS,validatePolicy,generateScenarios,evaluate,audit,riskRank,exportCSV,csvCell};
});
