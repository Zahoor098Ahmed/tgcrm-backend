const jwt = require('jsonwebtoken');

// Environment variable for JWT secret (should be in .env file in production)
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-for-development';

module.exports = function(req, res, next) {
  // Get token from header
  const token = req.header('x-auth-token');

  // Check if no token
  if (!token) {
    return res.status(401).json({ 
      success: false, 
      message: 'No token, authentication denied' 
    });
  }

  // Verify token
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ 
      success: false, 
      message: 'Invalid token' 
    });
  }
};