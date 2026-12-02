async function ensureIndex(queryInterface, table, name, fields, transaction) {
  const indexes = await queryInterface.showIndex(table, { transaction });
  if (!indexes.some(index => index.name === name)) {
    await queryInterface.addIndex(table, fields, { name, transaction });
  }
}

export async function up(queryInterface, DataTypes, transaction) {
  await ensureIndex(queryInterface, 'equipment', 'equipment_scheme_name_idx', ['scheme_id', 'name'], transaction);
  await ensureIndex(queryInterface, 'equipment', 'equipment_type_condition_idx', ['type', 'condition'], transaction);
  await ensureIndex(queryInterface, 'equipment_services', 'equipment_services_equipment_date_idx', ['equipment_id', 'service_date'], transaction);
}

export async function down(queryInterface, DataTypes, transaction) {
  const indexes = [
    ['equipment_services', 'equipment_services_equipment_date_idx'],
    ['equipment', 'equipment_type_condition_idx'],
    ['equipment', 'equipment_scheme_name_idx'],
  ];
  for (const [table, name] of indexes) {
    const existing = await queryInterface.showIndex(table, { transaction });
    if (existing.some(index => index.name === name)) {
      await queryInterface.removeIndex(table, name, { transaction });
    }
  }
}
