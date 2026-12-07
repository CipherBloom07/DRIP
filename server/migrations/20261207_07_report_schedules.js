export async function up(qi,T,transaction){
 if(!await qi.tableExists('report_schedules',{transaction}))await qi.createTable('report_schedules',{
 id:{type:T.INTEGER,primaryKey:true,autoIncrement:true},
 owner_id:{type:T.INTEGER,allowNull:false,references:{model:'users',key:'id'},onDelete:'RESTRICT'},
 report_type:{type:T.STRING(40),allowNull:false},
 frequency:{type:T.STRING(20),allowNull:false},
 province_id:{type:T.INTEGER},district_id:{type:T.INTEGER},
 enabled:{type:T.BOOLEAN,allowNull:false,defaultValue:true},
 created_at:{type:T.DATE,allowNull:false}
 },{transaction});
 if(!await qi.tableExists('report_runs',{transaction}))await qi.createTable('report_runs',{
 id:{type:T.INTEGER,primaryKey:true,autoIncrement:true},
 schedule_id:{type:T.INTEGER,allowNull:false,references:{model:'report_schedules',key:'id'},onDelete:'RESTRICT'},
 period_start:{type:T.DATEONLY,allowNull:false},
 period_end:{type:T.DATEONLY,allowNull:false},
 generated_at:{type:T.DATE,allowNull:false},
 payload:{type:T.JSON,allowNull:false}
 },{transaction});
 const indexes=await qi.showIndex('report_runs',{transaction});
 if(!indexes.some(i=>i.name==='report_run_once'))await qi.addIndex('report_runs',['schedule_id','period_start','period_end'],{name:'report_run_once',unique:true,transaction});
}
