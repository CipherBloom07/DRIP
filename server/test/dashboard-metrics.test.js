import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeDashboard} from '../src/utils/dashboardMetrics.js';
test('empty registry distinguishes unknown ratios from zero counts',()=>{
 const x=summarizeDashboard({today:'2026-12-03'});
 assert.equal(x.totalSchemes,0);assert.equal(x.pctFunctional,null);assert.equal(x.hectares,null);assert.equal(x.avgRepairDays,null);assert.equal(x.totalOpenFaults,0);
});
test('complete registry counts and current operational metrics',()=>{
 const schemes=Array.from({length:125},(_,i)=>({id:i+1,status:i<100?'Functional':'Non-functional',hectares:i===0?null:'2.50',District:{Province:{name:'Example'}}}));
 const x=summarizeDashboard({schemes,equipment:[{condition:'Good'},{condition:'Poor'}],faults:[{scheme_id:1,status:'Resolved',priority:'High',reported_date:'2026-12-01',resolved_date:'2026-12-03',total_cost:'5.25'},{scheme_id:1,status:'Reported',priority:'Critical',total_cost:'1.00'}],inspections:[{scheme_id:1},{scheme_id:1}],tasks:[{status:'Pending',due_date:'2026-12-02'},{status:'Pending',due_date:'2026-12-03'},{status:'Completed',due_date:'2026-12-01'}],today:'2026-12-03'});
 assert.equal(x.totalSchemes,125);assert.equal(x.provinceStats.Example.total,125);assert.equal(x.pctFunctional,80);assert.equal(x.hectares,310);assert.equal(x.totalOpenFaults,1);assert.equal(x.awaitingClosure,1);assert.equal(x.avgRepairDays,2);assert.equal(x.recordedRepairCost,6.25);assert.equal(x.inspectedSchemes,1);assert.equal(x.goodConditionRate,50);assert.deepEqual(x.maintenance,{pending:1,overdue:1,completed:1});
});

test('repair costs distinguish missing costs from a recorded zero',()=>{
 const today='2026-12-08';
 const missing=summarizeDashboard({today,faults:[{status:'Reported',priority:'High',total_cost:null}]});
 assert.equal(missing.recordedRepairCost,null);assert.equal(missing.costSamples,0);
 const zero=summarizeDashboard({today,faults:[{status:'Resolved',priority:'High',total_cost:'0.00'}]});
 assert.equal(zero.recordedRepairCost,0);assert.equal(zero.costSamples,1);
 assert.equal(zero.totalOpenFaults,0);assert.equal(zero.awaitingClosure,1);
});
