import test from 'node:test';
import assert from 'node:assert/strict';
import {activityPeriod,summarizeActivity} from '../src/utils/dashboardActivity.js';
test('period defaults and validation',()=>{
 assert.deepEqual(activityPeriod({},'2026-12-07'),{from:'2026-12-01',to:'2026-12-07'});
 for(const query of [{fromDate:'2026-02-30'},{fromDate:'2026-12-08'},{toDate:'2026-12-08'},{fromDate:'2024-01-01'}])assert.throws(()=>activityPeriod(query,'2026-12-07'));
});
test('separate event dates, zero months, approvals and cycle history',()=>{
 const r=summarizeActivity({period:{from:'2026-09-01',to:'2026-12-07'},schemes:[{id:1},{id:2}],faults:[{status:'Resolved',reported_date:'2026-08-31',resolved_date:'2026-09-01'},{status:'Reported',reported_date:'2026-12-07'}],inspections:[{scheme_id:1,review_status:'Approved',inspection_date:'2026-09-02'},{scheme_id:1,review_status:'Legacy',inspection_date:'2026-09-03'},{scheme_id:2,review_status:'Scheduled',inspection_date:'2026-12-01'}],logs:[{completed_date:'2026-09-01',scheduled_due_date:'2026-09-01'},{completed_date:'2026-12-01',scheduled_due_date:'2026-11-30'},{completed_date:'2026-12-02'}]});
 assert.equal(r.reportedFaults,1);assert.equal(r.resolvedFaults,1);assert.equal(r.approvedInspections,2);assert.equal(r.inspectionCoverage,50);assert.equal(r.maintenanceCycles,3);assert.equal(r.onTimeRate,50);assert.deepEqual(r.months[1],{month:'2026-10',reported:0,resolved:0,inspections:0,maintenance:0});
});
test('empty populations preserve unknown rates',()=>{
 const r=summarizeActivity({period:{from:'2026-12-01',to:'2026-12-07'}});
 assert.equal(r.inspectionCoverage,null);assert.equal(r.onTimeRate,null);assert.equal(r.maintenanceCycles,0);
});
