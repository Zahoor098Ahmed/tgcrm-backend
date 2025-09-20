const express = require('express');
const router = express.Router();
const Employee = require('../models/Employee');
const auth = require('../middleware/auth');

// Get all employees
router.get('/', async (req, res) => {
  try {
    const employees = await Employee.find();
    res.json(employees);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get employee by ID
router.get('/:id', async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ msg: 'Employee not found' });
    }
    res.json(employee);
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'Employee not found' });
    }
    res.status(500).send('Server Error');
  }
});

// Create a new employee
router.post('/', async (req, res) => {
  const { name, employeeId, email, status, address, age, department, title, level } = req.body;

  try {
    // Check if employee with same ID or email already exists
    let employee = await Employee.findOne({ $or: [{ employeeId }, { email }] });
    if (employee) {
      return res.status(400).json({ msg: 'Employee already exists with this ID or email' });
    }

    // Create new employee
    employee = new Employee({
      name,
      employeeId,
      email,
      status,
      address,
      age,
      department,
      title,
      level
    });

    await employee.save();
    res.json(employee);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Update employee
router.put('/:id', async (req, res) => {
  const { name, employeeId, email, status, address, age, department, title, level } = req.body;

  // Build employee object
  const employeeFields = {};
  if (name) employeeFields.name = name;
  if (employeeId) employeeFields.employeeId = employeeId;
  if (email) employeeFields.email = email;
  if (status) employeeFields.status = status;
  if (address) employeeFields.address = address;
  if (age) employeeFields.age = age;
  if (department) employeeFields.department = department;
  if (title) employeeFields.title = title;
  if (level) employeeFields.level = level;

  try {
    let employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ msg: 'Employee not found' });
    }

    // Check if updating to an existing employeeId or email
    if (employeeId && employeeId !== employee.employeeId) {
      const existingEmployee = await Employee.findOne({ employeeId });
      if (existingEmployee) {
        return res.status(400).json({ msg: 'Employee ID already in use' });
      }
    }

    if (email && email !== employee.email) {
      const existingEmployee = await Employee.findOne({ email });
      if (existingEmployee) {
        return res.status(400).json({ msg: 'Email already in use' });
      }
    }

    // Update employee
    employee = await Employee.findByIdAndUpdate(
      req.params.id,
      { $set: employeeFields },
      { new: true }
    );

    res.json(employee);
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'Employee not found' });
    }
    res.status(500).send('Server Error');
  }
});

// Delete employee
router.delete('/:id', async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ msg: 'Employee not found' });
    }

    await Employee.findByIdAndDelete(req.params.id);
    res.json({ msg: 'Employee removed' });
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'Employee not found' });
    }
    res.status(500).send('Server Error');
  }
});

module.exports = router;