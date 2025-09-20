const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const multer = require('multer');
const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: function (req, file, cb) {
    if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        file.mimetype === 'application/vnd.ms-excel' ||
        file.originalname.endsWith('.xlsx') ||
        file.originalname.endsWith('.xls')) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files are allowed'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Temporary schema for scraper data
const scraperDataSchema = new mongoose.Schema({
  title: String,
  description: String,
  content: String,
  source: String,
  url: String,
  metadata: mongoose.Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const ScraperData = mongoose.model('ScraperData', scraperDataSchema);

// Import data from external MongoDB
router.post('/import', async (req, res) => {
  try {
    const { mongoUrl } = req.body;
    
    if (!mongoUrl) {
      return res.status(400).json({ message: 'MongoDB URL is required' });
    }

    // Create a new connection to the external MongoDB
    const externalConnection = mongoose.createConnection(mongoUrl);
    
    // Wait for connection to be established
    await new Promise((resolve, reject) => {
      externalConnection.on('connected', resolve);
      externalConnection.on('error', reject);
    });

    // Get all collection names from external database
    const collections = await externalConnection.db.listCollections().toArray();
    let totalImported = 0;

    for (const collection of collections) {
      const collectionName = collection.name;
      
      // Skip system collections
      if (collectionName.startsWith('system.')) continue;
      
      // Get the collection from external database
      const ExternalCollection = externalConnection.collection(collectionName);
      const documents = await ExternalCollection.find({}).toArray();
      
      // Transform and import documents
      for (const doc of documents) {
        const scraperDoc = {
          title: doc.title || doc.name || doc.heading || 'Untitled',
          description: doc.description || doc.summary || doc.content || '',
          content: doc.content || doc.text || doc.body || '',
          source: collectionName,
          url: doc.url || doc.link || '',
          metadata: {
            originalId: doc._id,
            collection: collectionName,
            originalData: doc
          }
        };
        
        // Check if document already exists
        const existingDoc = await ScraperData.findOne({
          'metadata.originalId': doc._id,
          'metadata.collection': collectionName
        });
        
        if (!existingDoc) {
          await ScraperData.create(scraperDoc);
          totalImported++;
        }
      }
    }
    
    // Close external connection
    await externalConnection.close();
    
    res.json({ 
      message: 'Data imported successfully', 
      count: totalImported,
      collections: collections.length
    });
    
  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({ 
      message: 'Failed to import data', 
      error: error.message 
    });
  }
});

// Get scraper data with pagination and search
router.get('/data', async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '' } = req.query;
    const skip = (page - 1) * limit;
    
    // Build search query
    let query = {};
    if (search) {
      query = {
        $or: [
          { title: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { content: { $regex: search, $options: 'i' } },
          { source: { $regex: search, $options: 'i' } }
        ]
      };
    }
    
    // Get data with pagination
    const data = await ScraperData.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    // Get total count
    const total = await ScraperData.countDocuments(query);
    
    res.json({
      data,
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / limit)
    });
    
  } catch (error) {
    console.error('Get data error:', error);
    res.status(500).json({ 
      message: 'Failed to fetch data', 
      error: error.message 
    });
  }
});

// Delete selected items
router.delete('/delete', async (req, res) => {
  try {
    const { ids } = req.body;
    
    if (!ids || !Array.isArray(ids)) {
      return res.status(400).json({ message: 'IDs array is required' });
    }
    
    const result = await ScraperData.deleteMany({ _id: { $in: ids } });
    
    res.json({ 
      message: 'Items deleted successfully', 
      deletedCount: result.deletedCount 
    });
    
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ 
      message: 'Failed to delete items', 
      error: error.message 
    });
  }
});

// Export data as CSV
router.get('/export', async (req, res) => {
  try {
    const data = await ScraperData.find({}).sort({ createdAt: -1 });
    
    // Create CSV content
    const csvHeader = 'ID,Title,Description,Source,URL,Created At\n';
    const csvRows = data.map(item => {
      const title = (item.title || '').replace(/"/g, '""');
      const description = (item.description || '').replace(/"/g, '""');
      const source = (item.source || '').replace(/"/g, '""');
      const url = (item.url || '').replace(/"/g, '""');
      const createdAt = item.createdAt ? item.createdAt.toISOString() : '';
      
      return `"${item._id}","${title}","${description}","${source}","${url}","${createdAt}"`;
    }).join('\n');
    
    const csvContent = csvHeader + csvRows;
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=scraper-data.csv');
    res.send(csvContent);
    
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ 
      message: 'Failed to export data', 
      error: error.message 
    });
  }
});

// Import data from Excel file
router.post('/import-excel', upload.single('excelFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No Excel file uploaded' });
    }

    const filePath = req.file.path;
    
    // Read the Excel file
    const workbook = xlsx.readFile(filePath);
    const sheetName = workbook.SheetNames[0]; // Get first sheet
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON
    const jsonData = xlsx.utils.sheet_to_json(worksheet);
    
    if (jsonData.length === 0) {
      // Clean up uploaded file
      fs.unlinkSync(filePath);
      return res.status(400).json({ message: 'Excel file is empty or has no valid data' });
    }

    let importedCount = 0;
    const errors = [];

    // Process each row
    for (let i = 0; i < jsonData.length; i++) {
      const row = jsonData[i];
      
      try {
        // Intelligent column mapping - map any Excel columns to our schema
        const scraperItem = {
          title: '',
          description: '',
          content: '',
          source: '',
          url: '',
          metadata: {
            originalRow: i + 1,
            importedFrom: 'excel',
            fileName: req.file.originalname,
            ...row // Include all original data as metadata
          }
        };

        // Smart mapping for any column names
        Object.keys(row).forEach(key => {
          const lowerKey = key.toLowerCase();
          const value = row[key] ? String(row[key]).trim() : '';
          
          if (!value) return;
          
          // Map to title field
          if (lowerKey.includes('title') || lowerKey.includes('name') || lowerKey.includes('heading') || 
              lowerKey.includes('subject') || lowerKey.includes('job') || lowerKey.includes('position') ||
              lowerKey.includes('role') || lowerKey.includes('company') || lowerKey.includes('country')) {
            if (!scraperItem.title) scraperItem.title = value;
          }
          // Map to description field
          else if (lowerKey.includes('description') || lowerKey.includes('summary') || lowerKey.includes('detail') ||
                   lowerKey.includes('info') || lowerKey.includes('about') || lowerKey.includes('overview') ||
                   lowerKey.includes('text') || lowerKey.includes('note') || lowerKey.includes('comment')) {
            if (!scraperItem.description) scraperItem.description = value;
          }
          // Map to content field
          else if (lowerKey.includes('content') || lowerKey.includes('body') || lowerKey.includes('message') ||
                   lowerKey.includes('data') || lowerKey.includes('value') || lowerKey.includes('field')) {
            if (!scraperItem.content) scraperItem.content = value;
          }
          // Map to source field
          else if (lowerKey.includes('source') || lowerKey.includes('origin') || lowerKey.includes('from') ||
                   lowerKey.includes('site') || lowerKey.includes('platform') || lowerKey.includes('channel')) {
            if (!scraperItem.source) scraperItem.source = value;
          }
          // Map to URL field
          else if (lowerKey.includes('url') || lowerKey.includes('link') || lowerKey.includes('website') ||
                   lowerKey.includes('web') || lowerKey.includes('http') || lowerKey.includes('www')) {
            if (!scraperItem.url) scraperItem.url = value;
          }
          // If no specific mapping found, add to description if it's the first unmapped field
          else if (!scraperItem.description && value.length > 0) {
            scraperItem.description = value;
          }
          // If description is already filled, add to content
          else if (!scraperItem.content && value.length > 0) {
            scraperItem.content = value;
          }
        });
        
        // Fallback: if title is empty, use first available field
        if (!scraperItem.title && scraperItem.description) {
          scraperItem.title = scraperItem.description.substring(0, 100) + (scraperItem.description.length > 100 ? '...' : '');
        }

        // Only save if we have at least title or description
        if (scraperItem.title || scraperItem.description) {
          await ScraperData.create(scraperItem);
          importedCount++;
        }
        
      } catch (error) {
        errors.push(`Row ${i + 1}: ${error.message}`);
      }
    }

    // Clean up uploaded file
    fs.unlinkSync(filePath);

    if (importedCount === 0) {
      return res.status(400).json({ 
        message: 'No valid data found in Excel file. Please ensure your file has title or description columns.',
        errors: errors
      });
    }

    res.json({ 
      message: `Successfully imported ${importedCount} records from Excel file`,
      count: importedCount,
      errors: errors.length > 0 ? errors : undefined
    });
    
  } catch (error) {
    // Clean up uploaded file if it exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    console.error('Excel import error:', error);
    res.status(500).json({ 
      message: 'Failed to import Excel file', 
      error: error.message 
    });
  }
});

// Get single item by ID
router.get('/:id', async (req, res) => {
  try {
    const item = await ScraperData.findById(req.params.id);
    
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }
    
    res.json(item);
    
  } catch (error) {
    console.error('Get item error:', error);
    res.status(500).json({ 
      message: 'Failed to fetch item', 
      error: error.message 
    });
  }
});

module.exports = router;