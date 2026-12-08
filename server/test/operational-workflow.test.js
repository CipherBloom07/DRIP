import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
if(process.env.NODE_ENV!=='test'||process.env.DRIP_TEST_DATABASE_CONFIRM!=='DISPOSABLE'||!/^drip_test_[a-z0-9_]+$/.test(process.env.DB_NAME||'')||process.env.DATABASE_URL||process.env.DB_HOST!=='127.0.0.1')throw new Error('Run only through the disposable database test runner');
const {default:app}=await import('../src/App.js');
const {sequelize,Province,District,Role,User,Equipment,Fault,MaintenanceLog,EquipmentService}=await import('../src/models/index.js');
const {hashPassword}=await import('../src/utils/password.js');
const {runMigrations}=await import('../migrations/run.js');
test('inspection approval through repair and maintenance, with jurisdiction checks',async()=>{
 let server;
 try{
 await runMigrations();
 const tag=randomUUID().slice(0,8),password='Fixture-'+tag+'-123';
 const p=await Province.create({name:'Workflow '+tag}),d=await District.create({name:'District '+tag,province_id:p.id});
 const p2=await Province.create({name:'Outside '+tag}),d2=await District.create({name:'Outside district '+tag,province_id:p2.id});
 async function user(role,province,district){
 const r=await Role.findOne({where:{name:role}});
 return User.create({username:role.toLowerCase()+tag,email:role.toLowerCase()+tag+'@example.test',full_name:role+' fixture',role_id:r.id,province_id:province.id,district_id:district.id,password_hash:await hashPassword(password)});
 }
 const admin=await user('Admin',p,d),officer=await user('FieldOfficer',p,d),tech=await user('Technician',p,d),outsider=await user('Officer',p2,d2);
 server=app.listen(0,'127.0.0.1');await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});
 const base='http://127.0.0.1:'+server.address().port+'/api';
 async function call(method,path,cookie,body,expected){
 const r=await fetch(base+path,{method,headers:{'content-type':'application/json',...(cookie?{cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const raw=await r.text();assert.equal(r.status,expected,method+' '+path+': '+raw.slice(0,1000));return raw?JSON.parse(raw):null;
 }
 async function login(u){const r=await fetch(base+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({identifier:u.username,password})});assert.equal(r.status,200);const c=r.headers.getSetCookie().find(x=>x.startsWith('access_token='));assert.ok(c);return c.split(';')[0];}
 const a=await login(admin),o=await login(officer),t=await login(tech),x=await login(outsider);
 const today=new Date().toISOString().slice(0,10);
 const {scheme}=await call('POST','/schemes',a,{name:'Workflow scheme '+tag,districtId:d.id,status:'Functional',hectares:20,equippedHa:18,functionalHa:15,measurementSource:'Fixture field survey',measuredOn:today},201);
 const {equipment}=await call('POST','/equipment',a,{name:'Pump '+tag,type:'Pump',schemeId:scheme.id,condition:'Poor'},201);
 await call('POST','/inspections',x,{schemeId:scheme.id,inspectionDate:today,items:[{itemName:'Pump',condition:'Poor'}]},403);
 const {inspection}=await call('POST','/inspections',o,{schemeId:scheme.id,inspectionDate:today,items:[{itemName:'Pump',condition:'Poor'}]},201);
 const selections={items:[{itemId:inspection.items[0].id,priority:'Medium',equipmentId:equipment.id}]};
 await call('POST','/inspections/'+inspection.id+'/faults',o,selections,409);
 await call('POST','/inspections/'+inspection.id+'/review',a,{decision:'Approved',note:'Fixture independent inspection review',expectedRevision:inspection.revision},200);
 const result=await call('POST','/inspections/'+inspection.id+'/faults',o,selections,201),fault=result.created[0];
 const repeat=await call('POST','/inspections/'+inspection.id+'/faults',o,selections,200);assert.deepEqual(repeat.existing,[fault]);
 await call('POST','/faults/'+fault+'/assign',a,{assigned_to:tech.id},200);
 await call('PATCH','/faults/'+fault+'/status',t,{status:'In progress'},200);
 await call('PATCH','/faults/'+fault+'/status',t,{status:'Resolved',comment:'Pump repaired and tested successfully'},200);
 await call('POST','/faults/'+fault+'/verify',x,{decision:'accept',comment:'Outside jurisdiction verification',condition:'Good'},403);
 await call('POST','/faults/'+fault+'/verify',a,{decision:'accept',comment:'Independent pump performance verified',condition:'Good'},200);
 assert.equal((await Fault.findByPk(fault)).status,'Closed');assert.equal((await Equipment.findByPk(equipment.id)).condition,'Good');
 const task=await call('POST','/maintenance',a,{equipment_id:equipment.id,assigned_to:tech.id,title:'Fixture maintenance',frequency:'Once',due_date:today},201);
 const completion={notes:'Preventative service completed',expectedRevision:task.revision,expectedDueDate:task.due_date};
 const simultaneous=await Promise.all([1,2].map(()=>fetch(base+'/maintenance/'+task.id+'/complete',{method:'POST',headers:{'content-type':'application/json',cookie:t},body:JSON.stringify(completion)})));
 assert.deepEqual(simultaneous.map(r=>r.status).sort(),[200,409]);
 await Promise.all(simultaneous.map(r=>r.text()));
 assert.equal(await MaintenanceLog.count({where:{task_id:task.id}}),1);assert.equal(await EquipmentService.count({where:{equipment_id:equipment.id}}),2);
 const report=await call('GET','/reports/maintenance-completions?year='+today.slice(0,4)+'&month='+today.slice(5,7)+'&districtId='+d.id,a,undefined,200);assert.ok(report.rows.length>=1);
 const consolidated=await call('GET','/reports/consolidated-performance?year='+today.slice(0,4)+'&month='+today.slice(5,7)+'&districtId='+d.id,a,undefined,200);
 assert.ok(consolidated.summary.some(r=>r[0]==='Current registered schemes'&&r[1]===1));
 for(const [format,signature] of [['pdf','%PDF'],['xlsx','PK']]){
 const response=await fetch(base+'/reports/consolidated-performance?format='+format+'&districtId='+d.id,{headers:{cookie:a}});
 assert.equal(response.status,200);
 assert.ok(Buffer.from(await response.arrayBuffer()).subarray(0,4).toString().startsWith(signature));
 }
 const n=await call('GET','/notifications',t,undefined,200);
 assert.ok(n.notifications.length>0);
 await call('PATCH','/notifications/'+n.notifications[0].id+'/read',x,{},404);
 await call('PATCH','/notifications/'+n.notifications[0].id+'/read',t,{},200);
 }finally{if(server)await new Promise(r=>server.close(r));await sequelize.close();}
});
