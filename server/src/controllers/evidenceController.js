import {Photo,Inspection,Fault} from '../models/index.js';
import {assertScheme} from '../utils/geographicScope.js';
import {UPLOAD_DIR} from '../middleware/upload.js';
const reviewers=['Admin','Manager','Officer'];
export async function serveEvidence(req,res){
 const photo=req.params.filename?await Photo.findOne({where:{file_path:req.params.filename}}):await Photo.findByPk(req.params.id);
 if(!photo||!/^([a-f0-9]{32})\.jpg$/.test(photo.file_path))return res.status(404).json({error:'Evidence not found'});
 const user=req.user;
 if(photo.inspection_id&&!photo.fault_id){
 const i=await Inspection.findByPk(photo.inspection_id);
 if(!i)return res.status(404).json({error:'Evidence not found'});
 await assertScheme(user,i.scheme_id);
 if(!reviewers.includes(user.role)&&!(user.role==='FieldOfficer'&&Number(user.id)===Number(i.officer_id)))return res.status(403).json({error:'Evidence access denied'});
 }else if(photo.fault_id&&!photo.inspection_id){
 const f=await Fault.findByPk(photo.fault_id);
 if(!f)return res.status(404).json({error:'Evidence not found'});
 await assertScheme(user,f.scheme_id);
 if(!reviewers.includes(user.role)&&Number(user.id)!==Number(f.assigned_to)&&Number(user.id)!==Number(f.reported_by))return res.status(403).json({error:'Evidence access denied'});
 }else return res.status(404).json({error:'Evidence association invalid'});
 res.set('Cache-Control','private, no-store').sendFile(photo.file_path,{root:UPLOAD_DIR});
}
