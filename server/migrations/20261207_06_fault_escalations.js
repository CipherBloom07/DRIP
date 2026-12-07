export async function up(qi,T,transaction){
 if(await qi.tableExists('fault_escalations',{transaction}))return;
 await qi.createTable('fault_escalations',{
 id:{type:T.INTEGER,primaryKey:true,autoIncrement:true},
 fault_id:{type:T.INTEGER,allowNull:false,references:{model:'faults',key:'id'},onDelete:'RESTRICT'},
 user_id:{type:T.INTEGER,allowNull:false,references:{model:'users',key:'id'},onDelete:'RESTRICT'},
 level:{type:T.INTEGER,allowNull:false},
 notified_at:{type:T.DATE,allowNull:false}
 },{transaction});
 await qi.addIndex('fault_escalations',['fault_id','user_id','level'],{unique:true,name:'fault_escalation_once',transaction});
}
