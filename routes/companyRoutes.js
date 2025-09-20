const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Company = require('../models/Company');

// Multer storage configuration for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/'); // Files will be stored in the 'uploads' directory
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname); // Unique filename
  }
});
const upload = multer({ storage: storage });

// Create a new company
router.post('/', upload.fields([{ name: 'logo', maxCount: 1 }, { name: 'documents', maxCount: 10 }]), async (req, res) => {
  try {
    const newCompany = new Company({
      companyName: req.body.companyName,
      startDate: req.body.startDate,
      country: req.body.country,
      logo: req.files && req.files.logo ? `/uploads/${req.files.logo[0].filename}` : null,
      totalEmployees: req.body.totalEmployees,
      industry: req.body.industry,
      services: req.body.services ? req.body.services.split(',').map(s => s.trim()) : [],
      products: req.body.products ? req.body.products.split(',').map(p => p.trim()) : [],
      website: req.body.website,
      linkedIn: req.body.linkedIn,
      email: req.body.email,
      selectedIndividuals: req.body.selectedIndividuals ? 
        JSON.parse(req.body.selectedIndividuals).map(item => ({
          individual: item.individual,
          designation: item.designation
        })) : [],
      documents: req.files && req.files.documents ? 
        req.files.documents.map(file => ({
          name: file.originalname,
          path: `/uploads/${file.filename}`
        })) : [],
      projectsCompleted: req.body.projectsCompleted,
    });
    const company = await newCompany.save();
    res.status(201).json(company);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get all companies
router.get('/', async (req, res) => {
  try {
    const companies = await Company.find();
    res.json(companies);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get a specific company by ID
router.get('/:id', async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    res.json(company);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update a company
router.patch('/:id', upload.single('logo'), async (req, res) => {
  try {
    const updates = {};
    
    // Only update fields that are sent in the request
    if (req.body.companyName) updates.companyName = req.body.companyName;
    if (req.body.startDate) updates.startDate = req.body.startDate;
    if (req.body.country) updates.country = req.body.country;
    if (req.file) updates.logo = `/uploads/${req.file.filename}`;
    if (req.body.totalEmployees) updates.totalEmployees = req.body.totalEmployees;
    if (req.body.industry) updates.industry = req.body.industry;
    if (req.body.services) updates.services = req.body.services.split(',').map(s => s.trim());
    if (req.body.products) updates.products = req.body.products.split(',').map(p => p.trim());
    if (req.body.website) updates.website = req.body.website;
    if (req.body.linkedIn) updates.linkedIn = req.body.linkedIn;
    if (req.body.email) updates.email = req.body.email;
    if (req.body.selectedIndividuals) updates.selectedIndividuals = req.body.selectedIndividuals;
    if (req.body.designation) updates.designation = req.body.designation;
    if (req.body.projectsCompleted) updates.projectsCompleted = req.body.projectsCompleted;
    
    const company = await Company.findByIdAndUpdate(
      req.params.id, 
      updates, 
      { new: true }
    );
    
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    
    res.json(company);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete a company
router.delete('/:id', async (req, res) => {
  try {
    const company = await Company.findByIdAndDelete(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    res.json({ message: 'Company deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Download document
router.get('/:id/documents/:documentId/download', async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    
    const document = company.documents.id(req.params.documentId);
    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }
    
    const filePath = path.join(__dirname, '..', document.path);
    res.download(filePath, document.name);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;