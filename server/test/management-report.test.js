import test from 'node:test';
import assert from 'node:assert/strict';
import {managementReport} from '../src/utils/managementReport.js';
const period={from:'2026-11-01',to:'2026-11-30'},today='2026-12-08';
const metrics=r=>Object.fromEntries(r.summary.slice(1).map(([k,v])=>[k,v]));
test('management report separates current snapshot and period events',()=>{
 const r=managementReport({period,today,schemes:[{id:1,status:'Functional',hectares:10,equipped_ha:8,functional_ha:6,measurement_source:'Field survey',measured_on:'2026-11-01'},{id:2,status:'Non-functional'}],faults:[{scheme_id:1,status:'Closed',reported_date:'2026-10-31',resolved_date:'2026-11-02',priority:'High'}],inspections:[{scheme_id:1,review_status:'Approved',inspection_date:'2026-11-04'},{scheme_id:2,review_status:'Scheduled',inspection_date:'2026-11-05'}],logs:[{completed_date:'2026-11-10',scheduled_due_date:'2026-11-09'}]});
 const m=metrics(r);
 assert.equal(m['Current registered schemes'],2);
 assert.equal(m['Current scheme functionality (%)'],50);
 assert.equal(m['Current area functionality (%)'],75);
 assert.equal(m['Period faults reported'],0);
 assert.equal(m['Period faults resolved'],1);
 assert.equal(m['Period inspection coverage (%)'],50);
 assert.equal(m['Period on-time maintenance (%)'],0);
 assert.deepEqual(r.rows,[['2026-11',0,1,1,1]]);
});
test('missing denominators remain unknown',()=>{
 const m=metrics(managementReport({period,today}));
 assert.equal(m['Current scheme functionality (%)'],null);
 assert.equal(m['Current area functionality (%)'],null);
 assert.equal(m['Period inspection coverage (%)'],null);
 assert.equal(m['Period on-time maintenance (%)'],null);
});
