async function ensureTable(queryInterface, name, columns, options, transaction) {
  if (!(await queryInterface.tableExists(name))) {
    await queryInterface.createTable(name, columns, { ...options, transaction });
  }
}

async function ensureColumn(queryInterface, table, column, definition, transaction) {
  const existing = await queryInterface.describeTable(table);
  if (!existing[column]) {
    await queryInterface.addColumn(table, column, definition, { transaction });
  }
}

export async function up(queryInterface, DataTypes, transaction, sequelize) {
  const timestamp = {
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  };

  await ensureTable(queryInterface, 'roles', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    description: { type: DataTypes.STRING(255), allowNull: true },
  }, {}, transaction);

  await ensureTable(queryInterface, 'provinces', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  }, {}, transaction);

  await ensureTable(queryInterface, 'districts', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    province_id: {
      type: DataTypes.INTEGER, allowNull: false,
      references: { model: 'provinces', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT',
    },
    name: { type: DataTypes.STRING(100), allowNull: false },
  }, {}, transaction);

  await ensureTable(queryInterface, 'users', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    username: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    email: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    password_hash: { type: DataTypes.STRING(255), allowNull: false },
    full_name: { type: DataTypes.STRING(100), allowNull: false },
    role_id: {
      type: DataTypes.INTEGER, allowNull: false,
      references: { model: 'roles', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT',
    },
    province_id: {
      type: DataTypes.INTEGER, allowNull: true,
      references: { model: 'provinces', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL',
    },
    district_id: {
      type: DataTypes.INTEGER, allowNull: true,
      references: { model: 'districts', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL',
    },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    failed_attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    locked_until: { type: DataTypes.DATE, allowNull: true },
    last_login_at: { type: DataTypes.DATE, allowNull: true },
    totp_secret: { type: DataTypes.STRING(255), allowNull: true },
    ...timestamp,
  }, {}, transaction);

  await ensureColumn(queryInterface, 'users', 'province_id', {
    type: DataTypes.INTEGER, allowNull: true,
    references: { model: 'provinces', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL',
  }, transaction);
  await ensureColumn(queryInterface, 'users', 'district_id', {
    type: DataTypes.INTEGER, allowNull: true,
    references: { model: 'districts', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL',
  }, transaction);
  await ensureColumn(queryInterface, 'users', 'last_login_at', {
    type: DataTypes.DATE, allowNull: true,
  }, transaction);

  await ensureTable(queryInterface, 'user_provinces', {
    user_id: {
      type: DataTypes.INTEGER, primaryKey: true,
      references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE',
    },
    province_id: {
      type: DataTypes.INTEGER, primaryKey: true,
      references: { model: 'provinces', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE',
    },
  }, {}, transaction);

  await ensureTable(queryInterface, 'refresh_tokens', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: {
      type: DataTypes.INTEGER, allowNull: false,
      references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE',
    },
    token_hash: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    revoked: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    ...timestamp,
  }, {}, transaction);

  await ensureTable(queryInterface, 'password_reset_tokens', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: {
      type: DataTypes.INTEGER, allowNull: false,
      references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE',
    },
    token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    consumed_at: { type: DataTypes.DATE, allowNull: true },
    ...timestamp,
  }, {}, transaction);

  await ensureTable(queryInterface, 'audit_logs', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: {
      type: DataTypes.INTEGER, allowNull: true,
      references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'SET NULL',
    },
    entity: { type: DataTypes.STRING(100), allowNull: false },
    entity_id: { type: DataTypes.INTEGER, allowNull: true },
    action: { type: DataTypes.STRING(50), allowNull: false },
    before_values: { type: DataTypes.JSON, allowNull: true },
    after_values: { type: DataTypes.JSON, allowNull: true },
    ip_address: { type: DataTypes.STRING(50), allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  }, {}, transaction);

  await sequelize.sync({ transaction });
}
