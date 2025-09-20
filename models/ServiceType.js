const mongoose = require('mongoose');

const serviceTypeSchema = new mongoose.Schema({
  serviceTypeName: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ServiceType', serviceTypeSchema);