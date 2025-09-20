const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  service: { type: String, required: true }, // Service name
  title: { type: String, required: true },
  year: { type: Number },
  description: { type: String },
  screenshots: { type: [String] }, // Array of paths to uploaded screenshots
  startDate: { type: Date },
  endDate: { type: Date },
  documentLinks: { type: [String] }, // Array of strings
  documents: [{
    name: { type: String, required: true },
    filename: { type: String, required: true },
    uploadDate: { type: Date, default: Date.now }
  }], // Array of uploaded document files
  client: { type: String }, // Client ka naam (company ya individual)
  clientProject: { type: String }, // Client ka project name
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Project', projectSchema);