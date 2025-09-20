const mongoose = require('mongoose');

const individualSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  country: { type: String },
  whatsAppNumber: { type: String },
  linkedIn: { type: String },
  socialMediaLinks: { type: [String] }, // Array of strings
  isApplicant: { type: Boolean, default: false }, // Nayi field
  applicationType: { type: String, enum: ['Job', 'Internship', ''], default: '' }, // Nayi field
  isInternee: { type: Boolean, default: false }, // Nayi field
  isStudent: { type: Boolean, default: false }, // Nayi field
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Individual', individualSchema);