const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Project = require('../models/Project');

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

// Get all projects
router.get('/', async (req, res) => {
  try {
    const projects = await Project.find();
    res.json(projects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get project by ID
router.get('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create a new project
router.post('/', upload.fields([{ name: 'screenshots', maxCount: 10 }, { name: 'documents', maxCount: 10 }]), async (req, res) => {
  try {
    const projectData = {
      ...req.body,
      screenshots: req.files && req.files.screenshots ? req.files.screenshots.map(file => file.filename) : [],
      documents: req.files && req.files.documents ? req.files.documents.map(file => ({
        name: file.originalname,
        filename: file.filename
      })) : []
    };
    
    // Parse documentLinks if it's a string
    if (typeof projectData.documentLinks === 'string') {
      projectData.documentLinks = projectData.documentLinks.split(',').map(link => link.trim()).filter(link => link);
    }
    
    const newProject = new Project(projectData);
    const savedProject = await newProject.save();
    res.status(201).json(savedProject);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update a project
router.put('/:id', upload.fields([{ name: 'screenshots', maxCount: 10 }, { name: 'documents', maxCount: 10 }]), async (req, res) => {
  try {
    const projectData = {
      ...req.body
    };
    
    // Add new screenshots if uploaded
    if (req.files && req.files.screenshots && req.files.screenshots.length > 0) {
      projectData.screenshots = req.files.screenshots.map(file => file.filename);
    }
    
    // Add new documents if uploaded
    if (req.files && req.files.documents && req.files.documents.length > 0) {
      projectData.documents = req.files.documents.map(file => ({
        name: file.originalname,
        filename: file.filename
      }));
    }
    
    // Parse documentLinks if it's a string
    if (typeof projectData.documentLinks === 'string') {
      projectData.documentLinks = projectData.documentLinks.split(',').map(link => link.trim()).filter(link => link);
    }
    
    const updatedProject = await Project.findByIdAndUpdate(
      req.params.id,
      projectData,
      { new: true }
    );
    if (!updatedProject) {
      return res.status(404).json({ message: 'Project not found' });
    }
    res.json(updatedProject);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete a project
router.delete('/:id', async (req, res) => {
  try {
    const deletedProject = await Project.findByIdAndDelete(req.params.id);
    if (!deletedProject) {
      return res.status(404).json({ message: 'Project not found' });
    }
    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Download project document
router.get('/:id/documents/:filename/download', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    
    const filename = req.params.filename;
    const filePath = path.join(__dirname, '../uploads', filename);
    
    // Check if file exists
    const fs = require('fs');
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File not found' });
    }
    
    res.download(filePath, filename);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;