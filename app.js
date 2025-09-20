// server.js
require('dotenv').config(); // For environment variables like MongoDB URI
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors'); // To allow requests from your React frontend
const multer = require('multer'); // For file uploads (images, logos, screenshots)
const path = require('path'); // For serving static files
const http = require('http');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});
const PORT = process.env.PORT || 5001;

// Middleware
app.use(cors());
app.use(express.json()); // To parse JSON request bodies
app.use('/uploads', express.static(path.join(__dirname, 'uploads'))); // Serve static files

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
.then(() => console.log('MongoDB connected successfully!'))
.catch(err => console.error('MongoDB connection error:', err));

// Handle MongoDB connection events
mongoose.connection.on('error', err => {
  console.error('MongoDB connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('MongoDB disconnected');
});

mongoose.connection.on('reconnected', () => {
  console.log('MongoDB reconnected');
});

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

// Import your Mongoose models
const Company = require('./models/Company');
const Country = require('./models/Country');
const Database = require('./models/Database');
const Employee = require('./models/Employee');
const Individual = require('./models/Individual');
const ProgrammingLanguage = require('./models/ProgrammingLanguage');
const Project = require('./models/Project');
const Service = require('./models/Service');
const ServiceType = require('./models/ServiceType');
const ImprovementReport = require('./models/ImprovementReport');


// Import routes
const companyRoutes = require('./routes/companyRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const individualRoutes = require('./routes/individualRoutes');
const projectRoutes = require('./routes/projectRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const authRoutes = require('./routes/authRoutes');
const scraperRoutes = require('./routes/scraperRoutes');
const leadRoutes = require('./routes/leadRoutes');
const improvementRoutes = require('./routes/improvementRoutes');


// Verify all routes are Express routers
console.log('Routes loaded:', {
  companyRoutes: typeof companyRoutes,
  employeeRoutes: typeof employeeRoutes,
  individualRoutes: typeof individualRoutes,
  projectRoutes: typeof projectRoutes,
  serviceRoutes: typeof serviceRoutes,
  authRoutes: typeof authRoutes
});

// Mock data endpoints (must be before other routes)
app.get('/api/companies/mock', (req, res) => {
  const mockCompanies = [
    {
      _id: '1',
      companyName: 'Tech Solutions Inc',
      industry: 'Technology',
      country: 'USA',
      email: 'contact@techsolutions.com',
      website: 'https://techsolutions.com',
      totalEmployees: 150
    },
    {
      _id: '2',
      companyName: 'Digital Marketing Pro',
      industry: 'Marketing',
      country: 'UK',
      email: 'info@digitalmarketingpro.com',
      website: 'https://digitalmarketingpro.com',
      totalEmployees: 75
    }
  ];
  res.json(mockCompanies);
});

app.get('/api/employees/mock', (req, res) => {
  const mockEmployees = [
    {
      _id: '1',
      name: 'John Doe',
      employeeId: 'EMP001',
      position: 'Software Engineer',
      department: 'Engineering',
      title: 'Senior Developer',
      status: 'in',
      email: 'john.doe@company.com',
      phone: '+1-555-0123'
    },
    {
      _id: '2',
      name: 'Jane Smith',
      employeeId: 'EMP002',
      position: 'Product Manager',
      department: 'Product',
      title: 'Senior PM',
      status: 'in',
      email: 'jane.smith@company.com',
      phone: '+1-555-0124'
    }
  ];
  res.json(mockEmployees);
});

app.get('/api/individuals/mock', (req, res) => {
  const mockIndividuals = [
    {
      _id: '1',
      firstName: 'Alice',
      lastName: 'Johnson',
      email: 'alice.johnson@email.com',
      country: 'USA',
      whatsAppNumber: '+1-555-0125',
      linkedIn: 'https://linkedin.com/in/alicejohnson',
      isApplicant: true,
      applicationType: 'Job Seeker'
    },
    {
      _id: '2',
      firstName: 'Bob',
      lastName: 'Wilson',
      email: 'bob.wilson@email.com',
      country: 'UK',
      whatsAppNumber: '+44-555-0126',
      linkedIn: 'https://linkedin.com/in/bobwilson',
      isStudent: true
    }
  ];
  res.json(mockIndividuals);
});

app.get('/api/projects/mock', (req, res) => {
  const mockProjects = [
    {
      _id: '1',
      title: 'E-commerce Website',
      client: 'ABC Corp',
      service: 'Web Development',
      year: 2024,
      startDate: '2024-01-15',
      endDate: '2024-06-30',
      status: 'Completed'
    },
    {
      _id: '2',
      title: 'Mobile Banking App',
      client: 'XYZ Bank',
      service: 'Mobile App',
      year: 2024,
      startDate: '2024-03-01',
      endDate: '2024-12-31',
      status: 'In Progress'
    }
  ];
  res.json(mockProjects);
});

// Mount all routes
app.use('/api/companies', companyRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/individuals', individualRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/scraper', scraperRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/improvement', improvementRoutes);


// Additional individual route for direct creation
app.post('/api/direct-individuals', async (req, res) => {
  try {
    const newIndividual = new Individual({
      firstName: req.body.firstName,
      lastName: req.body.lastName,
      email: req.body.email,
      country: req.body.country,
      whatsAppNumber: req.body.whatsAppNumber,
      linkedIn: req.body.linkedIn,
      socialMediaLinks: req.body.socialMediaLinks, // Already array from frontend
      isApplicant: req.body.isApplicant,
      applicationType: req.body.applicationType,
      isInternee: req.body.isInternee,
      isStudent: req.body.isStudent,
    });
    const individual = await newIndividual.save();
    res.status(201).json(individual);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});
app.get('/api/individuals', async (req, res) => {
  try {
    const individuals = await Individual.find();
    res.json(individuals);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Project Routes
app.post('/api/projects', upload.array('screenshots', 10), async (req, res) => { // Max 10 screenshots
  try {
    const screenshots = req.files ? req.files.map(file => `/uploads/${file.filename}`) : [];
    const newProject = new Project({
      service: req.body.service,
      title: req.body.title,
      year: req.body.year,
      description: req.body.description,
      screenshots: screenshots,
      startDate: req.body.startDate,
      endDate: req.body.endDate,
      documentLinks: req.body.documentLinks ? req.body.documentLinks.split(',').map(link => link.trim()) : [],
      client: req.body.client,
    });
    const project = await newProject.save();
    res.status(201).json(project);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});
app.get('/api/projects', async (req, res) => {
  try {
    const projects = await Project.find();
    res.json(projects);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Settings Routes (Country, Programming Language, Database, Service Type)
// Note: For simplicity, these are POST-only. You'd add GET, PUT, DELETE for full CRUD.

app.post('/api/settings/countries', async (req, res) => {
  try {
    const newCountry = new Country(req.body);
    const country = await newCountry.save();
    res.status(201).json(country);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});
app.post('/api/settings/programming-languages', async (req, res) => {
  try {
    const newLang = new ProgrammingLanguage(req.body);
    const lang = await newLang.save();
    res.status(201).json(lang);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});
app.post('/api/settings/databases', async (req, res) => {
  try {
    const newDB = new Database(req.body);
    const db = await newDB.save();
    res.status(201).json(db);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});
app.post('/api/settings/service-types', async (req, res) => {
  try {
    const newServiceType = new ServiceType(req.body);
    const serviceType = await newServiceType.save();
    res.status(201).json(serviceType);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Basic route for testing

app.get('/', (req, res) => {
  res.send('CV-Selector Backend is running!');
});

// WebSocket connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join a chat session room
  socket.on('join_session', (sessionId) => {
    socket.join(sessionId);
    console.log(`User ${socket.id} joined session ${sessionId}`);
  });

  // Leave a chat session room
  socket.on('leave_session', (sessionId) => {
    socket.leave(sessionId);
    console.log(`User ${socket.id} left session ${sessionId}`);
  });

  // Handle typing indicators
  socket.on('typing_start', (data) => {
    socket.to(data.sessionId).emit('user_typing', {
      userId: data.userId,
      isTyping: true
    });
  });

  socket.on('typing_stop', (data) => {
    socket.to(data.sessionId).emit('user_typing', {
      userId: data.userId,
      isTyping: false
    });
  });

  // Handle new messages
  socket.on('new_message', (data) => {
    socket.to(data.sessionId).emit('message_received', data.message);
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Make io accessible to routes
app.set('io', io);

server.listen(5004, () => {
  console.log(`Server running on port 5004`);
});