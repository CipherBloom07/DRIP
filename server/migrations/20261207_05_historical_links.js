export async function up(qi,T,transaction){
 if(!await qi.tableExists('historical_scheme_links',{transaction})){
 await qi.createTable('historical_scheme_links',{
 id:{type:T.INTEGER,primaryKey:true,autoIncrement:true},
 submission_uuid:{type:T.STRING(64),allowNull:false,unique:true},
 scheme_id:{type:T.INTEGER,allowNull:false,references:{model:'schemes',key:'id'},onDelete:'RESTRICT'},
 reviewed_by:{type:T.INTEGER,allowNull:false},
 reviewed_at:{type:T.DATE,allowNull:false},
 evidence_note:{type:T.TEXT,allowNull:false}
 },{transaction});
 }
}
