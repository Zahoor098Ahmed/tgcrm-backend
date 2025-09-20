const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema({
  name: { type: String, required: true },
  employeeId: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  status: { type: String, enum: ['in', 'out'], default: 'in' },
  address: { type: String },
  age: { type: Number },
  department: { type: String, required: true },
  title: { type: String },
  level: { type: String, enum: ['internee', 'junior', 'senior'], default: 'junior' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Employee', employeeSchema);