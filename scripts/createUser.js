const mongoose = require('mongoose');
const User = require('../models/User');
require('dotenv').config();

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB connected successfully!'))
.catch(err => console.error('MongoDB connection error:', err));

// Create a custom user with specific password
async function createCustomUser() {
  try {
    // Check if Timeglobalcrm user already exists
    const existingUser = await User.findOne({ email: 'Timeglobalcrm@gmail.com' });
    
    if (existingUser) {
      console.log('Timeglobalcrm user already exists. Updating password...');
      existingUser.password = 'Timeglobalcrm@123';
      await existingUser.save();
      console.log('Timeglobalcrm password updated successfully!');
    } else {
      // Create new user
      const newUser = new User({
        email: 'Timeglobalcrm@gmail.com',
        password: 'Timeglobalcrm@123',
        name: 'Admin User',
        role: 'admin'
      });

      await newUser.save();
      console.log('Timeglobalcrm user created successfully!');
    }

    // Disconnect from MongoDB
    mongoose.disconnect();
  } catch (error) {
    console.error('Error creating/updating user:', error);
    mongoose.disconnect();
  }
}

// Run the function
createCustomUser();