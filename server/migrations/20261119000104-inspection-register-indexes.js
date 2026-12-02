async function ensureIndex(queryInterface, table, name, fields, transaction) {
  const indexes = await queryInterface.showIndex(table, { transaction });
  if (!indexes.some(index => index.name === name)) {
    await queryInterface.addIndex(table, fields, { name, transaction });
  }
}

export async function up(queryInterface, DataTypes, transaction) {
  await ensureIndex(queryInterface, 'inspections', 'inspections_scheme_date_idx', ['scheme_id', 'inspection_date'], transaction);
  await ensureIndex(queryInterface, 'inspections', 'inspections_condition_idx', ['overall_condition'], transaction);
  await ensureIndex(queryInterface, 'inspection_items', 'inspection_items_inspection_idx', ['inspection_id'], transaction);
  await ensureIndex(queryInterface, 'photos', 'photos_inspection_idx', ['inspection_id'], transaction);
}

export async function down(queryInterface, DataTypes, transaction) {
  const indexes = [
    ['photos', 'photos_inspection_idx'],
    ['inspection_items', 'inspection_items_inspection_idx'],
    ['inspections', 'inspections_condition_idx'],
    ['inspections', 'inspections_scheme_date_idx'],
  ];
  for (const [table, name] of indexes) {
    const existing = await queryInterface.showIndex(table, { transaction });
    if (existing.some(index => index.name === name)) {
      await queryInterface.removeIndex(table, name, { transaction });
    }
  }
}
