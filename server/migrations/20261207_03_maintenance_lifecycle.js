export async function up(qi,T,transaction){
 const definitions={
 maintenance_tasks:{revision:{type:T.INTEGER,allowNull:false,defaultValue:0},cancelled_at:{type:T.DATE},cancelled_by:{type:T.INTEGER},cancellation_reason:{type:T.TEXT}},
 maintenance_logs:{scheduled_due_date:{type:T.DATEONLY},completed_by:{type:T.INTEGER},next_due_date:{type:T.DATEONLY}}
 };
 for(const [table,fields] of Object.entries(definitions)){
 const existing=await qi.describeTable(table,{transaction});
 for(const [name,definition] of Object.entries(fields))if(!existing[name])await qi.addColumn(table,name,definition,{transaction});
 }
}
