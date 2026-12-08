import {Op} from 'sequelize';
import {User,Role,UserProvince} from '../models/index.js';
import {geographicPolicy,overlapsJurisdiction} from './geographicPolicy.js';
export async function listScopedPersonnel(actor,roles){
 const users=await User.findAll({where:{is_active:true},attributes:['id','full_name','province_id','district_id'],include:[{model:Role,where:{name:{[Op.in]:roles}},attributes:['name']}],order:[['full_name','ASC']]});
 const policy=geographicPolicy(actor);
 if(policy.national)return users.map(u=>({id:u.id,full_name:u.full_name}));
 const memberships=await UserProvince.findAll({where:{user_id:{[Op.in]:users.map(u=>u.id)}},attributes:['user_id','province_id']});
 const byUser=new Map();
 for(const m of memberships){const key=Number(m.user_id);if(!byUser.has(key))byUser.set(key,[]);byUser.get(key).push(m.province_id);}
 return users.filter(u=>overlapsJurisdiction(policy,geographicPolicy({role:u.Role.name,provinceId:u.province_id,districtId:u.district_id,provinceIds:byUser.get(Number(u.id))||[]}))).map(u=>({id:u.id,full_name:u.full_name}));
}
