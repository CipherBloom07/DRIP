import candidates from '../src/data/schemeCandidates.js';
export async function up(qi,T,transaction,sequelize){
 if(!await qi.tableExists('scheme_candidates',{transaction})){
  await qi.createTable('scheme_candidates',{
   id:{type:T.INTEGER,primaryKey:true,autoIncrement:true},
   candidate_key:{type:T.STRING(150),allowNull:false,unique:true},
   name:{type:T.STRING(150),allowNull:false},province:{type:T.STRING(100)},district:{type:T.STRING(100)},
   reported_area:{type:T.DECIMAL(10,2)},reported_beneficiaries:{type:T.INTEGER},water_source:{type:T.STRING(100)},reported_status:{type:T.STRING(50)},
   source:{type:T.STRING(255),allowNull:false},review_status:{type:T.STRING(30),allowNull:false,defaultValue:'Pending'},
   scheme_id:{type:T.INTEGER,references:{model:'schemes',key:'id'},onDelete:'SET NULL'},
   reviewed_by:{type:T.INTEGER},reviewed_at:{type:T.DATE},review_note:{type:T.TEXT}
  },{transaction});
 }
 for(const c of candidates){
  const key=c.name.toLowerCase().trim();
  const [rows]=await sequelize.query('SELECT id FROM scheme_candidates WHERE candidate_key = :key',{replacements:{key},transaction});
  if(!rows.length)await qi.bulkInsert('scheme_candidates',[{...c,candidate_key:key,source:'User-supplied starter list; public sources not individually verified',review_status:'Pending'}],{transaction});
 }
}
