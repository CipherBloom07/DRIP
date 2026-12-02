import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DataTypes, QueryTypes } from 'sequelize';
import { sequelize } from '../src/models/index.js';

dotenv.config();

const migrationDirectory = path.dirname(fileURLToPath(import.meta.url));

export async function runMigrations() {
  const queryInterface = sequelize.getQueryInterface();
  if (!(await queryInterface.tableExists('schema_migrations'))) {
    await queryInterface.createTable('schema_migrations', {
      name: { type: DataTypes.STRING(255), primaryKey: true },
      applied_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    });
  }

  const { readdir } = await import('node:fs/promises');
  const files = (await readdir(migrationDirectory))
    .filter(file => /^\d+.*\.js$/.test(file))
    .sort();

  for (const name of files) {
    const applied = await sequelize.query(
      'SELECT name FROM schema_migrations WHERE name = :name',
      { replacements: { name }, type: QueryTypes.SELECT }
    );
    if (applied.length > 0) continue;

    const migration = await import(pathToFileURL(path.join(migrationDirectory, name)));
    await sequelize.transaction(async transaction => {
      await migration.up(queryInterface, DataTypes, transaction, sequelize);
      await queryInterface.bulkInsert('schema_migrations', [{ name }], { transaction });
    });
    console.log(`Applied migration ${name}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runMigrations()
    .catch(error => {
      console.error('Database migration failed:', error.message);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}
