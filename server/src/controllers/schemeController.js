import { Op } from 'sequelize';
import { intersectScope,assertDistrict } from '../utils/geographicScope.js';
import { validateMeasurements } from '../utils/schemeMeasurements.js';
import {
  AuditLog, District, Equipment, Fault, Inspection, Province, Scheme, sequelize,
} from '../models/index.js';

const STATUSES = ['Functional', 'Partially functional', 'Non-functional'];
const OPTIONAL_TEXT_FIELDS = {
  irrigation_method:{column:'irrigation_method',label:'Irrigation method',maxLength:100},
  power_source:{column:'power_source',label:'Power source',maxLength:100},
  measurement_source:{column:'measurement_source',label:'Measurement source',maxLength:255},
  ward: { column: 'ward', label: 'Ward', maxLength: 50 },
  water_source: { column: 'water_source', label: 'Water source', maxLength: 100 },
};
const FIELD_ALIASES = {
  equipped_ha:['equippedHa'], functional_ha:['functionalHa'], irrigation_method:['irrigationMethod'], power_source:['powerSource'], measurement_source:['measurementSource'], measured_on:['measuredOn'],
  name: ['name'],
  district_id: ['districtId', 'district_id'],
  ward: ['ward'],
  gps_lat: ['gpsLat', 'gps_lat'],
  gps_lng: ['gpsLng', 'gps_lng'],
  hectares: ['hectares'],
  farmer_count: ['farmerCount', 'farmer_count'],
  plot_count: ['plotCount', 'plot_count'],
  water_source: ['waterSource', 'water_source'],
  year_established: ['yearEstablished', 'year_established'],
  status: ['status'],
};

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function notFoundError() {
  const error = new Error('Scheme not found');
  error.status = 404;
  return error;
}

function positiveInteger(value, label) {
  const parsed = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw validationError(`${label} must be a positive whole number`);
  }
  return parsed;
}

function optionalNumber(value, label, { min, max, integer = false } = {}) {
  if (value === null || value === '') return null;
  const parsed = typeof value === 'string' ? Number(value) : value;
  if (
    typeof parsed !== 'number' ||
    !Number.isFinite(parsed) ||
    (integer && !Number.isInteger(parsed)) ||
    (min !== undefined && parsed < min) ||
    (max !== undefined && parsed > max)
  ) {
    throw validationError(`${label} must be a valid${integer ? ' whole' : ''} number between ${min} and ${max}`);
  }
  return parsed;
}

function readInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('A JSON object is required');
  }

  const input = {};
  const acceptedKeys = new Set(Object.values(FIELD_ALIASES).flat());
  for (const key of Object.keys(body)) {
    if (!acceptedKeys.has(key)) throw validationError(`Field "${key}" is not editable`);
  }
  for (const [column, aliases] of Object.entries(FIELD_ALIASES)) {
    const alias = aliases.find(key => Object.hasOwn(body, key));
    if (alias) input[column] = body[alias];
  }
  return input;
}

function validateSchemeInput(input, { creating = false, current = {} } = {}) {
  const changes = {};
  const effective = { ...current };

  if (Object.hasOwn(input, 'name')) {
    if (typeof input.name !== 'string' || input.name.trim().length < 2 || input.name.trim().length > 150) {
      throw validationError('Scheme name must be between 2 and 150 characters');
    }
    changes.name = input.name.trim();
  } else if (creating) {
    throw validationError('Scheme name is required');
  }

  if (Object.hasOwn(input, 'district_id')) {
    changes.district_id = positiveInteger(input.district_id, 'District');
  } else if (creating) {
    throw validationError('District is required');
  }

  for (const [field, { column, label, maxLength }] of Object.entries(OPTIONAL_TEXT_FIELDS)) {
    if (Object.hasOwn(input, field)) {
      const value = input[field];
      if (value !== null && typeof value !== 'string') throw validationError(`${label} must be text`);
      const normalized = value == null ? null : value.trim();
      if (normalized && normalized.length > maxLength) {
        throw validationError(`${label} must be at most ${maxLength} characters`);
      }
      changes[column] = normalized || null;
    }
  }

  const numberFields = [
    ['equipped_ha','Equipped hectares',{min:0,max:99999999.99}],
    ['functional_ha','Functional hectares',{min:0,max:99999999.99}],
    ['gps_lat', 'Latitude', { min: -90, max: 90 }],
    ['gps_lng', 'Longitude', { min: -180, max: 180 }],
    ['hectares', 'Hectares', { min: 0, max: 99999999.99 }],
    ['farmer_count', 'Farmer count', { min: 0, max: 2147483647, integer: true }],
    ['plot_count', 'Plot count', { min: 0, max: 2147483647, integer: true }],
    ['year_established', 'Year established', { min: 1800, max: new Date().getFullYear(), integer: true }],
  ];
  for (const [field, label, constraints] of numberFields) {
    if (Object.hasOwn(input, field)) changes[field] = optionalNumber(input[field], label, constraints);
  }

  if (Object.hasOwn(input, 'status')) {
    if (!STATUSES.includes(input.status)) {
      throw validationError(`Status must be one of: ${STATUSES.join(', ')}`);
    }
    changes.status = input.status;
  } else if (creating) {
    changes.status = 'Functional';
  }

  if(Object.hasOwn(input,'measured_on')) changes.measured_on=input.measured_on===''?null:input.measured_on;
  if(changes.measured_on!==undefined && changes.measured_on!==null && (typeof changes.measured_on!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(changes.measured_on)||!Number.isFinite(Date.parse(changes.measured_on))||new Date(changes.measured_on).toISOString().slice(0,10)!==changes.measured_on||changes.measured_on>new Date().toISOString().slice(0,10)))throw validationError('Invalid measurement date');
  Object.assign(effective, changes);
  validateMeasurements(effective);
  if ((effective.gps_lat == null) !== (effective.gps_lng == null)) {
    throw validationError('Latitude and longitude must be provided together');
  }

  return changes;
}

function validPageParameter(value, label, { defaultValue, maximum }) {
  if (value === undefined) return defaultValue;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw validationError(`${label} must be between 1 and ${maximum}`);
  }
  return parsed;
}

function schemeIncludes(provinceId,user) {
  return [{
    model: District,
    attributes: ['id', 'name', 'province_id'],
    required: true,
    where:intersectScope(user,provinceId!==undefined?{province_id:provinceId}:{}),
    include: [{ model: Province, attributes: ['id', 'name'] }],
  }];
}

function publicScheme(scheme) {
  return {
    id: scheme.id,
    name: scheme.name,
    districtId: scheme.district_id,
    district: scheme.District ? {
      id: scheme.District.id,
      name: scheme.District.name,
      provinceId: scheme.District.Province?.id ?? scheme.District.province_id,
      province: scheme.District.Province ? {
        id: scheme.District.Province.id,
        name: scheme.District.Province.name,
      } : null,
    } : null,
    ward: scheme.ward,
    gpsLat: scheme.gps_lat,
    gpsLng: scheme.gps_lng,
    hectares: scheme.hectares,
    equippedHa:scheme.equipped_ha,functionalHa:scheme.functional_ha,irrigationMethod:scheme.irrigation_method,powerSource:scheme.power_source,measurementSource:scheme.measurement_source,measuredOn:scheme.measured_on,
    farmerCount: scheme.farmer_count,
    plotCount: scheme.plot_count,
    waterSource: scheme.water_source,
    yearEstablished: scheme.year_established,
    status: scheme.status,
    createdAt: scheme.createdAt,
    updatedAt: scheme.updatedAt,
  };
}

function numericFilter(value, label) {
  if (value === undefined || value === '') return undefined;
  return positiveInteger(value, label);
}

export async function listSchemes(req, res) {
  const q = req.query.q;
  if (q !== undefined && (typeof q !== 'string' || q.trim().length > 150)) {
    throw validationError('Search text must be at most 150 characters');
  }
  const status = req.query.status;
  if (status && !STATUSES.includes(status)) throw validationError('Unknown scheme status');

  const provinceId = numericFilter(req.query.provinceId ?? req.query.province, 'Province');
  const districtId = numericFilter(req.query.districtId ?? req.query.district, 'District');
  const page = validPageParameter(req.query.page, 'Page', { defaultValue: 1, maximum: 100000 });
  const pageSize = validPageParameter(req.query.pageSize, 'Page size', { defaultValue: 25, maximum: 100 });
  const where = {};

  if (q?.trim()) {
    const matcher = sequelize.getDialect() === 'postgres' ? Op.iLike : Op.like;
    where.name = { [matcher]: `%${q.trim()}%` };
  }
  if (status) where.status = status;
  if (districtId !== undefined) where.district_id = districtId;

  const result = await Scheme.findAndCountAll({
    where,
    include: schemeIncludes(provinceId,req.user),
    order: [['name', 'ASC'], ['id', 'ASC']],
    limit: pageSize,
    offset: (page - 1) * pageSize,
    distinct: true,
  });
  const schemes = result.rows.map(publicScheme);
  return res.json({
    schemes,
    pagination: {
      page,
      pageSize,
      totalItems: result.count,
      totalPages: Math.ceil(result.count / pageSize),
    },
  });
}

export async function getScheme(req, res) {
  const id = positiveInteger(req.params.id, 'Scheme ID');
  const scheme = await Scheme.findByPk(id, {
    include: [
      ...schemeIncludes(undefined,req.user),
      { model: Equipment, attributes: ['id', 'name', 'type', 'condition'] },
      { model: Fault, attributes: ['id', 'priority', 'status', 'reported_date'] },
    ],
  });
  if (!scheme) return res.status(404).json({ error: 'Scheme not found' });
  const [equipmentCount, inspectionCount, faultCount] = await Promise.all([
    Equipment.count({ where: { scheme_id: id } }),
    Inspection.count({ where: { scheme_id: id } }),
    Fault.count({ where: { scheme_id: id } }),
  ]);
  return res.json({
    scheme: publicScheme(scheme),
    relatedRecords: { equipmentCount, inspectionCount, faultCount },
  });
}

export async function createScheme(req, res) {
  const changes = validateSchemeInput(readInput(req.body), { creating: true });
  if (!(await District.findByPk(changes.district_id))) {
    throw validationError('The selected district does not exist');
  }

  const scheme = await sequelize.transaction(async transaction => {
    await assertDistrict(req.user,changes.district_id,transaction);
    const created = await Scheme.create(changes, { transaction });
    await AuditLog.create({
      user_id: req.user.id,
      entity: 'Scheme',
      entity_id: created.id,
      action: 'create',
      after_values: changes,
      ip_address: req.ip,
    }, { transaction });
    return Scheme.findByPk(created.id, {
      include: schemeIncludes(undefined,req.user),
      transaction,
    });
  });
  return res.status(201).json({ scheme: publicScheme(scheme) });
}

export async function updateScheme(req, res) {
  const id = positiveInteger(req.params.id, 'Scheme ID');
  const input = readInput(req.body);
  if (!Object.keys(input).length) throw validationError('Provide at least one editable scheme field');

  const scheme = await sequelize.transaction(async transaction => {
    const existing = await Scheme.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!existing) return null;

    await assertDistrict(req.user,existing.district_id,transaction);
    const changes = validateSchemeInput(input, { current: existing.toJSON() });
    if (changes.district_id && !(await District.findByPk(changes.district_id, { transaction }))) {
      throw validationError('The selected district does not exist');
    }
    if(changes.district_id)await assertDistrict(req.user,changes.district_id,transaction);
    const before = existing.toJSON();
    await existing.update(changes, { transaction });
    await AuditLog.create({
      user_id: req.user.id,
      entity: 'Scheme',
      entity_id: existing.id,
      action: 'update',
      before_values: before,
      after_values: changes,
      ip_address: req.ip,
    }, { transaction });
    return Scheme.findByPk(existing.id, {
      include: schemeIncludes(undefined,req.user),
      transaction,
    });
  });
  if (!scheme) return res.status(404).json({ error: 'Scheme not found' });
  return res.json({ scheme: publicScheme(scheme) });
}

export async function deleteScheme(req, res) {
  const id = positiveInteger(req.params.id, 'Scheme ID');
  const deleted = await sequelize.transaction(async transaction => {
    const scheme = await Scheme.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!scheme) return null;

    await assertDistrict(req.user,scheme.district_id,transaction);
    const [equipmentCount, inspectionCount, faultCount] = await Promise.all([
      Equipment.count({ where: { scheme_id: id }, transaction }),
      Inspection.count({ where: { scheme_id: id }, transaction }),
      Fault.count({ where: { scheme_id: id }, transaction }),
    ]);
    if (equipmentCount || inspectionCount || faultCount) {
      const error = new Error('This scheme has related equipment, inspections, or faults and cannot be deleted');
      error.status = 409;
      throw error;
    }

    const before = scheme.toJSON();
    await AuditLog.create({
      user_id: req.user.id,
      entity: 'Scheme',
      entity_id: scheme.id,
      action: 'delete',
      before_values: before,
      ip_address: req.ip,
    }, { transaction });
    await scheme.destroy({ transaction });
    return true;
  });
  if (deleted === null) return res.status(404).json({ error: 'Scheme not found' });
  return res.json({ message: 'Scheme deleted' });
}
