import { QueryTypes } from 'sequelize';
import { sequelize, Scheme, District, Province, AuditLog } from '../models/index.js';
const statuses=['Functional','Partially functional','Non-functional'];
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const normalize=s=>String(s).trim().toLowerCase().replace(/\s+/g,' ').replace(/ irrigation scheme$/,'');
export async function listCandidates(req,res){
 const rows=await sequelize.query('SELECT * FROM scheme_candidates ORDER BY name',{type:QueryTypes.SELECT});
 res.set('Cache-Control','no-store').json({candidates:rows});
}
export async function approveCandidate(req,res){
 const id=Number(req.params.id), b=req.body||{};
 if(!Number.isSafeInteger(id)||id<1)throw fail('Invalid candidate');
 if(typeof b.note!=='string'||b.note.trim().length<10||b.note.length>4000)throw fail('Provide field verification evidence or a source reference');
 const result=await sequelize.transaction(async transaction=>{
  const rows=await sequelize.query('SELECT * FROM scheme_candidates WHERE id=:id FOR UPDATE',{replacements:{id},type:QueryTypes.SELECT,transaction});
  const c=rows[0];if(!c)throw fail('Candidate not found',404);if(c.review_status!=='Pending')throw fail('Candidate already reviewed',409);
  let scheme;
  if(b.existingSchemeId!=null){
   if(!Number.isSafeInteger(b.existingSchemeId)||b.existingSchemeId<1)throw fail('Invalid existing scheme ID');
   scheme=await Scheme.findByPk(b.existingSchemeId,{transaction,lock:transaction.LOCK.UPDATE});
   if(!scheme)throw fail('Existing scheme not found',404);
  }else{
   if(typeof b.name!=='string'||b.name.trim().length<2||b.name.trim().length>150||!statuses.includes(b.status)||!Number.isSafeInteger(b.districtId)||b.districtId<1)throw fail('Confirm scheme name, district and operational status');
   const district=await District.findByPk(b.districtId,{transaction,lock:transaction.LOCK.UPDATE});
   if(!district)throw fail('District does not exist');
   const existing=await Scheme.findAll({where:{district_id:b.districtId},attributes:['id','name'],transaction});
   if(existing.some(s=>normalize(s.name)===normalize(b.name)))throw fail('Possible duplicate. Link the existing scheme instead.',409);
   const optional=(v,max,integer=false)=>{if(v==null)return null;if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>max||(integer&&!Number.isInteger(v)))throw fail('Invalid measurement');return v;};
   const hectares=optional(b.hectares,99999999.99), farmer_count=optional(b.farmerCount,2147483647,true);
   if(b.waterSource!=null&&(typeof b.waterSource!=='string'||b.waterSource.length>100))throw fail('Invalid water source');
   scheme=await Scheme.create({name:b.name.trim(),district_id:b.districtId,status:b.status,hectares,farmer_count,plot_count:null,water_source:b.waterSource?.trim()||null},{transaction});
  }
  await sequelize.query("UPDATE scheme_candidates SET review_status='Verified',scheme_id=:scheme,reviewed_by=:user,reviewed_at=:now,review_note=:note WHERE id=:id",{replacements:{scheme:scheme.id,user:req.user.id,now:new Date(),note:b.note.trim(),id},transaction});
  await AuditLog.create({user_id:req.user.id,entity:'SchemeCandidate',entity_id:id,action:'verify',after_values:{scheme_id:scheme.id,note:b.note.trim()},ip_address:req.ip},{transaction});
  return {schemeId:scheme.id};
 });
 res.json(result);
}
