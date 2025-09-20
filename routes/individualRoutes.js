const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Individual = require('../models/Individual');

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

// Create a new individual
router.post('/', upload.single('photo'), async (req, res) => {
  try {
    const newIndividual = new Individual({
      firstName: req.body.firstName,
      lastName: req.body.lastName,
      email: req.body.email,
      country: req.body.country,
      whatsAppNumber: req.body.whatsAppNumber,
      linkedIn: req.body.linkedIn,
      isApplicant: req.body.isApplicant === 'true',
      isInternee: req.body.isInternee === 'true',
      isStudent: req.body.isStudent === 'true',
      applicationType: req.body.applicationType,
      photo: req.file ? `/uploads/${req.file.filename}` : null,
      socialMediaLinks: req.body.socialMediaLinks ? req.body.socialMediaLinks.split(',').map(link => link.trim()) : [],
    });
    const individual = await newIndividual.save();
    res.status(201).json(individual);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get all individuals
router.get('/', async (req, res) => {
  try {
    const individuals = await Individual.find();
    res.json(individuals);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get a specific individual by ID
router.get('/:id', async (req, res) => {
  try {
    const individual = await Individual.findById(req.params.id);
    if (!individual) {
      return res.status(404).json({ message: 'Individual not found' });
    }
    res.json(individual);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update an individual
router.patch('/:id', upload.single('photo'), async (req, res) => {
  try {
    const updates = {};
    
    // Only update fields that are sent in the request
    if (req.body.firstName) updates.firstName = req.body.firstName;
    if (req.body.lastName) updates.lastName = req.body.lastName;
    if (req.body.email) updates.email = req.body.email;
    if (req.body.country) updates.country = req.body.country;
    if (req.body.whatsAppNumber) updates.whatsAppNumber = req.body.whatsAppNumber;
    if (req.body.linkedIn) updates.linkedIn = req.body.linkedIn;
    if (req.body.isApplicant !== undefined) updates.isApplicant = req.body.isApplicant === 'true';
    if (req.body.isInternee !== undefined) updates.isInternee = req.body.isInternee === 'true';
    if (req.body.isStudent !== undefined) updates.isStudent = req.body.isStudent === 'true';
    if (req.body.applicationType) updates.applicationType = req.body.applicationType;
    if (req.file) updates.photo = `/uploads/${req.file.filename}`;
    if (req.body.socialMediaLinks) updates.socialMediaLinks = req.body.socialMediaLinks.split(',').map(link => link.trim());
    
    const individual = await Individual.findByIdAndUpdate(
      req.params.id, 
      updates, 
      { new: true }
    );
    
    if (!individual) {
      return res.status(404).json({ message: 'Individual not found' });
    }
    
    res.json(individual);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete an individual
router.delete('/:id', async (req, res) => {
  try {
    const individual = await Individual.findByIdAndDelete(req.params.id);
    if (!individual) {
      return res.status(404).json({ message: 'Individual not found' });
    }
    res.json({ message: 'Individual deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;