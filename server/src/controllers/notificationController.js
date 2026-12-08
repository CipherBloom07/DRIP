import {Op} from 'sequelize';
import { Notification } from '../models/index.js';
const types=['fault_assigned','overdue_maintenance','critical_fault','info'];
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
function integer(v,label,max=Number.MAX_SAFE_INTEGER){
 if(typeof v!=='string'||!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v))||Number(v)<1||Number(v)>max)throw fail('Invalid '+label);
 return Number(v);
}
export async function notificationCount(req,res){
 const unreadCount=await Notification.count({where:{user_id:req.user.id,is_read:false}});
 res.set('Cache-Control','no-store').json({unreadCount});
}
export async function listNotifications(req,res){
 const {before,limit='50',status='all',type}=req.query;
 if(!['all','unread','read'].includes(status)||type!==undefined&&!types.includes(type))throw fail('Invalid notification filter');
 const size=integer(limit,'page size',100);
 const where={user_id:req.user.id,...(status==='all'?{}:{is_read:status==='read'}),...(type?{type}:{}),...(before!==undefined?{id:{[Op.lt]:integer(before,'cursor')}}:{})};
 const [rows,unreadCount]=await Promise.all([Notification.findAll({where,order:[['id','DESC']],limit:size+1}),Notification.count({where:{user_id:req.user.id,is_read:false}})]);
 const notifications=rows.slice(0,size);
 res.set('Cache-Control','no-store').json({notifications,unreadCount,nextCursor:rows.length>size?notifications.at(-1).id:null});
}
export async function markRead(req,res){
 const id=integer(req.params.id,'notification ID');
 const where={id,user_id:req.user.id};
 const [changed]=await Notification.update({is_read:true},{where:{...where,is_read:false}});
 if(!changed&&!await Notification.findOne({where,attributes:['id']}))throw fail('Notification not found',404);
 res.json({message:'Marked as read'});
}
export async function markAllRead(req,res){
 const [changed]=await Notification.update({is_read:true},{where:{user_id:req.user.id,is_read:false}});
 res.json({message:'All marked as read',changed});
}
