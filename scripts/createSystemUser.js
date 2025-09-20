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

// Create a system user for AI messages
async function createSystemUser() {
  try {
    // Check if system user already exists
    const existingUser = await User.findOne({ email: 'system@ai.assistant' });
    
    if (existingUser) {
      console.log('System user already exists:', existingUser._id);
      console.log('System User ID:', existingUser._id.toString());
    } else {
      // Create new system user
      const systemUser = new User({
        email: 'system@ai.assistant',
        password: 'system123', // Not used for login
        name: 'AI Assistant',
        role: 'admin'
      });

      await systemUser.save();
      console.log('System user created successfully!');
      console.log('System User ID:', systemUser._id.toString());
    }

    // Disconnect from MongoDB
    mongoose.disconnect();
  } catch (error) {
    console.error('Error creating system user:', error);
    mongoose.disconnect();
  }
}

// Run the function
createSystemUser();