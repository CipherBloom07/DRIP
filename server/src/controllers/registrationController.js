import {User,Role,Notification,AuditLog,sequelize} from '../models/index.js';
import {hashPassword,validatePasswordStrength} from '../utils/password.js';
export async function register(req,res){
 const {fullName,username,email,password}=req.body||{};
 if(typeof fullName!=='string'||fullName.trim().length<2||fullName.trim().length>100||typeof username!=='string'||!/^[a-zA-Z0-9._-]{3,50}$/.test(username)||typeof email!=='string'||email.length>100||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!validatePasswordStrength(password)||Buffer.byteLength(password,'utf8')>72)return res.status(400).json({error:'Provide valid details and a password of at least 8 characters with letters and numbers (maximum 72 UTF-8 bytes).'});
 try{
 await sequelize.transaction(async transaction=>{
 const role=await Role.findOne({where:{name:'FieldOfficer'},transaction});
 if(!role)throw Object.assign(new Error('Registration temporarily unavailable'),{status:503});
 const user=await User.create({full_name:fullName.trim(),username:username.toLowerCase(),email:email.trim().toLowerCase(),password_hash:await hashPassword(password),role_id:role.id,is_active:false,registration_pending:true},{transaction});
 await AuditLog.create({user_id:user.id,entity:'User',entity_id:user.id,action:'registration_requested',ip_address:req.ip},{transaction});
 const adminRole=await Role.findOne({where:{name:'Admin'},transaction});
 if(adminRole){
 const admins=await User.findAll({where:{role_id:adminRole.id,is_active:true},attributes:['id'],transaction});
 if(admins.length)await Notification.bulkCreate(admins.map(a=>({user_id:a.id,type:'info',message:'New account registration awaiting approval. Open Personnel & Roles.'})),{transaction});
 }
 });
 }catch(e){if(e.name!=='SequelizeUniqueConstraintError')throw e;}
 return res.status(202).json({message:'If your details are eligible, your registration request has been received. Contact the department administrator for approval.'});
}
