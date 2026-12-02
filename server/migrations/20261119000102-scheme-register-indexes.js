async function ensureIndex(queryInterface, table, name, fields, transaction) {
  const indexes = await queryInterface.showIndex(table, { transaction });
  if (!indexes.some(index => index.name === name)) {
    await queryInterface.addIndex(table, fields, { name, transaction });
  }
}

export async function up(queryInterface, DataTypes, transaction) {
  await ensureIndex(queryInterface, 'schemes', 'schemes_status_district_idx', ['status', 'district_id'], transaction);
  await ensureIndex(queryInterface, 'schemes', 'schemes_name_idx', ['name'], transaction);
}
