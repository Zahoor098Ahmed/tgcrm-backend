const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  companyName: { type: String, required: true, unique: true },
  startDate: { type: Date }, // Nayi field
  country: { type: String },
  logo: { type: String }, // Path to uploaded logo
  totalEmployees: { type: Number },
  industry: { type: String },
  services: { type: [String] }, // Array of strings
  products: { type: [String] }, // Array of strings
  website: { type: String },
  linkedIn: { type: String },
  email: { type: String },
  selectedIndividuals: [{
    individual: { type: String },
    designation: { type: String }
  }], // Array of Individual names with designations
  documents: [{
    name: { type: String },
    path: { type: String },
    uploadDate: { type: Date, default: Date.now }
  }], // Array of documents
  projectsCompleted: { type: Number, default: 0 }, // Nayi field
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Company', companySchema);