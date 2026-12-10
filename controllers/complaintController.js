const { randomUUID } = require('crypto');
const {
  Complaint,
  asApiComplaint,
} = require('../utils/complaintStorage');

const VALID_STATUSES = ['Pending', 'In Progress', 'Resolved'];

const REQUIRED_FIELDS = [
  'studentName',
  'roomNumber',
  'category',
  'description',
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validateId(id, res) {
  if (!UUID_PATTERN.test(id)) {
    res.status(400).json({
      message: 'Complaint ID must be a valid UUID.',
    });

    return false;
  }

  return true;
}

function validateDetails(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object.';
  }

  const fields = partial
    ? REQUIRED_FIELDS.filter((field) => body[field] !== undefined)
    : REQUIRED_FIELDS;

  if (!partial) {
    const missing = REQUIRED_FIELDS.filter(
      (field) => body[field] === undefined
    );

    if (missing.length) {
      return `Missing required field(s): ${missing.join(', ')}.`;
    }
  } else if (
    !fields.some((field) =>
      ['roomNumber', 'category', 'description'].includes(field)
    )
  ) {
    return 'Provide at least one complaint detail to update.';
  }

  for (const field of fields) {
    if (
      typeof body[field] !== 'string' ||
      !body[field].trim()
    ) {
      return `${field} must be a non-empty string.`;
    }

    const max =
      field === 'description'
        ? 1000
        : field === 'studentName'
          ? 80
          : 100;

    if (body[field].trim().length > max) {
      return `${field} must be ${max} characters or fewer.`;
    }
  }

  return null;
}

function ownerFilter(req, id) {
  if (req.user.role === 'admin') {
    return { id };
  }

  return {
    id,
    residentId: req.user._id,
  };
}

// STUDENT: Create a complaint.
async function createComplaint(req, res, next) {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({
        message: 'Only students can submit complaints.',
      });
    }

    if (req.body?.status !== undefined) {
      return res.status(403).json({
        message: 'Students cannot set complaint status.',
      });
    }

    const createBody = {
      ...req.body,
      studentName: req.user.name,
    };

    const error = validateDetails(createBody);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const complaint = await Complaint.create({
      id: randomUUID(),
      residentId: req.user._id,
      studentName: req.user.name,
      roomNumber: req.body.roomNumber.trim(),
      category: req.body.category.trim(),
      description: req.body.description.trim(),
      status: 'Pending',
      replies: [],
    });

    res.status(201).json(asApiComplaint(complaint));
  } catch (error) {
    next(error);
  }
}

// STUDENT: Own complaints only.
// ADMIN: Complaints from all students.
async function getComplaints(req, res, next) {
  try {
    const query =
      req.user.role === 'admin'
        ? {}
        : { residentId: req.user._id };

    const items = await Complaint.find(query)
      .sort({ createdAt: -1 })
      .lean();

    res.json(items.map(asApiComplaint));
  } catch (error) {
    next(error);
  }
}

async function getComplaintById(req, res, next) {
  try {
    if (!validateId(req.params.id, res)) return;

    const item = await Complaint.findOne(
      ownerFilter(req, req.params.id)
    );

    if (!item) {
      return res.status(404).json({
        message: 'Complaint not found.',
      });
    }

    res.json(asApiComplaint(item));
  } catch (error) {
    next(error);
  }
}

// STUDENT: Edit complaint details, never status.
async function updateComplaint(req, res, next) {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({
        message: 'Only students can edit complaint details.',
      });
    }

    if (!validateId(req.params.id, res)) return;

    if (
      req.body?.status !== undefined ||
      req.body?.replies !== undefined ||
      req.body?.residentId !== undefined
    ) {
      return res.status(403).json({
        message: 'You cannot change complaint status or ownership.',
      });
    }

    const error = validateDetails(req.body, true);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const updates = {};

    for (const field of REQUIRED_FIELDS) {
      if (req.body[field] !== undefined && field !== 'studentName') {
        updates[field] = req.body[field].trim();
      }
    }

    const item = await Complaint.findOneAndUpdate(
      {
        id: req.params.id,
        residentId: req.user._id,
      },
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!item) {
      return res.status(404).json({
        message: 'Complaint not found.',
      });
    }

    res.json(asApiComplaint(item));
  } catch (error) {
    next(error);
  }
}

// ADMIN ONLY: Update status.
async function updateComplaintStatus(req, res, next) {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Only admins can update complaint statuses.',
      });
    }

    if (!validateId(req.params.id, res)) return;

    const { status } = req.body || {};

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `status must be one of: ${VALID_STATUSES.join(', ')}.`,
      });
    }

    const item = await Complaint.findOneAndUpdate(
      { id: req.params.id },
      { $set: { status } },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!item) {
      return res.status(404).json({
        message: 'Complaint not found.',
      });
    }

    res.json(asApiComplaint(item));
  } catch (error) {
    next(error);
  }
}

// STUDENT: Delete own complaint.
// ADMIN: Delete any complaint.
async function deleteComplaint(req, res, next) {
  try {
    if (!validateId(req.params.id, res)) return;

    const item = await Complaint.findOneAndDelete(
      ownerFilter(req, req.params.id)
    );

    if (!item) {
      return res.status(404).json({
        message: 'Complaint not found.',
      });
    }

    res.json({
      message: 'Complaint deleted.',
      id: item.id,
    });
  } catch (error) {
    next(error);
  }
}

// ADMIN ONLY: Add a reply.
async function addReply(req, res, next) {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Only admins can reply to complaints.',
      });
    }

    if (!validateId(req.params.id, res)) return;

    const message = req.body?.message;

    if (
      typeof message !== 'string' ||
      !message.trim() ||
      message.trim().length > 1000
    ) {
      return res.status(400).json({
        message: 'Reply must contain 1 to 1000 characters.',
      });
    }

    const item = await Complaint.findOneAndUpdate(
      { id: req.params.id },
      {
        $push: {
          replies: {
            message: message.trim(),
            adminName: req.user.name,
            createdAt: new Date(),
          },
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!item) {
      return res.status(404).json({
        message: 'Complaint not found.',
      });
    }

    res.status(201).json(asApiComplaint(item));
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createComplaint,
  getComplaints,
  getComplaintById,
  updateComplaint,
  updateComplaintStatus,
  deleteComplaint,
  addReply,
};