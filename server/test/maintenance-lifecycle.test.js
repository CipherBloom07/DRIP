import test from 'node:test';
import assert from 'node:assert/strict';
import {validDateOnly,harareToday,nextMaintenanceDate} from '../src/utils/maintenanceDates.js';
import {summarizeDashboard} from '../src/utils/dashboardMetrics.js';
test('calendar dates reject impossible dates',()=>{
 assert.equal(validDateOnly('2026-02-29'),false);
 assert.equal(validDateOnly('2028-02-29'),true);
});
test('recurrence clamps month ends and leap years',()=>{
 assert.equal(nextMaintenanceDate('2026-01-31','Monthly'),'2026-02-28');
 assert.equal(nextMaintenanceDate('2028-02-29','Annually'),'2029-02-28');
 assert.equal(nextMaintenanceDate('2026-12-31','Weekly'),'2027-01-07');
 assert.equal(nextMaintenanceDate('2026-11-30','Quarterly'),'2027-02-28');
 assert.equal(nextMaintenanceDate('2026-12-07','Once'),null);
});
test('Harare date handles midnight rollover',()=>{
 assert.equal(harareToday(new Date('2026-12-07T22:30:00Z')),'2026-12-08');
});
test('cancelled tasks are excluded from operational totals',()=>{
 const r=summarizeDashboard({today:'2026-12-07',tasks:[{status:'Pending',due_date:'2026-12-01',cancelled_at:'2026-12-02'},{status:'Pending',due_date:'2026-12-01'},{status:'Completed',due_date:'2026-11-30'}]});
 assert.deepEqual(r.maintenance,{pending:0,overdue:1,completed:1});
});
