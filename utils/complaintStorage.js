const mongoose = require('mongoose');

const replySchema = new mongoose.Schema({
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000,
  },
  adminName: {
    type: String,
    required: true,
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
}, { _id: false });

const complaintSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  residentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  studentName: {
    type: String,
    required: true,
    trim: true,
  },
  roomNumber: {
    type: String,
    required: true,
    trim: true,
    maxlength: 30,
  },
  category: {
    type: String,
    required: true,
    trim: true,
    maxlength: 60,
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000,
  },
  status: {
    type: String,
    enum: ['Pending', 'In Progress', 'Resolved'],
    default: 'Pending',
  },
  replies: {
    type: [replySchema],
    default: [],
  },
}, {
  timestamps: {
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
  },
  versionKey: false,
});

const Complaint =
  mongoose.models.Complaint ||
  mongoose.model('Complaint', complaintSchema);

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is missing. Add it to backend/.env.');
  }

  await mongoose.connect(uri);

  console.log(
    `Connected to MongoDB database: ${mongoose.connection.name}`
  );
}

function asApiComplaint(document) {
  if (!document) return null;

  const result = document.toObject
    ? document.toObject()
    : { ...document };

  delete result._id;

  return result;
}

module.exports = {
  Complaint,
  connectDatabase,
  asApiComplaint,
};