import test from 'node:test';
import assert from 'node:assert/strict';
import {allowsWriteOrigin} from '../src/middleware/writeOrigin.js';
import {geographicPolicy,overlapsJurisdiction} from '../src/utils/geographicPolicy.js';
const production={NODE_ENV:'production',CLIENT_URL:'https://drip.example.org'};
test('production browser writes reject foreign and null origins',()=>{
 for(const origin of ['https://other.example.org','null','http://localhost:5190'])assert.equal(allowsWriteOrigin({method:'POST',origin},production),false);
 assert.equal(allowsWriteOrigin({method:'PATCH',origin:production.CLIENT_URL,fetchSite:'same-origin'},production),true);
 assert.equal(allowsWriteOrigin({method:'DELETE',fetchSite:'cross-site'},production),false);
 assert.equal(allowsWriteOrigin({method:'GET',origin:'https://other.example.org'},production),true);
});
test('development vite origin works and non-browser clients remain supported',()=>{
 assert.equal(allowsWriteOrigin({method:'POST',origin:'http://localhost:5190'},{NODE_ENV:'development'}),true);
 assert.equal(allowsWriteOrigin({method:'POST'},production),true);
});
test('personnel directories respect province and district overlap',()=>{
 const p=(provinceId,districtId)=>geographicPolicy({role:'Officer',provinceId,districtId});
 assert.equal(overlapsJurisdiction(p(1,2),p(1,3)),false);
 assert.equal(overlapsJurisdiction(p(1,2),p(1,null)),true);
 assert.equal(overlapsJurisdiction(p(1,null),p(2,null)),false);
 assert.equal(overlapsJurisdiction(p(1,null),geographicPolicy({role:'Admin'})),false);
 assert.equal(overlapsJurisdiction(p(1,null),geographicPolicy({role:'Officer'})),false);
});
