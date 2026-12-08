import {readdir} from 'node:fs/promises';
import {QueryTypes} from 'sequelize';
export async function migrationStatus(sequelize){
 const expected=(await readdir(new URL('../../migrations/',import.meta.url))).filter(f=>/^\d+.*\.js$/.test(f)).sort();
 if(!await sequelize.getQueryInterface().tableExists('schema_migrations'))return {pending:expected,unknown:[]};
 const rows=await sequelize.query('SELECT name FROM schema_migrations',{type:QueryTypes.SELECT});
 const applied=new Set(rows.map(r=>r.name));
 return {pending:expected.filter(f=>!applied.has(f)),unknown:[...applied].filter(f=>!expected.includes(f))};
}
export async function assertCurrentSchema(sequelize){
 const {pending,unknown}=await migrationStatus(sequelize);
 if(pending.length||unknown.length)throw new Error('Database schema differs from this release. Pending: '+pending.length+'; unknown: '+unknown.length+'. Review migrations before startup.');
}
