import test from 'node:test';
import assert from 'node:assert/strict';
import {completedPeriod} from '../src/utils/reportPeriods.js';
test('monthly report crosses year boundary',()=>assert.deepEqual(completedPeriod('2026-01-01','Monthly'),{start:'2025-12-01',end:'2025-12-31'}));
test('monthly period includes leap day',()=>assert.deepEqual(completedPeriod('2028-03-15','Monthly'),{start:'2028-02-01',end:'2028-02-29'}));
test('quarterly period is latest completed quarter',()=>assert.deepEqual(completedPeriod('2026-12-07','Quarterly'),{start:'2026-07-01',end:'2026-09-30'}));
test('annual period excludes incomplete year',()=>assert.deepEqual(completedPeriod('2026-12-07','Annually'),{start:'2025-01-01',end:'2025-12-31'}));
test('invalid calendar date or frequency rejected',()=>{assert.throws(()=>completedPeriod('2026-02-30','Monthly'));assert.throws(()=>completedPeriod('2026-12-07','Weekly'));});
