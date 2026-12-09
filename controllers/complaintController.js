const { randomUUID } = require('crypto');
const { Complaint, asApiComplaint } = require('../utils/complaintStorage');

const VALID_STATUSES = ['Pending', 'In Progress', 'Resolved'];
const REQUIRED_FIELDS = ['studentName', 'roomNumber', 'category', 'description'];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validateId(id, res) {
  if (!UUID_PATTERN.test(id)) {
    res.status(400).json({ message: 'Complaint ID must be a valid UUID.' });
    return false;
  }
  return true;
}

function validateComplaint(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Request body must be a JSON object.';
  const missing = REQUIRED_FIELDS.filter((field) => body[field] === undefined);
  if (missing.length) return `Missing required field(s): ${missing.join(', ')}.`;
  for (const field of REQUIRED_FIELDS) {
    if (typeof body[field] !== 'string' || body[field].trim() === '') return `${field} must be a non-empty string.`;
  }
  if (body.status !== undefined && !VALID_STATUSES.includes(body.status)) {
    return `status must be one of: ${VALID_STATUSES.join(', ')}.`;
  }
  return null;
}

async function createComplaint(req, res, next) {
  try {
    const error = validateComplaint(req.body);
    if (error) return res.status(400).json({ message: error });
    const complaint = await Complaint.create({
      id: randomUUID(),
      residentId: req.user._id,
      studentName: req.body.studentName.trim(),
      roomNumber: req.body.roomNumber.trim(),
      category: req.body.category.trim(),
      description: req.body.description.trim(),
      status: req.body.status || 'Pending',
    });
    res.status(201).json(asApiComplaint(complaint));
  } catch (error) { next(error); }
}

async function getComplaints(req, res, next) {
  try {
    const complaints = await Complaint.find({ residentId: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json(complaints.map(asApiComplaint));
  } catch (error) { next(error); }
}

async function getComplaintById(req, res, next) {
  try {
    if (!validateId(req.params.id, res)) return;
    const complaint = await Complaint.findOne({ id: req.params.id, residentId: req.user._id });
    if (!complaint) return res.status(404).json({ message: 'Complaint not found.' });
    res.json(asApiComplaint(complaint));
  } catch (error) { next(error); }
}

async function updateComplaint(req, res, next) {
  try {
    if (!validateId(req.params.id, res)) return;
    const error = validateComplaint(req.body);
    if (error) return res.status(400).json({ message: error });
    const complaint = await Complaint.findOneAndUpdate({ id: req.params.id, residentId: req.user._id }, {
      studentName: req.body.studentName.trim(),
      roomNumber: req.body.roomNumber.trim(),
      category: req.body.category.trim(),
      description: req.body.description.trim(),
      ...(req.body.status ? { status: req.body.status } : {}),
    }, { new: true, runValidators: true });
    if (!complaint) return res.status(404).json({ message: 'Complaint not found.' });
    res.json(asApiComplaint(complaint));
  } catch (error) { next(error); }
}

async function updateComplaintStatus(req, res, next) {
  try {
    if (!validateId(req.params.id, res)) return;
    const { status } = req.body || {};
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: `status must be one of: ${VALID_STATUSES.join(', ')}.` });
    }
    const complaint = await Complaint.findOneAndUpdate({ id: req.params.id, residentId: req.user._id }, { status }, { new: true, runValidators: true });
    if (!complaint) return res.status(404).json({ message: 'Complaint not found.' });
    res.json(asApiComplaint(complaint));
  } catch (error) { next(error); }
}

async function deleteComplaint(req, res, next) {
  try {
    if (!validateId(req.params.id, res)) return;
    const complaint = await Complaint.findOneAndDelete({ id: req.params.id, residentId: req.user._id });
    if (!complaint) return res.status(404).json({ message: 'Complaint not found.' });
    res.json(asApiComplaint(complaint));
  } catch (error) { next(error); }
}

module.exports = { createComplaint, getComplaints, getComplaintById, updateComplaint, updateComplaintStatus, deleteComplaint };
