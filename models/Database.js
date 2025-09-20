const mongoose = require('mongoose');

const databaseSchema = new mongoose.Schema({
  databaseName: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Database', databaseSchema);