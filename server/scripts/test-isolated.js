// Run integration tests only against an explicitly configured disposable database.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const env = { ...process.env };
if (env.DRIP_TEST_DATABASE_CONFIRM !== 'DISPOSABLE' || env.NODE_ENV === 'production') throw new Error('Explicit disposable database confirmation required');
if (!['mysql','postgres'].includes(env.DRIP_TEST_DB_DIALECT) || !/^drip_test_[a-z0-9_]+$/.test(env.DRIP_TEST_DB_NAME || '') || !env.DRIP_TEST_DB_USER || !env.DRIP_TEST_DB_PASSWORD) throw new Error('Configure dedicated DRIP_TEST_DB_* credentials and database name drip_test_*');
Object.assign(env, { NODE_ENV:'test', DATABASE_URL:'', DB_DIALECT:env.DRIP_TEST_DB_DIALECT, DB_NAME:env.DRIP_TEST_DB_NAME, DB_USER:env.DRIP_TEST_DB_USER, DB_PASSWORD:env.DRIP_TEST_DB_PASSWORD, DB_HOST:'127.0.0.1', DB_PORT:env.DRIP_TEST_DB_PORT || (env.DRIP_TEST_DB_DIALECT==='mysql'?'3306':'5432'), DB_LOGGING:'false', JWT_ACCESS_SECRET:'test-access-secret-for-disposable-database', JWT_REFRESH_SECRET:'test-refresh-secret-for-disposable-database', RESET_TOKEN_OUTPUT:'console', UPLOAD_DIR:'.test-uploads', DRIP_ADMIN_USERNAME:'fixture_admin', DRIP_ADMIN_EMAIL:'fixture@example.test', DRIP_ADMIN_PASSWORD:'FixtureOnly123' });
const cwd=fileURLToPath(new URL('../',import.meta.url));
for(const args of [['seed.js'],['--test','--test-concurrency=1','test/auth-flow.test.js','test/scheme-flow.test.js','test/equipment-flow.test.js','test/inspection-flow.test.js','test/operational-workflow.test.js']]){
 const result=spawnSync(process.execPath,args,{cwd,env,stdio:'inherit'});
 if(result.status!==0)process.exit(result.status||1);
}
