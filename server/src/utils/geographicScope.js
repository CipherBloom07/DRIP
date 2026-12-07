import {Op} from 'sequelize';
import {District,Scheme} from '../models/index.js';
import {geographicPolicy,permitsDistrict} from './geographicPolicy.js';
export function districtScope(user){
 const p=geographicPolicy(user);
 if(p.national)return {};
 return {province_id:{[Op.in]:p.provinceIds},...(p.districtId?{id:p.districtId}:{})};
}
export function intersectScope(user,requested={}){
 return {[Op.and]:[districtScope(user),requested]};
}
export async function assertDistrict(user,id,transaction){
 const district=await District.findByPk(id,{transaction});
 if(!permitsDistrict(geographicPolicy(user),district))throw Object.assign(new Error('District outside assigned jurisdiction'),{status:403});
 return district;
}
export async function assertScheme(user,id,transaction){
 const scheme=await Scheme.findByPk(id,{transaction});
 if(!scheme)throw Object.assign(new Error('Scheme not found'),{status:404});
 await assertDistrict(user,scheme.district_id,transaction);
 return scheme;
}
