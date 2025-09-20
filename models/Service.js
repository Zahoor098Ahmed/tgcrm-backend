const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  serviceName: { type: String, required: true, unique: true },
  description: { type: String },
  serviceType: { type: String },
  image: { type: String }, // Path to uploaded image
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Service', serviceSchema);