export async function up(qi,T,transaction){
 const cols=await qi.describeTable('inspections',{transaction});
 const fields={review_status:{type:T.STRING(20),allowNull:false,defaultValue:'Legacy'},scheduled_date:{type:T.DATEONLY},reviewed_by:{type:T.INTEGER},reviewed_at:{type:T.DATE},review_note:{type:T.TEXT},revision:{type:T.INTEGER,allowNull:false,defaultValue:0},reminded_on:{type:T.DATEONLY}};
 for(const [name,definition] of Object.entries(fields))if(!cols[name])await qi.addColumn('inspections',name,definition,{transaction});
}
