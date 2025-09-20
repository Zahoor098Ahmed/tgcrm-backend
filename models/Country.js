const mongoose = require('mongoose');

const countrySchema = new mongoose.Schema({
  countryName: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Country', countrySchema);