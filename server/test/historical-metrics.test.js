import test from 'node:test';
import assert from 'node:assert/strict';
import { historicalSummary } from '../src/utils/historicalMetrics.js';
test('historical observations remain separate from scheme totals',()=>{
 const x=historicalSummary([{province:'Example',locality:'',survey_date:'2022-03-01',payload:{infrastructure:[{method:'Sprinkler irrigation',equipped_ha:10,functional_ha:5},{method:'Surface irrigation',equipped_ha:10,functional_ha:11},{method:'Centre Pivot',equipped_ha:null,functional_ha:2}]}},{province:'Example',locality:'Place',survey_date:'2022-04-01',payload:JSON.stringify({infrastructure:[{method:'Drip irrigation',equipped_ha:2,functional_ha:2}]})}]);
 assert.equal(x.submissions,2);assert.equal(x.linkedRows,4);assert.equal(x.validPairs,2);assert.equal(x.invalidPairs,1);assert.equal(x.missingPairs,1);assert.equal(x.medianObservedFunctionality,75);assert.equal(x.missingLocality,1);assert.equal(x.provinces.Example,2);assert.equal(x.infrastructure['Centre pivot'],1);
});
test('empty historical dataset has no functionality ratio',()=>{const x=historicalSummary([]);assert.equal(x.submissions,0);assert.equal(x.medianObservedFunctionality,null);});
