const mongoose = require('mongoose');

// Individual message schema
const messageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant', 'system'],
    required: true
  },
  content: {
    type: String,
    required: true,
    maxlength: 50000 // Increased for longer AI responses
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  aiProvider: {
    type: String,
    enum: ['grok', 'gemini', 'chatgpt', 'wit.ai', 'fallback'],
    default: 'grok'
  },
  tokenCount: {
    type: Number,
    default: 0
  },
  processingTime: {
    type: Number, // in milliseconds
    default: 0
  },
  files: [{
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    path: { type: String, required: true },
    size: { type: Number, required: true },
    mimetype: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now }
  }],
  websiteUrl: {
    type: String,
    match: /^https?:\/\/[^\s$.?#].[^\s]*$/
  },
  metadata: {
    temperature: Number,
    maxTokens: Number,
    model: String,
    cost: Number // API cost tracking
  }
});

// Chat session schema
const chatSessionSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company'
  },
  companyName: {
    type: String,
    trim: true
  },
  messages: [messageSchema],
  sessionType: {
    type: String,
    enum: ['general', 'website_analysis', 'document_review', 'code_review', 'business_consultation'],
    default: 'general'
  },
  status: {
    type: String,
    enum: ['active', 'paused', 'completed', 'archived'],
    default: 'active'
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: 50
  }],
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  summary: {
    type: String,
    maxlength: 2000
  },
  totalTokensUsed: {
    type: Number,
    default: 0
  },
  totalCost: {
    type: Number,
    default: 0
  },
  lastActivity: {
    type: Date,
    default: Date.now
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  isStarred: {
    type: Boolean,
    default: false
  },
  sharedWith: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    permission: { type: String, enum: ['read', 'write'], default: 'read' },
    sharedAt: { type: Date, default: Date.now }
  }],
  settings: {
    autoSave: { type: Boolean, default: true },
    aiProvider: { type: String, enum: ['grok', 'gemini', 'chatgpt'], default: 'grok' },
    temperature: { type: Number, default: 0.7, min: 0, max: 2 },
    maxTokens: { type: Number, default: 4000, min: 1, max: 8000 }
  }
});

// Indexes for better performance
chatSessionSchema.index({ user: 1, createdAt: -1 });
chatSessionSchema.index({ company: 1, createdAt: -1 });
chatSessionSchema.index({ status: 1, lastActivity: -1 });
chatSessionSchema.index({ tags: 1 });
chatSessionSchema.index({ 'messages.timestamp': -1 });
chatSessionSchema.index({ title: 'text', summary: 'text' }); // Text search

// Pre-save middleware
chatSessionSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  if (this.messages.length > 0) {
    this.lastActivity = this.messages[this.messages.length - 1].timestamp;
  }
  
  // Calculate total tokens and cost
  this.totalTokensUsed = this.messages.reduce((total, msg) => total + (msg.tokenCount || 0), 0);
  this.totalCost = this.messages.reduce((total, msg) => total + (msg.metadata?.cost || 0), 0);
  
  next();
});

// Instance methods
chatSessionSchema.methods.addMessage = function(messageData) {
  this.messages.push(messageData);
  this.lastActivity = new Date();
  return this.save();
};

chatSessionSchema.methods.generateSummary = function() {
  if (this.messages.length === 0) return 'Empty conversation';
  
  const userMessages = this.messages.filter(msg => msg.role === 'user');
  const topics = userMessages.slice(0, 3).map(msg => 
    msg.content.substring(0, 50) + (msg.content.length > 50 ? '...' : '')
  );
  
  return `Conversation covering: ${topics.join(', ')}`;
};

// Static methods
chatSessionSchema.statics.findByUser = function(userId, options = {}) {
  const query = { user: userId };
  if (options.status) query.status = options.status;
  if (options.company) query.company = options.company;
  
  return this.find(query)
    .sort({ lastActivity: -1 })
    .limit(options.limit || 50)
    .populate('company', 'name')
    .populate('user', 'name email');
};

chatSessionSchema.statics.searchSessions = function(userId, searchTerm) {
  return this.find({
    user: userId,
    $or: [
      { title: { $regex: searchTerm, $options: 'i' } },
      { summary: { $regex: searchTerm, $options: 'i' } },
      { tags: { $in: [new RegExp(searchTerm, 'i')] } },
      { 'messages.content': { $regex: searchTerm, $options: 'i' } }
    ]
  }).sort({ lastActivity: -1 });
};

module.exports = mongoose.model('ChatSession', chatSessionSchema);