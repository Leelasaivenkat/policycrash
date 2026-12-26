/* Rebuild the downloadable single-file offline application. */
'use strict';
const fs=require('node:fs'), path=require('node:path'), E=require('./engine');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const write=(name,v)=>fs.writeFileSync(path.join(__dirname,name),v,'utf8');
const html=read('index.html').replace('<link rel="stylesheet" href="styles.css">',()=>'<style>\n'+read('styles.css')+'\n</style>')
  .replace('<script src="engine.js"></script><script src="app.js"></script>',()=>'<script>\n'+read('engine.js').replace(/<\/script/gi,'<\\/script')+'\n</script><script>\n'+read('app.js').replace(/<\/script/gi,'<\\/script')+'\n</script>');
write('policycrash-standalone.html',html);
const scenarios=E.generateScenarios(), flawed=E.audit(scenarios,E.FLAWED), repaired=E.audit(scenarios,E.BASELINE);
write('example-report.json',JSON.stringify({seed:20261226,pairCount:500,proposed:E.FLAWED,benchmark:E.BASELINE,initial:flawed.summary,repaired:repaired.summary,independentRepairs:E.riskRank(scenarios,E.FLAWED),note:'Synthetic stress cases, not representative or legal/payroll advice.'},null,2)+'\n');
write('example-evidence.csv',E.exportCSV(flawed));
write('example-policy.json',JSON.stringify(E.FLAWED,null,2)+'\n');
console.log('Standalone HTML, synthetic evidence CSV, report JSON and policy JSON regenerated.');
