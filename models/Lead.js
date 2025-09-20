const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema({
  // Basic Lead Information (from scraper data)
  title: { type: String, required: true },
  description: { type: String },
  content: { type: String },
  source: { type: String, required: true }, // scraper source
  url: { type: String },
  scraperDataId: { type: mongoose.Schema.Types.ObjectId, ref: 'ScraperData' }, // Reference to original scraper data
  
  // Contact Information
  contactName: { type: String },
  email: { type: String },
  phone: { type: String },
  company: { type: String },
  designation: { type: String },
  linkedIn: { type: String },
  
  // Lead Status
  status: {
    type: String,
    enum: ['new', 'contacted', 'interested', 'not_interested', 'follow_up', 'converted', 'closed'],
    default: 'new'
  },
  
  // Sales Activity Tracking
  salesActivities: [{
    type: {
      type: String,
      enum: ['call', 'email', 'whatsapp', 'linkedin', 'meeting', 'demo', 'proposal', 'conversion'],
      required: true
    },
    date: { type: Date, default: Date.now },
    duration: { type: Number }, // in minutes for calls/meetings
    outcome: {
      type: String,
      enum: ['connected', 'no_answer', 'busy', 'voicemail', 'email_sent', 'responded', 'not_responded', 'meeting_scheduled', 'interested', 'not_interested', 'converted'],
      required: true
    },
    notes: { type: String },
    nextAction: { type: String },
    nextActionDate: { type: Date },
    assignedTo: { type: String } // sales person name/id
  }],
  
  // Call Statistics
  callStats: {
    totalCalls: { type: Number, default: 0 },
    connectedCalls: { type: Number, default: 0 },
    missedCalls: { type: Number, default: 0 },
    lastCallDate: { type: Date },
    averageCallDuration: { type: Number, default: 0 } // in minutes
  },
  
  // Response Tracking
  responseTracking: {
    emailsSent: { type: Number, default: 0 },
    emailsResponded: { type: Number, default: 0 },
    whatsappSent: { type: Number, default: 0 },
    whatsappResponded: { type: Number, default: 0 },
    linkedinSent: { type: Number, default: 0 },
    linkedinResponded: { type: Number, default: 0 },
    lastResponseDate: { type: Date },
    responseRate: { type: Number, default: 0 } // percentage
  },
  
  // Interest Level
  interestLevel: {
    type: String,
    enum: ['very_high', 'high', 'medium', 'low', 'very_low', 'not_assessed'],
    default: 'not_assessed'
  },
  
  // Follow-up Management
  followUp: {
    isRequired: { type: Boolean, default: false },
    nextFollowUpDate: { type: Date },
    followUpType: {
      type: String,
      enum: ['call', 'email', 'whatsapp', 'linkedin', 'meeting']
    },
    followUpNotes: { type: String },
    priority: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'medium'
    },
    reminderSet: { type: Boolean, default: false }
  },
  
  // Assignment and Ownership
  assignedTo: { type: String }, // sales person name/id
  assignedDate: { type: Date },
  teamLead: { type: String },
  
  // Lead Scoring
  leadScore: { type: Number, default: 0, min: 0, max: 100 },
  
  // Conversion Tracking
  conversion: {
    isConverted: { type: Boolean, default: false },
    conversionDate: { type: Date },
    conversionValue: { type: Number }, // deal value
    conversionType: { type: String }, // service/product sold
    conversionNotes: { type: String }
  },
  
  // Tags and Categories
  tags: [{ type: String }],
  category: { type: String },
  
  // Original Scraper Data Reference
  scraperDataId: { type: mongoose.Schema.Types.ObjectId, ref: 'ScraperData' },
  
  // Metadata
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  lastActivityDate: { type: Date, default: Date.now }
});

// Update the updatedAt and lastActivityDate before saving
leadSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  if (this.salesActivities && this.salesActivities.length > 0) {
    this.lastActivityDate = Date.now();
  }
  next();
});

// Calculate response rate
leadSchema.methods.calculateResponseRate = function() {
  const totalSent = this.responseTracking.emailsSent + 
                   this.responseTracking.whatsappSent + 
                   this.responseTracking.linkedinSent;
  const totalResponded = this.responseTracking.emailsResponded + 
                        this.responseTracking.whatsappResponded + 
                        this.responseTracking.linkedinResponded;
  
  if (totalSent > 0) {
    this.responseTracking.responseRate = Math.round((totalResponded / totalSent) * 100);
  }
  return this.responseTracking.responseRate;
};

// Calculate lead score based on activities and responses
leadSchema.methods.calculateLeadScore = function() {
  let score = 0;
  
  // Base score for contact information
  if (this.email) score += 10;
  if (this.phone) score += 10;
  if (this.linkedIn) score += 5;
  
  // Score based on responses
  score += this.responseTracking.emailsResponded * 15;
  score += this.responseTracking.whatsappResponded * 10;
  score += this.responseTracking.linkedinResponded * 8;
  
  // Score based on interest level
  const interestScores = {
    'very_high': 30,
    'high': 20,
    'medium': 10,
    'low': 5,
    'very_low': 0,
    'not_assessed': 0
  };
  score += interestScores[this.interestLevel] || 0;
  
  // Score based on recent activity
  if (this.lastActivityDate && Date.now() - this.lastActivityDate < 7 * 24 * 60 * 60 * 1000) {
    score += 10; // Recent activity bonus
  }
  
  this.leadScore = Math.min(score, 100); // Cap at 100
  return this.leadScore;
};

module.exports = mongoose.model('Lead', leadSchema);