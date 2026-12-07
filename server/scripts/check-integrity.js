import 'dotenv/config';
import {QueryTypes} from 'sequelize';
import {sequelize} from '../src/models/index.js';
import {readdir} from 'node:fs/promises';
const checks=[
 ['orphan scheme district','SELECT COUNT(*) AS n FROM schemes s LEFT JOIN districts d ON d.id=s.district_id WHERE d.id IS NULL'],
 ['orphan equipment scheme','SELECT COUNT(*) AS n FROM equipment e LEFT JOIN schemes s ON s.id=e.scheme_id WHERE s.id IS NULL'],
 ['fault equipment scheme mismatch','SELECT COUNT(*) AS n FROM faults f LEFT JOIN equipment e ON e.id=f.equipment_id WHERE f.equipment_id IS NOT NULL AND (e.id IS NULL OR e.scheme_id<>f.scheme_id)'],
 ['invalid measured areas','SELECT COUNT(*) AS n FROM schemes WHERE hectares<0 OR equipped_ha<0 OR functional_ha<0 OR equipped_ha>hectares OR (functional_ha IS NOT NULL AND (equipped_ha IS NULL OR functional_ha>equipped_ha)) OR ((equipped_ha IS NOT NULL OR functional_ha IS NOT NULL) AND (measurement_source IS NULL OR TRIM(measurement_source)=\'\' OR measured_on IS NULL))'],
 ['incomplete or invalid coordinates','SELECT COUNT(*) AS n FROM schemes WHERE (gps_lat IS NULL AND gps_lng IS NOT NULL) OR (gps_lat IS NOT NULL AND gps_lng IS NULL) OR gps_lat<-90 OR gps_lat>90 OR gps_lng<-180 OR gps_lng>180'],
 ['duplicate scheme names within district','SELECT COUNT(*) AS n FROM (SELECT district_id,LOWER(TRIM(name)) FROM schemes GROUP BY district_id,LOWER(TRIM(name)) HAVING COUNT(*)>1) duplicates'],
 ['orphan inspection scheme','SELECT COUNT(*) AS n FROM inspections i LEFT JOIN schemes s ON s.id=i.scheme_id WHERE s.id IS NULL'],
 ['fault inspection mismatch','SELECT COUNT(*) AS n FROM faults f LEFT JOIN inspection_items i ON i.id=f.inspection_item_id LEFT JOIN inspections x ON x.id=i.inspection_id WHERE f.inspection_item_id IS NOT NULL AND (x.id IS NULL OR x.scheme_id<>f.scheme_id)'],
 ['invalid user jurisdiction','SELECT COUNT(*) AS n FROM users u LEFT JOIN districts d ON d.id=u.district_id WHERE u.district_id IS NOT NULL AND (d.id IS NULL OR u.province_id IS NULL OR d.province_id<>u.province_id)'],
 ['invalid evidence parent','SELECT COUNT(*) AS n FROM photos p LEFT JOIN inspections i ON i.id=p.inspection_id LEFT JOIN faults f ON f.id=p.fault_id WHERE (p.inspection_id IS NULL AND p.fault_id IS NULL) OR (p.inspection_id IS NOT NULL AND p.fault_id IS NOT NULL) OR (p.inspection_id IS NOT NULL AND i.id IS NULL) OR (p.fault_id IS NOT NULL AND f.id IS NULL)']
];
try{
 await sequelize.authenticate();
 const files=(await readdir(new URL('../migrations/',import.meta.url))).filter(f=>/^\d+.*\.js$/.test(f));
 const applied=await sequelize.query('SELECT name FROM schema_migrations',{type:QueryTypes.SELECT});
 const pending=files.filter(f=>!applied.some(a=>a.name===f));
 console.log(JSON.stringify({pendingMigrations:pending}));
 let errors=pending.length;
 for(const [name,sql] of checks){try{const [r]=await sequelize.query(sql,{type:QueryTypes.SELECT});const count=Number(r.n);console.log(JSON.stringify({check:name,violations:count}));if(count)errors++;}catch(e){errors++;console.error(JSON.stringify({check:name,error:e.message}));}}
 console.log(errors?'DATABASE_INTEGRITY: REVIEW_REQUIRED':'DATABASE_INTEGRITY: PASS');
 if(errors)process.exitCode=1;
}catch(e){console.error('DATABASE_INTEGRITY: FAILED',e.message);process.exitCode=1;}finally{await sequelize.close();}
