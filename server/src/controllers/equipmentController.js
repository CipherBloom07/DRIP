import { Op } from 'sequelize';
import { scopedWhere,assertEquipment,assertScheme } from '../utils/geographicScope.js';
import {
  District, Equipment, EquipmentService, Province, Scheme, sequelize,
} from '../models/index.js';
import { logAction } from '../utils/audit.js';

const TYPES = ['Pump', 'Motor', 'Canal', 'Pipe', 'Gate', 'Other'];
const CONDITIONS = ['Good', 'Fair', 'Poor'];
const EQUIPMENT_FIELDS = {
  scheme_id: ['schemeId', 'scheme_id'],
  type: ['type'],
  name: ['name'],
  power_source: ['powerSource', 'power_source'],
  condition: ['condition'],
  installation_date: ['installationDate', 'installation_date'],
  notes: ['notes'],
};

function requestError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function parseId(value, label) {
  const id = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isSafeInteger(id) || id < 1) {
    throw requestError(`${label} must be a positive whole number`);
  }
  return id;
}

function readObject(body, acceptedKeys) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw requestError('A JSON object is required');
  }
  for (const key of Object.keys(body)) {
    if (!acceptedKeys.has(key)) throw requestError(`Field "${key}" is not editable`);
  }
}

function readEquipmentInput(body) {
  const acceptedKeys = new Set(Object.values(EQUIPMENT_FIELDS).flat());
  readObject(body, acceptedKeys);

  const input = {};
  for (const [field, aliases] of Object.entries(EQUIPMENT_FIELDS)) {
    const supplied = aliases.filter(alias => Object.hasOwn(body, alias));
    if (supplied.length > 1) throw requestError(`Provide only one value for ${field}`);
    if (supplied.length === 1) input[field] = body[supplied[0]];
  }
  return input;
}

function validDate(value, label, { required = false, noFuture = false } = {}) {
  if (value === null || value === '') {
    if (required) throw requestError(`${label} is required`);
    return null;
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw requestError(`${label} must be a valid date in YYYY-MM-DD format`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw requestError(`${label} must be a valid date in YYYY-MM-DD format`);
  }
  if (noFuture && value > new Date().toISOString().slice(0, 10)) {
    throw requestError(`${label} cannot be in the future`);
  }
  return value;
}

function optionalText(value, label, maxLength) {
  if (value === null) return null;
  if (typeof value !== 'string') throw requestError(`${label} must be text`);
  const normalized = value.trim();
  if (normalized.length > maxLength) {
    throw requestError(`${label} must be at most ${maxLength} characters`);
  }
  return normalized || null;
}

function validateEquipment(input, { creating = false } = {}) {
  const changes = {};

  if (Object.hasOwn(input, 'scheme_id')) {
    changes.scheme_id = parseId(input.scheme_id, 'Scheme');
  } else if (creating) {
    throw requestError('Scheme is required');
  }

  if (Object.hasOwn(input, 'type')) {
    if (!TYPES.includes(input.type)) throw requestError(`Type must be one of: ${TYPES.join(', ')}`);
    changes.type = input.type;
  } else if (creating) {
    throw requestError('Equipment type is required');
  }

  if (Object.hasOwn(input, 'name')) {
    if (typeof input.name !== 'string' || input.name.trim().length < 2 || input.name.trim().length > 150) {
      throw requestError('Equipment name must be between 2 and 150 characters');
    }
    changes.name = input.name.trim();
  } else if (creating) {
    throw requestError('Equipment name is required');
  }

  if (Object.hasOwn(input, 'power_source')) {
    changes.power_source = optionalText(input.power_source, 'Power source', 100);
  }

  if (Object.hasOwn(input, 'condition')) {
    if (!CONDITIONS.includes(input.condition)) {
      throw requestError(`Condition must be one of: ${CONDITIONS.join(', ')}`);
    }
    changes.condition = input.condition;
  } else if (creating) {
    changes.condition = 'Good';
  }

  if (Object.hasOwn(input, 'installation_date')) {
    changes.installation_date = validDate(input.installation_date, 'Installation date');
  }

  if (Object.hasOwn(input, 'notes')) {
    changes.notes = optionalText(input.notes, 'Notes', 5000);
  }

  return changes;
}

function parsePage(value, label, defaultValue, maximum) {
  if (value === undefined) return defaultValue;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw requestError(`${label} must be between 1 and ${maximum}`);
  }
  return parsed;
}

function optionalFilterId(value, label) {
  if (value === undefined || value === '') return undefined;
  return parseId(value, label);
}

function equipmentInclude() {
  return [{
    model: Scheme,
    attributes: ['id', 'name', 'district_id'],
    include: [{
      model: District,
      attributes: ['id', 'name', 'province_id'],
      include: [{ model: Province, attributes: ['id', 'name'] }],
    }],
  }];
}

function publicEquipment(equipment) {
  const scheme = equipment.Scheme;
  const district = scheme?.District;
  const province = district?.Province;
  return {
    id: equipment.id,
    schemeId: equipment.scheme_id,
    scheme: scheme ? {
      id: scheme.id,
      name: scheme.name,
      district: district ? {
        id: district.id,
        name: district.name,
        province: province ? { id: province.id, name: province.name } : null,
      } : null,
    } : null,
    type: equipment.type,
    name: equipment.name,
    powerSource: equipment.power_source,
    condition: equipment.condition,
    installationDate: equipment.installation_date,
    notes: equipment.notes,
    createdAt: equipment.createdAt,
    updatedAt: equipment.updatedAt,
  };
}

function publicService(service) {
  return {
    id: service.id,
    equipmentId: service.equipment_id,
    serviceDate: service.service_date,
    description: service.description,
    performedBy: service.performed_by,
  };
}

function queryString(value, label, maximum) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.trim().length > maximum) {
    throw requestError(`${label} must be at most ${maximum} characters`);
  }
  return value.trim();
}

export async function listEquipment(req, res) {
  const q = queryString(req.query.q, 'Search text', 150);
  const schemeId = optionalFilterId(req.query.schemeId ?? req.query.scheme_id, 'Scheme');
  const type = queryString(req.query.type, 'Type', 20);
  const condition = queryString(req.query.condition, 'Condition', 20);
  const page = parsePage(req.query.page, 'Page', 1, 100000);
  const pageSize = parsePage(req.query.pageSize, 'Page size', 25, 100);
  if (type && !TYPES.includes(type)) throw requestError('Unknown equipment type');
  if (condition && !CONDITIONS.includes(condition)) throw requestError('Unknown equipment condition');

  const where = {};
  if (schemeId !== undefined) where.scheme_id = schemeId;
  if (type) where.type = type;
  if (condition) where.condition = condition;
  if (q) {
    const matcher = sequelize.getDialect() === 'postgres' ? Op.iLike : Op.like;
    where[Op.or] = [
      { name: { [matcher]: `%${q}%` } },
      { power_source: { [matcher]: `%${q}%` } },
    ];
  }

  const result = await Equipment.findAndCountAll({
    where:await scopedWhere(req.user,where),
    include: equipmentInclude(),
    order: [['name', 'ASC'], ['id', 'ASC']],
    limit: pageSize,
    offset: (page - 1) * pageSize,
    distinct: true,
  });
  return res.json({
    equipment: result.rows.map(publicEquipment),
    pagination: {
      page,
      pageSize,
      totalItems: result.count,
      totalPages: Math.ceil(result.count / pageSize),
    },
  });
}

export async function getEquipment(req, res) {
  const id = parseId(req.params.id, 'Equipment ID');
  await assertEquipment(req.user,id);
  const equipment = await Equipment.findByPk(id, { include: equipmentInclude() });
  if (!equipment) throw requestError('Equipment not found', 404);
  const services = await EquipmentService.findAll({
    where: { equipment_id: id },
    order: [['service_date', 'DESC'], ['id', 'DESC']],
  });
  return res.json({
    equipment: publicEquipment(equipment),
    services: services.map(publicService),
  });
}

export async function createEquipment(req, res) {
  const changes = validateEquipment(readEquipmentInput(req.body), { creating: true });
  const equipment = await sequelize.transaction(async transaction => {
    const scheme = await assertScheme(req.user,changes.scheme_id,transaction);
    if (!scheme) throw requestError('The selected scheme does not exist');
    const created = await Equipment.create(changes, { transaction });
    await logAction({
      userId: req.user.id,
      entity: 'Equipment',
      entityId: created.id,
      action: 'create',
      after: changes,
      ip: req.ip,
      transaction,
    });
    return Equipment.findByPk(created.id, {
      include: equipmentInclude(),
      transaction,
    });
  });
  return res.status(201).json({ equipment: publicEquipment(equipment) });
}

export async function updateEquipment(req, res) {
  const id = parseId(req.params.id, 'Equipment ID');
  const input = readEquipmentInput(req.body);
  if (!Object.keys(input).length) throw requestError('Provide at least one editable equipment field');

  const equipment = await sequelize.transaction(async transaction => {
    const existing = await Equipment.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!existing) return null;
    await assertScheme(req.user,existing.scheme_id,transaction);
    const changes = validateEquipment(input);
    if(changes.scheme_id!==undefined&&Number(changes.scheme_id)!==Number(existing.scheme_id))throw requestError('Equipment transfer requires a separate reconciliation workflow',409);
    if (changes.scheme_id !== undefined && !(await Scheme.findByPk(changes.scheme_id, { transaction }))) {
      throw requestError('The selected scheme does not exist');
    }
    const before = existing.toJSON();
    await existing.update(changes, { transaction });
    await logAction({
      userId: req.user.id,
      entity: 'Equipment',
      entityId: existing.id,
      action: 'update',
      before,
      after: changes,
      ip: req.ip,
      transaction,
    });
    return Equipment.findByPk(existing.id, {
      include: equipmentInclude(),
      transaction,
    });
  });
  if (!equipment) throw requestError('Equipment not found', 404);
  return res.json({ equipment: publicEquipment(equipment) });
}

function readServiceInput(body) {
  readObject(body, new Set(['serviceDate', 'service_date', 'description']));
  if (Object.hasOwn(body, 'serviceDate') && Object.hasOwn(body, 'service_date')) {
    throw requestError('Provide only one service date');
  }
  const serviceDate = body.serviceDate ?? body.service_date;
  const date = validDate(serviceDate, 'Service date', { required: true, noFuture: true });
  if (typeof body.description !== 'string' || body.description.trim().length < 3 || body.description.trim().length > 2000) {
    throw requestError('Service description must be between 3 and 2000 characters');
  }
  return { service_date: date, description: body.description.trim() };
}

export async function listServices(req, res) {
  const id = parseId(req.params.id, 'Equipment ID');
  await assertEquipment(req.user,id);
  if (!(await Equipment.findByPk(id, { attributes: ['id'] }))) {
    throw requestError('Equipment not found', 404);
  }
  const services = await EquipmentService.findAll({
    where: { equipment_id: id },
    order: [['service_date', 'DESC'], ['id', 'DESC']],
  });
  return res.json({ services: services.map(publicService) });
}

export async function addService(req, res) {
  const id = parseId(req.params.id, 'Equipment ID');
  const changes = readServiceInput(req.body);
  const service = await sequelize.transaction(async transaction => {
    if (!(await Equipment.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE }))) return null;
    await assertEquipment(req.user,id,transaction);
    const created = await EquipmentService.create({
      ...changes,
      equipment_id: id,
      performed_by: req.user.fullName,
    }, { transaction });
    await logAction({
      userId: req.user.id,
      entity: 'EquipmentService',
      entityId: created.id,
      action: 'create',
      after: { ...changes, equipment_id: id, performed_by: req.user.fullName },
      ip: req.ip,
      transaction,
    });
    return created;
  });
  if (!service) throw requestError('Equipment not found', 404);
  return res.status(201).json({ service: publicService(service) });
}
