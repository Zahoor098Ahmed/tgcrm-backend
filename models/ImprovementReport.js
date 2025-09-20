const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant'],
    required: true
  },
  content: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  files: [{
    filename: String,
    originalName: String,
    path: String,
    size: Number,
    mimetype: String
  }],
  websiteUrl: String
});

const improvementReportSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: true
  },
  companyName: {
    type: String,
    required: true
  },
  chatHistory: [chatMessageSchema],
  summary: {
    type: String
  },
  analysisType: {
    type: String,
    enum: ['website', 'document', 'general'],
    default: 'general'
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'archived'],
    default: 'active'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  tags: [String],
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  }
});

// Update the updatedAt field before saving
improvementReportSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for better query performance
improvementReportSchema.index({ company: 1, createdAt: -1 });
improvementReportSchema.index({ companyName: 1, createdAt: -1 });
improvementReportSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('ImprovementReport', improvementReportSchema);


