import assert from 'node:assert/strict';
import test from 'node:test';

test('DATABASE_URL configures PostgreSQL using an SSL-enabled connection string', async () => {
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://user:password@ep-example.neon.tech/drip?sslmode=require';
  try {
    const { default: sequelize } = await import('../src/config/db.js?neon-test');
    assert.equal(sequelize.getDialect(), 'postgres');
    assert.equal(sequelize.config.host, 'ep-example.neon.tech');
    await sequelize.close();
  } finally {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  }
});

test('DATABASE_URL rejects non-PostgreSQL and non-SSL URLs', async () => {
  const previousUrl = process.env.DATABASE_URL;
  try {
    process.env.DATABASE_URL = 'mysql://user:password@localhost/drip';
    await assert.rejects(import('../src/config/db.js?wrong-dialect-test'), /PostgreSQL protocol/);

    process.env.DATABASE_URL = 'postgresql://user:password@localhost/drip?sslmode=prefer';
    await assert.rejects(import('../src/config/db.js?no-ssl-test'), /must require SSL/);
  } finally {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  }
});
