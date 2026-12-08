export async function up(qi,T,transaction){
 if(!await qi.tableExists('inspection_review_reminders',{transaction}))await qi.createTable('inspection_review_reminders',{
  id:{type:T.INTEGER,primaryKey:true,autoIncrement:true},
  inspection_id:{type:T.INTEGER,allowNull:false,references:{model:'inspections',key:'id'},onDelete:'CASCADE'},
  user_id:{type:T.INTEGER,allowNull:false,references:{model:'users',key:'id'},onDelete:'CASCADE'},
  revision:{type:T.INTEGER,allowNull:false},
  notified_at:{type:T.DATE,allowNull:false}
 },{transaction});
 const indexes=await qi.showIndex('inspection_review_reminders',{transaction});
 if(!indexes.some(i=>i.name==='uq_inspection_review_delivery'))await qi.addIndex('inspection_review_reminders',['inspection_id','user_id','revision'],{unique:true,name:'uq_inspection_review_delivery',transaction});
 const notificationIndexes=await qi.showIndex('notifications',{transaction});
 if(!notificationIndexes.some(i=>i.name==='idx_notification_owner_read_id'))await qi.addIndex('notifications',['user_id','is_read','id'],{name:'idx_notification_owner_read_id',transaction});
}
