import { Op } from 'sequelize';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Scheme, Fault, Equipment, District, Province, FaultPart } from '../models/index.js';

function monthRange(query) {
  const now = new Date();
  const month = query.month ? Number(query.month) - 1 : now.getMonth();
  const year = query.year ? Number(query.year) : now.getFullYear();
  if (!Number.isInteger(month) || month < 0 || month > 11 || !Number.isInteger(year) || year < 1900 || year > 9999) throw Object.assign(new Error('Invalid reporting period'), { status: 400 });
  const start = new Date(Date.UTC(year, month, 1));
  const end = new Date(Date.UTC(year, month + 1, 0));
  return { start: start.toISOString().slice(0,10), end: end.toISOString().slice(0,10), label: start.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }) };
}

export async function monthlyStatus(req, res) {

  const schemes = await Scheme.findAll({ include: [{ model: District, include: [Province] }] });
  const rows = schemes.map(s => [s.name, s.District?.Province?.name || '', s.District?.name || '', s.hectares, s.farmer_count, s.status]);
  const counts = { Functional: 0, 'Partially functional': 0, 'Non-functional': 0 };
  schemes.forEach(s => counts[s.status]++);
  return sendReport(res, req, 'Current Scheme Status Snapshot',
    ['Scheme', 'Province', 'District', 'Hectares', 'Farmers', 'Status'], rows,
    [['Summary', 'Count'], ...Object.entries(counts)]);
}

export async function faultRepairReport(req, res) {
  const { start, end, label } = monthRange(req.query);
  const faults = await Fault.findAll({ where: { reported_date: { [Op.between]: [start, end] } }, include: [Scheme, FaultPart] });
  const rows = faults.map(f => [f.id, f.Scheme?.name || '', f.priority, f.status, f.reported_date, f.resolved_date || '-', f.total_cost]);
  const summary = [
    ['Metric', 'Value'],
    ['Total faults', faults.length],
    ['Open', faults.filter(f => f.status !== 'Closed').length],
    ['Closed', faults.filter(f => f.status === 'Closed').length],
    ['Total cost', faults.reduce((s, f) => s + parseFloat(f.total_cost || 0), 0).toFixed(2)],
  ];
  return sendReport(res, req, `Fault & Repair Report - ${label}`,
    ['ID', 'Scheme', 'Priority', 'Status', 'Reported', 'Resolved', 'Cost (USD)'], rows, summary);
}

export async function equipmentConditionReport(req, res) {
  const items = await Equipment.findAll({ include: [Scheme] });
  const rows = items.map(e => [e.name, e.type, e.Scheme?.name || '', e.condition, e.installation_date || '-']);
  const counts = { Good: 0, Fair: 0, Poor: 0 };
  items.forEach(e => counts[e.condition]++);
  return sendReport(res, req, 'Equipment Condition Report',
    ['Name', 'Type', 'Scheme', 'Condition', 'Installed'], rows,
    [['Condition', 'Count'], ...Object.entries(counts)]);
}

function sendReport(res, req, title, headers, rows, summary) {
  const format = req.query.format || 'json';
  if (format === 'xlsx') {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([headers, ...rows]), 'Report');
    if (summary) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'Summary');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${title.replace(/ /g, '_')}.xlsx"`);
    return res.send(buf);
  }
  if (format === 'pdf') {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(title, 14, 15);
    autoTable(doc, { head: [headers], body: rows, startY: 22, styles: { fontSize: 8 } });
    if (summary) autoTable(doc, { head: [summary[0]], body: summary.slice(1), startY: doc.lastAutoTable.finalY + 10 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${title.replace(/ /g, '_')}.pdf"`);
    return res.send(Buffer.from(doc.output('arraybuffer')));
  }
  res.json({ title, headers, rows, summary });
}