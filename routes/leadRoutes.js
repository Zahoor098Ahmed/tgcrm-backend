const express = require('express');
const router = express.Router();
const Lead = require('../models/Lead');
const mongoose = require('mongoose');

// Create new lead manually
router.post('/', async (req, res) => {
  try {
    const leadData = req.body;
    
    // Validate required fields
    if (!leadData.contactName) {
      return res.status(400).json({ message: 'Contact name is required' });
    }
    
    // Set default values
    leadData.assignedDate = new Date();
    leadData.status = leadData.status || 'new';
    leadData.interestLevel = leadData.interestLevel || 'medium';
    
    const lead = new Lead(leadData);
    await lead.save();
    
    res.status(201).json({
      message: 'Lead created successfully',
      lead
    });
    
  } catch (error) {
    console.error('Create lead error:', error);
    res.status(500).json({ message: 'Failed to create lead', error: error.message });
  }
});

// Convert scraper data to leads
router.post('/convert-from-scraper', async (req, res) => {
  try {
    const { scraperDataIds, assignedTo, forceConvert = false } = req.body;
    console.log('Conversion request received:', { scraperDataIds, assignedTo, forceConvert });
    
    if (!scraperDataIds || !Array.isArray(scraperDataIds)) {
      return res.status(400).json({ message: 'Scraper data IDs array is required' });
    }
    
    // Get scraper data
    const ScraperData = mongoose.model('ScraperData');
    const scraperItems = await ScraperData.find({ _id: { $in: scraperDataIds } });
    console.log(`Found ${scraperItems.length} scraper items for conversion`);
    
    const convertedLeads = [];
    
    for (const item of scraperItems) {
      try {
        console.log(`Processing item: ${item._id} - ${item.title}`);
        // Check if lead already exists for this scraper data
        console.log(`Checking for existing lead with scraperDataId: ${item._id} (type: ${typeof item._id})`);
        const existingLead = await Lead.findOne({ scraperDataId: item._id });
        console.log(`Existing lead check for ${item._id}:`, existingLead ? 'Found' : 'Not found');
        if (existingLead) {
          console.log(`Found existing lead ID: ${existingLead._id}`);
        }
        
        if (!existingLead || forceConvert) {
          if (existingLead && forceConvert) {
            console.log(`Force converting existing lead: ${existingLead._id}`);
          }
        const leadData = {
          title: item.title || 'No Title',
          description: item.description || '',
          content: item.content || '',
          source: item.source || 'Unknown Source',
          url: item.metadata?.website || item.metadata?.originalData?.website || item.url || '',
          scraperDataId: item._id,
          assignedTo: assignedTo,
          assignedDate: new Date(),
          // Extract contact info from metadata (direct) or originalData if available
          contactName: item.metadata?.name || 
                      item.metadata?.originalData?.name || 
                      item.metadata?.originalData?.contactName || 
                      item.metadata?.originalData?.fullName || 
                      item.title || 'No Name',
          email: item.metadata?.email || 
                item.metadata?.originalData?.email || 
                item.metadata?.originalData?.contactEmail || 
                item.metadata?.originalData?.workEmail || '',
          phone: item.metadata?.phone || 
                item.metadata?.originalData?.phone || 
                item.metadata?.originalData?.contactPhone || 
                item.metadata?.originalData?.workPhone || '',
          company: item.metadata?.name || 
                  item.metadata?.originalData?.name || 
                  item.metadata?.originalData?.company || 
                  item.metadata?.originalData?.companyName || 
                  item.metadata?.originalData?.organization || 
                  item.source || '',
          designation: item.metadata?.designation || 
                      item.metadata?.originalData?.designation || 
                      item.metadata?.originalData?.position || 
                      item.metadata?.originalData?.jobTitle || '',
          linkedIn: item.metadata?.linkedin || 
                   item.metadata?.originalData?.linkedin || 
                   item.metadata?.originalData?.linkedIn || ''
        };
        
        console.log('Creating lead with data:', leadData);
        const lead = new Lead(leadData);
        await lead.save();
        console.log(`Lead created successfully: ${lead._id}`);
        convertedLeads.push(lead);
      }
      } catch (itemError) {
        console.error(`Error converting item ${item._id} to lead:`, itemError);
        // Continue with other items but log the error
      }
    }
    
    res.json({
      message: `Successfully converted ${convertedLeads.length} items to leads`,
      count: convertedLeads.length,
      leads: convertedLeads
    });
    
  } catch (error) {
    res.status(500).json({ message: 'Failed to convert to leads', error: error.message });
  }
});

// Get all leads with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      search = '', 
      status = '', 
      assignedTo = '', 
      interestLevel = '',
      followUpRequired = '',
      scraperDataId = '',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;
    
    const skip = (page - 1) * limit;
    
    // Build query
    let query = {};
    
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { contactName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { assignedTo: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (status) query.status = status;
    if (assignedTo) query.assignedTo = assignedTo;
    if (interestLevel) query.interestLevel = interestLevel;
    if (followUpRequired === 'true') query['followUp.isRequired'] = true;
    if (scraperDataId) query.scraperDataId = scraperDataId;
    
    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;
    
    const leads = await Lead.find(query)
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit))
      .populate('scraperDataId');
    
    const total = await Lead.countDocuments(query);
    
    res.json({
      leads,
      total,
      totalLeads: total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / limit)
    });
    
  } catch (error) {
    console.error('Get leads error:', error);
    res.status(500).json({ message: 'Failed to fetch leads', error: error.message });
  }
});

// Get single lead by ID
router.get('/:id', async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.id).populate('scraperDataId');
    
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }
    
    res.json(lead);
    
  } catch (error) {
    console.error('Get lead error:', error);
    res.status(500).json({ message: 'Failed to fetch lead', error: error.message });
  }
});

// Update lead information
router.put('/:id', async (req, res) => {
  try {
    const updates = req.body;
    
    const lead = await Lead.findByIdAndUpdate(
      req.params.id,
      { ...updates, updatedAt: new Date() },
      { new: true, runValidators: true }
    );
    
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }
    
    res.json(lead);
    
  } catch (error) {
    console.error('Update lead error:', error);
    res.status(500).json({ message: 'Failed to update lead', error: error.message });
  }
});

// Add sales activity (call, email, etc.)
router.post('/:id/activity', async (req, res) => {
  try {
    const { type, outcome, duration, notes, nextAction, nextActionDate } = req.body;
    
    if (!type || !outcome) {
      return res.status(400).json({ message: 'Activity type and outcome are required' });
    }
    
    const lead = await Lead.findById(req.params.id);
    
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }
    
    // Add new activity
    const activity = {
      type,
      outcome,
      duration: duration || 0,
      notes: notes || '',
      nextAction: nextAction || '',
      nextActionDate: nextActionDate ? new Date(nextActionDate) : null,
      assignedTo: req.body.assignedTo || lead.assignedTo
    };
    
    lead.salesActivities.push(activity);
    
    // Update call statistics
    if (type === 'call') {
      lead.callStats.totalCalls += 1;
      if (outcome === 'connected') {
        lead.callStats.connectedCalls += 1;
        if (duration) {
          const totalDuration = (lead.callStats.averageCallDuration * (lead.callStats.connectedCalls - 1)) + duration;
          lead.callStats.averageCallDuration = totalDuration / lead.callStats.connectedCalls;
        }
      } else {
        lead.callStats.missedCalls += 1;
      }
      lead.callStats.lastCallDate = new Date();
    }
    
    // Update response tracking
    if (type === 'email') {
      lead.responseTracking.emailsSent += 1;
      if (outcome === 'responded') {
        lead.responseTracking.emailsResponded += 1;
        lead.responseTracking.lastResponseDate = new Date();
      }
    } else if (type === 'whatsapp') {
      lead.responseTracking.whatsappSent += 1;
      if (outcome === 'responded') {
        lead.responseTracking.whatsappResponded += 1;
        lead.responseTracking.lastResponseDate = new Date();
      }
    } else if (type === 'linkedin') {
      lead.responseTracking.linkedinSent += 1;
      if (outcome === 'responded') {
        lead.responseTracking.linkedinResponded += 1;
        lead.responseTracking.lastResponseDate = new Date();
      }
    }
    
    // Update follow-up if next action is specified
    if (nextAction && nextActionDate) {
      lead.followUp.isRequired = true;
      lead.followUp.nextFollowUpDate = new Date(nextActionDate);
      lead.followUp.followUpType = type;
      lead.followUp.followUpNotes = nextAction;
    }
    
    // Calculate response rate and lead score
    lead.calculateResponseRate();
    lead.calculateLeadScore();
    
    await lead.save();
    
    res.json({ message: 'Activity added successfully', lead });
    
  } catch (error) {
    console.error('Add activity error:', error);
    res.status(500).json({ message: 'Failed to add activity', error: error.message });
  }
});

// Update lead status
router.patch('/:id/status', async (req, res) => {
  try {
    const { status, interestLevel, notes } = req.body;
    
    const lead = await Lead.findById(req.params.id);
    
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }
    
    if (status) lead.status = status;
    if (interestLevel) lead.interestLevel = interestLevel;
    
    // Add status change as activity
    if (status || interestLevel) {
      const activity = {
        type: 'status_update',
        outcome: 'updated',
        notes: notes || `Status updated to ${status}${interestLevel ? `, Interest level: ${interestLevel}` : ''}`,
        assignedTo: lead.assignedTo
      };
      lead.salesActivities.push(activity);
    }
    
    // Handle conversion
    if (status === 'converted') {
      lead.conversion.isConverted = true;
      lead.conversion.conversionDate = new Date();
      if (req.body.conversionValue) lead.conversion.conversionValue = req.body.conversionValue;
      if (req.body.conversionType) lead.conversion.conversionType = req.body.conversionType;
      if (req.body.conversionNotes) lead.conversion.conversionNotes = req.body.conversionNotes;
    }
    
    lead.calculateLeadScore();
    await lead.save();
    
    res.json({ message: 'Lead status updated successfully', lead });
    
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ message: 'Failed to update status', error: error.message });
  }
});

// Schedule follow-up
router.post('/:id/follow-up', async (req, res) => {
  try {
    const { followUpDate, followUpType, notes, priority } = req.body;
    
    if (!followUpDate || !followUpType) {
      return res.status(400).json({ message: 'Follow-up date and type are required' });
    }
    
    const lead = await Lead.findById(req.params.id);
    
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }
    
    lead.followUp.isRequired = true;
    lead.followUp.nextFollowUpDate = new Date(followUpDate);
    lead.followUp.followUpType = followUpType;
    lead.followUp.followUpNotes = notes || '';
    lead.followUp.priority = priority || 'medium';
    lead.followUp.reminderSet = true;
    
    // Add follow-up scheduling as activity
    const activity = {
      type: followUpType, // Use the actual follow-up type (call, email, etc.)
      outcome: 'meeting_scheduled', // Use valid enum value
      notes: `Follow-up scheduled for ${new Date(followUpDate).toLocaleDateString()} via ${followUpType}. ${notes || ''}`,
      nextAction: notes,
      nextActionDate: new Date(followUpDate),
      assignedTo: lead.assignedTo
    };
    
    lead.salesActivities.push(activity);
    await lead.save();
    
    res.json({ message: 'Follow-up scheduled successfully', lead });
    
  } catch (error) {
    console.error('Schedule follow-up error:', error);
    res.status(500).json({ message: 'Failed to schedule follow-up', error: error.message });
  }
});

// Get leads requiring follow-up
router.get('/follow-up/pending', async (req, res) => {
  try {
    const { assignedTo, priority, overdue } = req.query;
    
    let query = { 'followUp.isRequired': true };
    
    if (assignedTo) query.assignedTo = assignedTo;
    if (priority) query['followUp.priority'] = priority;
    
    if (overdue === 'true') {
      query['followUp.nextFollowUpDate'] = { $lt: new Date() };
    }
    
    const leads = await Lead.find(query)
      .sort({ 'followUp.nextFollowUpDate': 1 })
      .populate('scraperDataId');
    
    res.json({ leads, count: leads.length });
    
  } catch (error) {
    console.error('Get follow-up leads error:', error);
    res.status(500).json({ message: 'Failed to fetch follow-up leads', error: error.message });
  }
});

// Get sales statistics
router.get('/stats/overview', async (req, res) => {
  try {
    const { assignedTo, dateFrom, dateTo } = req.query;
    
    let matchQuery = {};
    if (assignedTo) matchQuery.assignedTo = assignedTo;
    if (dateFrom || dateTo) {
      matchQuery.createdAt = {};
      if (dateFrom) matchQuery.createdAt.$gte = new Date(dateFrom);
      if (dateTo) matchQuery.createdAt.$lte = new Date(dateTo);
    }
    
    const stats = await Lead.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: null,
          totalLeads: { $sum: 1 },
          totalCalls: { $sum: '$callStats.totalCalls' },
          connectedCalls: { $sum: '$callStats.connectedCalls' },
          missedCalls: { $sum: '$callStats.missedCalls' },
          totalEmailsSent: { $sum: '$responseTracking.emailsSent' },
          totalEmailsResponded: { $sum: '$responseTracking.emailsResponded' },
          totalWhatsappSent: { $sum: '$responseTracking.whatsappSent' },
          totalWhatsappResponded: { $sum: '$responseTracking.whatsappResponded' },
          totalLinkedinSent: { $sum: '$responseTracking.linkedinSent' },
          totalLinkedinResponded: { $sum: '$responseTracking.linkedinResponded' },
          conversions: { $sum: { $cond: ['$conversion.isConverted', 1, 0] } },
          totalConversionValue: { $sum: '$conversion.conversionValue' },
          averageLeadScore: { $avg: '$leadScore' }
        }
      }
    ]);
    
    const statusStats = await Lead.aggregate([
      { $match: matchQuery },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    
    const interestStats = await Lead.aggregate([
      { $match: matchQuery },
      { $group: { _id: '$interestLevel', count: { $sum: 1 } } }
    ]);
    
    const result = {
      overview: stats[0] || {
        totalLeads: 0,
        totalCalls: 0,
        connectedCalls: 0,
        missedCalls: 0,
        totalEmailsSent: 0,
        totalEmailsResponded: 0,
        totalWhatsappSent: 0,
        totalWhatsappResponded: 0,
        totalLinkedinSent: 0,
        totalLinkedinResponded: 0,
        conversions: 0,
        totalConversionValue: 0,
        averageLeadScore: 0
      },
      statusBreakdown: statusStats,
      interestBreakdown: interestStats
    };
    
    // Calculate rates
    if (result.overview.totalCalls > 0) {
      result.overview.callConnectionRate = Math.round((result.overview.connectedCalls / result.overview.totalCalls) * 100);
    }
    
    const totalSent = result.overview.totalEmailsSent + result.overview.totalWhatsappSent + result.overview.totalLinkedinSent;
    const totalResponded = result.overview.totalEmailsResponded + result.overview.totalWhatsappResponded + result.overview.totalLinkedinResponded;
    
    if (totalSent > 0) {
      result.overview.overallResponseRate = Math.round((totalResponded / totalSent) * 100);
    }
    
    if (result.overview.totalLeads > 0) {
      result.overview.conversionRate = Math.round((result.overview.conversions / result.overview.totalLeads) * 100);
    }
    
    res.json(result);
    
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ message: 'Failed to fetch statistics', error: error.message });
  }
});

// Delete lead
router.delete('/:id', async (req, res) => {
  try {
    const lead = await Lead.findByIdAndDelete(req.params.id);
    
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }
    
    res.json({ message: 'Lead deleted successfully' });
    
  } catch (error) {
    console.error('Delete lead error:', error);
    res.status(500).json({ message: 'Failed to delete lead', error: error.message });
  }
});

// Mark lead as converted
router.put('/:id/convert', async (req, res) => {
  try {
    const { conversionValue, conversionType, conversionNotes } = req.body;
    
    const lead = await Lead.findById(req.params.id);
    
    if (!lead) {
      return res.status(404).json({ message: 'Lead not found' });
    }
    
    // Mark as converted
    lead.conversion.isConverted = true;
    lead.conversion.conversionDate = new Date();
    lead.conversion.conversionValue = conversionValue || 0;
    lead.conversion.conversionType = conversionType || 'sale';
    lead.conversion.conversionNotes = conversionNotes || 'Marked as converted';
    
    // Update status to converted
    lead.status = 'converted';
    
    // Add conversion activity
    const activity = {
      type: 'conversion',
      outcome: 'converted',
      notes: `Lead converted. ${conversionNotes || ''}`,
      assignedTo: lead.assignedTo
    };
    lead.salesActivities.push(activity);
    
    // Recalculate lead score
    lead.calculateLeadScore();
    await lead.save();
    
    res.json({ 
      message: 'Lead marked as converted successfully', 
      lead,
      conversion: lead.conversion
    });
    
  } catch (error) {
    console.error('Convert lead error:', error);
    res.status(500).json({ message: 'Failed to convert lead', error: error.message });
  }
});

module.exports = router;