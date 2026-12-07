export async function up(qi,T,transaction){
 const cols=await qi.describeTable('faults',{transaction});
 if(!cols.inspection_item_id)await qi.addColumn('faults','inspection_item_id',{type:T.INTEGER,allowNull:true,unique:true,references:{model:'inspection_items',key:'id'},onDelete:'RESTRICT'},{transaction});
}
