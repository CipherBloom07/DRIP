export async function up(qi,T,transaction){
 const fields={equipped_ha:T.DECIMAL(10,2),functional_ha:T.DECIMAL(10,2),irrigation_method:T.STRING(100),power_source:T.STRING(100),measurement_source:T.STRING(255),measured_on:T.DATEONLY};
 const existing=await qi.describeTable('schemes',{transaction});
 for(const [name,type] of Object.entries(fields))if(!existing[name])await qi.addColumn('schemes',name,{type,allowNull:true},{transaction});
}
