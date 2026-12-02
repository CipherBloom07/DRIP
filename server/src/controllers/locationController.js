import { District, Province } from '../models/index.js';

export async function listProvinces(req, res) {
  const provinces = await Province.findAll({ attributes: ['id', 'name'], order: [['name', 'ASC']] });
  return res.json({ provinces });
}

export async function listDistricts(req, res) {
  const districts = await District.findAll({
    where: { province_id: req.params.provinceId },
    attributes: ['id', 'province_id', 'name'],
    order: [['name', 'ASC']],
  });
  return res.json({ districts });
}
