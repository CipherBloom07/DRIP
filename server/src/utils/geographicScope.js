import {Op} from 'sequelize';
import {District,Scheme,Equipment,UserProvince,User,Role} from '../models/index.js';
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

export async function scopedSchemeIds(user,transaction){
 const p=geographicPolicy(user);
 if(p.national)return null;
 const rows=await Scheme.findAll({attributes:['id'],include:[{model:District,required:true,attributes:[],where:districtScope(user)}],transaction});
 return rows.map(r=>r.id);
}
export async function scopedWhere(user,where={},field='scheme_id',transaction){
 const ids=await scopedSchemeIds(user,transaction);
 return ids===null?where:{[Op.and]:[where,{[field]:{[Op.in]:ids}}]};
}
export async function assertEquipment(user,id,transaction){
 const asset=await Equipment.findByPk(id,{transaction});
 if(!asset)throw Object.assign(new Error('Equipment not found'),{status:404});
 await assertScheme(user,asset.scheme_id,transaction);return asset;
}
export async function assertAssignee(userId,schemeId,roles,transaction){
 const user=await User.findByPk(userId,{include:[{model:Role}],transaction});
 if(!user?.is_active||!roles.includes(user.Role?.name))throw Object.assign(new Error('Select an active authorized assignee'),{status:400});
 const memberships=await UserProvince.findAll({where:{user_id:userId},attributes:['province_id'],transaction});
 await assertScheme({role:user.Role.name,provinceId:user.province_id,districtId:user.district_id,provinceIds:memberships.map(m=>m.province_id)},schemeId,transaction);
}
