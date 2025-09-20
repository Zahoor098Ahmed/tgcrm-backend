const mongoose = require('mongoose');
const User = require('../models/User');
require('dotenv').config();

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI)
.then(() => console.log('MongoDB connected successfully!'))
.catch(err => console.error('MongoDB connection error:', err));

// Get user ID
async function getUserId() {
  try {
    const user = await User.findOne({ email: 'Timeglobalcrm@gmail.com' });
    
    if (user) {
      console.log('User ID:', user._id.toString());
    } else {
      console.log('User not found');
    }

    // Disconnect from MongoDB
    mongoose.disconnect();
  } catch (error) {
    console.error('Error finding user:', error);
    mongoose.disconnect();
  }
}

// Run the function
getUserId();