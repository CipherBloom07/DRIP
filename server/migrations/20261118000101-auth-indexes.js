async function ensureIndex(queryInterface, table, name, fields, transaction, unique = false) {
  const indexes = await queryInterface.showIndex(table, { transaction });
  if (!indexes.some(index => index.name === name)) {
    await queryInterface.addIndex(table, fields, { name, transaction, unique });
  }
}

export async function up(queryInterface, DataTypes, transaction) {
  await ensureIndex(queryInterface, 'districts', 'districts_province_name_unique', ['province_id', 'name'], transaction, true);
  await ensureIndex(queryInterface, 'users', 'users_role_id_idx', ['role_id'], transaction);
  await ensureIndex(queryInterface, 'users', 'users_province_district_idx', ['province_id', 'district_id'], transaction);
  await ensureIndex(queryInterface, 'refresh_tokens', 'refresh_tokens_user_expiry_idx', ['user_id', 'expires_at'], transaction);
  await ensureIndex(queryInterface, 'audit_logs', 'audit_logs_user_created_idx', ['user_id', 'created_at'], transaction);
  await ensureIndex(queryInterface, 'audit_logs', 'audit_logs_entity_idx', ['entity', 'entity_id'], transaction);
}
