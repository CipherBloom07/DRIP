export async function up(qi,T,transaction){
 const columns=await qi.describeTable('users',{transaction});
 if(!columns.registration_pending)await qi.addColumn('users','registration_pending',{type:T.BOOLEAN,allowNull:false,defaultValue:false},{transaction});
}
