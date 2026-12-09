const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  residentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  studentName: { type: String, required: true, trim: true },
  roomNumber: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  status: { type: String, enum: ['Pending', 'In Progress', 'Resolved'], default: 'Pending' },
}, { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' }, versionKey: false });

const Complaint = mongoose.models.Complaint || mongoose.model('Complaint', complaintSchema);

async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hostel_complaints';
  await mongoose.connect(uri);
  console.log(`Connected to MongoDB database: ${mongoose.connection.name}`);
}

function asApiComplaint(document) {
  if (!document) return null;
  const result = document.toObject ? document.toObject() : document;
  delete result._id;
  return result;
}

module.exports = { Complaint, connectDatabase, asApiComplaint };
