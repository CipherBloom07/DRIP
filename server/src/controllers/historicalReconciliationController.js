import { QueryTypes, Op } from 'sequelize';
import { sequelize, Scheme, District, Province } from '../models/index.js';
import { logAction } from '../utils/audit.js';
import { suggestMatches,normalizeName } from '../utils/historicalMatching.js';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
async function ready(){return sequelize.getQueryInterface().tableExists('drip_operational_baselines');}
export async function listHistoricalRecords(req,res){
 if(!await ready())return res.json({imported:false,records:[],total:0,linked:0});
 const page=Number(req.query.page||1),q=req.query.q||'';
 if(!Number.isSafeInteger(page)||page<1||page>100000||typeof q!=='string'||q.length>150)throw fail('Invalid search or page');
 const where="WHERE (LOWER(COALESCE(b.locality,'')) LIKE :q OR LOWER(b.province) LIKE :q)";
 const replacements={q:'%'+q.toLowerCase()+'%',offset:(page-1)*25};
 const rows=await sequelize.query("SELECT b.submission_uuid,b.province,b.ward,b.locality,b.survey_date,l.scheme_id,l.evidence_note,l.reviewed_at FROM drip_operational_baselines b LEFT JOIN historical_scheme_links l ON l.submission_uuid=b.submission_uuid "+where+" ORDER BY b.submission_uuid LIMIT 25 OFFSET :offset",{replacements,type:QueryTypes.SELECT});
 const [count]=await sequelize.query("SELECT COUNT(*) AS total FROM drip_operational_baselines b "+where,{replacements:{q:replacements.q},type:QueryTypes.SELECT});
 const [linked]=await sequelize.query("SELECT COUNT(*) AS total FROM historical_scheme_links l INNER JOIN drip_operational_baselines b ON b.submission_uuid=l.submission_uuid",{type:QueryTypes.SELECT});
 const schemes=(await Scheme.findAll({attributes:['id','name'],include:[{model:District,attributes:['name'],include:[{model:Province,attributes:['name']}]}]})).map(s=>({id:s.id,name:s.name,district:s.District?.name,province:s.District?.Province?.name}));
 res.set('Cache-Control','no-store').json({imported:true,records:rows.map(r=>({...r,suggestions:suggestMatches(r,schemes)})),total:Number(count.total),linked:Number(linked.total),page});
}
export async function linkHistoricalRecord(req,res){
 if(!await ready())throw fail('Historical baseline has not been imported',409);
 const {submissionUuid,schemeId,note}=req.body||{};
 if(typeof submissionUuid!=='string'||!submissionUuid||submissionUuid.length>64||!Number.isSafeInteger(schemeId)||schemeId<1||typeof note!=='string'||note.trim().length<10||note.length>4000)throw fail('Select scheme and provide documented matching evidence');
 await sequelize.transaction(async transaction=>{
 const [record]=await sequelize.query('SELECT submission_uuid,province,locality FROM drip_operational_baselines WHERE submission_uuid=:uuid FOR UPDATE',{replacements:{uuid:submissionUuid},transaction,type:QueryTypes.SELECT});
 if(!record)throw fail('Historical record not found',404);
 const scheme=await Scheme.findByPk(schemeId,{include:[{model:District,include:[Province]}],transaction});
 if(!scheme)throw fail('Scheme not found',404);
 if(!normalizeName(record.province)||normalizeName(record.province)!==normalizeName(scheme.District?.Province?.name))throw fail('Province mismatch; investigate before linking',409);
 const [existing]=await sequelize.query('SELECT id,scheme_id FROM historical_scheme_links WHERE submission_uuid=:uuid',{replacements:{uuid:submissionUuid},transaction,type:QueryTypes.SELECT});
 if(existing)throw fail('Submission already linked',409);
 await sequelize.getQueryInterface().bulkInsert('historical_scheme_links',[{submission_uuid:submissionUuid,scheme_id:schemeId,reviewed_by:req.user.id,reviewed_at:new Date(),evidence_note:note.trim()}],{transaction});
 await logAction({userId:req.user.id,entity:'Scheme',entityId:schemeId,action:'link_historical_survey',after:{submissionUuid,note:note.trim()},ip:req.ip,transaction});
 });
 res.status(201).json({linked:true});
}
