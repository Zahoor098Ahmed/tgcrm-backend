const mongoose = require('mongoose');

const programmingLanguageSchema = new mongoose.Schema({
  languageName: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('ProgrammingLanguage', programmingLanguageSchema);