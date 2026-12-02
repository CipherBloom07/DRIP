import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

dotenv.config();

const databaseUrl = process.env.DATABASE_URL?.trim();
let resolvedDatabaseUrl = databaseUrl;
const dialect = databaseUrl ? 'postgres' : (process.env.DB_DIALECT || 'postgres').toLowerCase();
if (!['postgres', 'mysql'].includes(dialect)) {
  throw new Error('DB_DIALECT must be either postgres or mysql');
}
const options = {
    dialect,
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
    pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
    define: { timestamps: true, underscored: true },
};

if (databaseUrl) {
  const parsedUrl = new URL(databaseUrl);
  if (!['postgres:', 'postgresql:'].includes(parsedUrl.protocol)) {
    throw new Error('DATABASE_URL must use the PostgreSQL protocol');
  }
  const sslMode = parsedUrl.searchParams.get('sslmode');
  if (!['require', 'verify-ca', 'verify-full'].includes(sslMode)) {
    throw new Error('DATABASE_URL must require SSL; use the secure connection string from your provider');
  }
  if (sslMode !== 'verify-full') {
    parsedUrl.searchParams.set('sslmode', 'verify-full');
  }
  resolvedDatabaseUrl = parsedUrl.toString();
}

const sequelize = resolvedDatabaseUrl
  ? new Sequelize(resolvedDatabaseUrl, options)
  : new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, {
      ...options,
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || (dialect === 'mysql' ? 3306 : 5432)),
    });

export default sequelize;