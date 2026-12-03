import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProductionEnvironment } from '../src/config/production.js';
const env = { NODE_ENV:'production', CLIENT_URL:'https://drip.example.test', JWT_ACCESS_SECRET:'a'.repeat(48), JWT_REFRESH_SECRET:'b'.repeat(48), DB_NAME:'drip_test', DB_USER:'test', DB_PASSWORD:'fixture', SMTP_HOST:'smtp.example.test', SMTP_FROM:'drip@example.test', TRUST_PROXY:'1' };
test('production configuration validates and development is unaffected',()=>{assert.doesNotThrow(()=>validateProductionEnvironment(env));assert.doesNotThrow(()=>validateProductionEnvironment({NODE_ENV:'development'}));});
test('production rejects insecure configuration',()=>{for(const patch of [{CLIENT_URL:'http://drip.example.test'},{JWT_ACCESS_SECRET:'short'},{JWT_REFRESH_SECRET:env.JWT_ACCESS_SECRET},{DRIP_ADMIN_PASSWORD:'Admin123'},{RESET_TOKEN_OUTPUT:'console'},{SMTP_HOST:''},{TRUST_PROXY:'true'}]) assert.throws(()=>validateProductionEnvironment({...env,...patch}));});
