import { Op, fn, col, literal } from 'sequelize';
import { Scheme, Fault, MaintenanceTask, District, Province } from '../models/index.js';

export async function getStats(req, res) {
  const totalSchemes = await Scheme.count();
  const functional = await Scheme.count({ where: { status: 'Functional' } });
  const pctFunctional = totalSchemes ? Math.round((functional / totalSchemes) * 100) : 0;

  const openFaults = await Fault.findAll({
    where: { status: { [Op.notIn]: ['Closed'] } },
    attributes: ['priority', [fn('COUNT', col('id')), 'count']],
    group: ['priority'],
  });
  const faultsByPriority = { Low: 0, Medium: 0, High: 0, Critical: 0 };
  openFaults.forEach(f => { faultsByPriority[f.priority] = parseInt(f.dataValues.count, 10); });

  const resolved = await Fault.findAll({
    where: { status: ['Resolved', 'Closed'], resolved_date: { [Op.not]: null } },
    attributes: ['reported_date', 'resolved_date'],
  });
  let avgRepairDays = 0;
  if (resolved.length) {
    const days = resolved.map(f => Math.ceil((new Date(f.resolved_date) - new Date(f.reported_date)) / 86400000));
    avgRepairDays = Math.round(days.reduce((a, b) => a + b, 0) / days.length);
  }

  const overdueMaintenance = await MaintenanceTask.count({ where: { status: 'Overdue' } });

  const recurring = await Fault.findAll({
    attributes: ['scheme_id', [fn('COUNT', col('id')), 'cnt']],
    group: ['scheme_id'],
    having: literal('cnt >= 3'),
  });

  const provinceStats = await Scheme.findAll({
    attributes: [[fn('COUNT', col('Scheme.id')), 'count'], 'status'],
    include: [{ model: District, include: [Province], attributes: [] }],
    group: ['District.Province.id', 'status'],
    raw: true,
  });

  res.json({
    totalSchemes, functional, pctFunctional,
    openFaults: faultsByPriority,
    totalOpenFaults: Object.values(faultsByPriority).reduce((a, b) => a + b, 0),
    avgRepairDays,
    overdueMaintenance,
    recurringFaultSchemes: recurring.length,
    provinceStats,
  });
}

export async function getMapData(req, res) {
  const schemes = await Scheme.findAll({
    attributes: ['id', 'name', 'gps_lat', 'gps_lng', 'status', 'hectares'],
    include: [{ model: District, attributes: ['name'], include: [{ model: Province, attributes: ['name'] }] }],
    where: { gps_lat: { [Op.not]: null } },
  });
  res.json(schemes);
}