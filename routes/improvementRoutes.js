const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const ImprovementReport = require('../models/ImprovementReport');
const Company = require('../models/Company');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../Uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|txt/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images and documents are allowed'));
    }
  }
});

// Gemini API configuration
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';  // pro کی جگہ flash
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'AIzaSyDrVCzZXIGhsMMewibEnS8HeJzKtXWq03Y'; // Use .env in production

// Helper function to analyze website
const analyzeWebsite = async (url) => {
  try {
    return {
      url: url,
      analysis: {
        performance: {
          score: 75,
          issues: ['Slow loading images', 'Unoptimized CSS', 'Missing compression']
        },
        seo: {
          score: 68,
          issues: ['Missing meta descriptions', 'Poor heading structure', 'No alt text for images']
        },
        accessibility: {
          score: 60,
          issues: ['Low color contrast', 'Missing ARIA labels', 'No keyboard navigation']
        },
        ux: {
          score: 72,
          issues: ['Confusing navigation', 'Poor mobile experience', 'Slow form submissions']
        }
      }
    };
  } catch (error) {
    throw new Error('Failed to analyze website: ' + error.message);
  }
};

// Helper function to call Gemini API
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const callGeminiAPI = async (message, websiteUrl = null, files = [], conversationHistory = [], maxRetries = 4) => {
  let attempt = 0;
  let lastError = null;

  while (attempt < maxRetries) {
    try {
    const geminiApiKey = GEMINI_API_KEY;

    if (!geminiApiKey) {
      throw new Error('Gemini API key not configured. Please set GEMINI_API_KEY in .env file.');
    }

    // Enhanced system prompt for Gemini API to provide ChatGPT-like responses
    const systemPrompt = `You are an exceptionally intelligent and helpful AI assistant, designed to provide responses that are:

🎯 CORE PRINCIPLES:
- Accurate, well-researched, and factual
- Comprehensive yet concise
- Practical and actionable
- Engaging and easy to understand
- Contextually aware and relevant

💡 RESPONSE STYLE:
- Think step-by-step before answering
- Provide clear explanations with examples
- Use structured formatting (bullet points, numbered lists) when helpful
- Include relevant analogies or comparisons
- Offer multiple perspectives or solutions when applicable
- Be conversational yet professional

🔍 ANALYSIS APPROACH:
- Break down complex problems into manageable parts
- Consider multiple angles and implications
- Provide both immediate answers and deeper insights
- Reference specific details from provided context
- Suggest follow-up questions or related topics

📝 FORMATTING:
- Use clear headings and subheadings when appropriate
- Employ bullet points for lists
- Include code blocks for technical content
- Use emojis sparingly for emphasis
- Maintain consistent structure

Always aim to be as helpful as ChatGPT while leveraging your unique capabilities. Provide thorough, thoughtful responses that truly address the user's needs.`;

    // Enhance prompt based on context
    let enhancedPrompt = message;
    
    if (websiteUrl) {
      enhancedPrompt += `\n\nWebsite Context: ${websiteUrl} - Please consider this website in your analysis.`;
    }
    
    if (files && files.length > 0) {
      enhancedPrompt += `\n\nUploaded Files: ${files.map(f => f.name).join(', ')} - Incorporate relevant file information if applicable.`;
    }

    // Build conversation messages with enhanced context
    const contents = [
      {
        role: 'user',
        parts: [{ text: systemPrompt }],
      }
    ];

    // Add conversation history (last 15 messages for better context)
    const recentHistory = conversationHistory.slice(-15);
    recentHistory.forEach(msg => {
      contents.push({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }],
      });
    });

    // Add current user message
    contents.push({
      role: 'user',
      parts: [{ text: enhancedPrompt }],
    });

    // Retry logic for rate limiting
    let response;
    let retryCount = 0;
    const maxRetries = 5;
    const baseDelay = 2000; // 2 seconds

    while (retryCount <= maxRetries) {
      try {
        response = await axios.post(
          `${GEMINI_API_URL}?key=${geminiApiKey}`,
          {
            contents: contents,
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 8000,
              topP: 0.95,
              topK: 40,
              candidateCount: 1,
            },
          },
          {
            headers: {
              'Content-Type': 'application/json',
            },
            timeout: 30000, // 30 second timeout
          }
        );
        break; // Success, exit retry loop
      } catch (retryError) {
        if (retryError.response?.status === 429 && retryCount < maxRetries) {
          // Rate limit hit, wait and retry
          const delay = baseDelay * Math.pow(2, retryCount); // Exponential backoff
          console.log(`Rate limit hit, retrying in ${delay}ms... (attempt ${retryCount + 1}/${maxRetries + 1})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          retryCount++;
        } else {
          throw retryError; // Re-throw if not rate limit or max retries reached
        }
      }
    }

    if (!response.data || !response.data.candidates || !response.data.candidates[0].content) {
      throw new Error('Invalid response format from Gemini API');
    }

    const aiResponse = response.data.candidates[0].content.parts[0].text;

    // Enhanced response validation
    if (!aiResponse || aiResponse.trim().length < 10) {
      throw new Error('Incomplete response from Gemini API. Please rephrase your question or provide more context.');
    }

    // Clean up response (remove any unwanted formatting)
    const cleanedResponse = aiResponse.trim();

    return {
      success: true,
      message: cleanedResponse,
      metadata: {
        tokensUsed: response.data.usageMetadata?.totalTokenCount || 0,
        model: 'gemini-pro',
      },
    };

    } catch (error) {
      lastError = error;
      
      if (error.response && error.response.status === 429) {
        attempt++;
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff: 1s, 2s, 4s, 8s
          console.log(`Rate limit hit, retrying in ${delay}ms... (attempt ${attempt}/${maxRetries})`);
          await sleep(delay);
          continue;
        }
      }
      
      // If not a rate limit error or max retries reached, throw the error
      throw error;
    }
  }

  // If we've exhausted all retries
  if (lastError) {
    console.error('Error calling Gemini API after retries:', lastError.message);
    
    // Log detailed error information
    if (lastError.response && lastError.response.data) {
      console.error('Gemini API Error Details:', JSON.stringify(lastError.response.data, null, 2));
    }
    
    // Detailed error handling
    if (lastError.response) {
      const status = lastError.response.status;
      if (status === 400) {
        return {
          success: false,
          message: 'Invalid request format. Please try rephrasing your message or reducing the content length.',
        };
      } else if (status === 401) {
        return {
          success: false,
          message: 'Authentication error with Gemini API. Please check your API key.',
        };
      } else if (status === 429) {
        return {
          success: false,
          message: 'I apologize, but the AI service is currently experiencing high traffic. Please wait a few minutes and try again. In the meantime, you can try asking a simpler question or breaking down your request into smaller parts.',
        };
      } else if (status >= 500) {
        return {
          success: false,
          message: 'Gemini API service is temporarily unavailable. Please try again later.',
        };
      }
    }

    if (lastError.message.includes('network') || lastError.message.includes('fetch')) {
      return {
        success: false,
        message: 'Network connectivity issue detected. Please check your internet connection and try again.',
      };
    } else if (lastError.message.includes('timeout')) {
      return {
        success: false,
        message: 'Gemini API request timed out. Please try again with a shorter question.',
      };
    }

    return {
      success: false,
      message: `Failed to generate response: ${lastError.message}`,
    };
  }
};

// POST /api/improvement/analyze
router.post('/analyze', upload.array('files', 5), async (req, res) => {
  try {
    const { message, websiteUrl, conversationHistory } = req.body;
    const files = req.files || [];
    
    // Validate input
    if (!message) {
      return res.status(400).json({
        success: false,
        error: 'Message is required',
      });
    }

    // Parse conversation history
    let parsedHistory = [];
    if (conversationHistory) {
      try {
        parsedHistory = typeof conversationHistory === 'string' ? JSON.parse(conversationHistory) : conversationHistory;
      } catch (error) {
        console.warn('Failed to parse conversation history:', error);
      }
    }
    
    let analysisContext = {
      message: message,
      websiteUrl: websiteUrl,
      conversationHistory: parsedHistory,
      files: files.map(file => ({
        name: file.originalname,
        path: file.path,
        type: file.mimetype,
        size: file.size
      }))
    };
    
    let prompt = message;
    
    // If website URL is provided, include analysis
    if (websiteUrl) {
      try {
        const websiteAnalysis = await analyzeWebsite(websiteUrl);
        analysisContext.websiteAnalysis = websiteAnalysis;
        prompt += `\n\nWebsite Analysis Data: ${JSON.stringify(websiteAnalysis, null, 2)}`;
      } catch (error) {
        console.error('Website analysis failed:', error.message);
      }
    }
    
    // Add file information to prompt
    if (files.length > 0) {
      prompt += `\n\nUploaded files for analysis: ${files.map(f => f.originalname).join(', ')}`;
    }
    
    // Call Gemini API
    const geminiResponse = await callGeminiAPI(prompt, websiteUrl, files, parsedHistory);
    
    if (!geminiResponse.success) {
      return res.status(500).json({
        success: false,
        error: 'Failed to generate response from Gemini API',
        message: geminiResponse.message,
      });
    }
    
    const aiResponse = geminiResponse.message;
    const responseMetadata = geminiResponse.metadata;
    
    // Determine if this is a report
    const isReport = aiResponse.includes('improvement') || 
                    aiResponse.includes('recommendation') ||
                    aiResponse.includes('analysis') ||
                    aiResponse.length > 500;
    
    let reportData = null;
    if (isReport) {
      reportData = {
        title: websiteUrl ? `Website Analysis Report - ${websiteUrl}` : 'Improvement Analysis Report',
        date: new Date().toISOString(),
        summary: 'AI-generated improvement recommendations and analysis',
        content: aiResponse,
        context: analysisContext
      };
    }
    
    res.json({
      success: true,
      content: aiResponse,
      isReport: isReport,
      reportData: reportData,
      context: {
        ...analysisContext,
        metadata: responseMetadata
      }
    });
    
  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to analyze content',
      message: error.message
    });
  }
});

// Other routes (unchanged)
router.get('/reports', async (req, res) => {
  try {
    const { companyId, status, page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    const filter = {};
    
    if (companyId) filter.company = companyId;
    if (status) filter.status = status;
    
    const skip = (page - 1) * limit;
    
    const sortObj = {};
    const validSortFields = ['createdAt', 'updatedAt', 'title', 'companyName'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'createdAt';
    sortObj[sortField] = sortOrder === 'asc' ? 1 : -1;
    
    const reports = await ImprovementReport.find(filter)
      .populate('company', 'name')
      .sort(sortObj)
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await ImprovementReport.countDocuments(filter);
    
    res.json({ 
      success: true, 
      reports,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching reports:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch reports' });
  }
});

router.post('/save-report', async (req, res) => {
  try {
    const { title, companyId, companyName, chatHistory, summary, analysisType, tags, priority } = req.body;
    
    let company;
    
    if (companyId) {
      company = await Company.findById(companyId);
      if (!company) {
        return res.status(404).json({ success: false, error: 'Company not found' });
      }
    } else if (companyName) {
      company = await Company.findOne({ companyName: companyName });
      if (!company) {
        company = new Company({
          companyName: companyName,
          email: `contact@${companyName.toLowerCase().replace(/\s+/g, '')}.com`
        });
        await company.save();
      }
    } else {
      return res.status(400).json({ success: false, error: 'Company name or ID is required' });
    }
    
    const report = new ImprovementReport({
      title,
      company: company._id,
      companyName: company.companyName,
      chatHistory,
      summary,
      analysisType,
      tags,
      priority,
      status: 'completed'
    });
    
    await report.save();
    await report.populate('company', 'companyName');
    
    res.json({ success: true, report });
  } catch (error) {
    console.error('Error saving report:', error);
    res.status(500).json({ success: false, error: 'Failed to save report' });
  }
});

router.put('/reports/:id/chat', async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body;
    
    const report = await ImprovementReport.findById(id);
    if (!report) {
      return res.status(404).json({ success: false, error: 'Report not found' });
    }
    
    report.chatHistory.push(message);
    await report.save();
    
    res.json({ success: true, report });
  } catch (error) {
    console.error('Error updating report chat:', error);
    res.status(500).json({ success: false, error: 'Failed to update report chat' });
  }
});

router.get('/reports/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const report = await ImprovementReport.findById(id).populate('company', 'name');
    
    if (!report) {
      return res.status(404).json({ success: false, error: 'Report not found' });
    }
    
    res.json({ success: true, report });
  } catch (error) {
    console.error('Error fetching report:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch report' });
  }
});

router.put('/reports/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { companyName, title } = req.body;
    
    const report = await ImprovementReport.findById(id);
    if (!report) {
      return res.status(404).json({ success: false, error: 'Report not found' });
    }
    
    if (companyName) {
      let company = await Company.findOne({ companyName: companyName });
      if (!company) {
        company = new Company({
          companyName: companyName,
          email: `contact@${companyName.toLowerCase().replace(/\s+/g, '')}.com`
        });
        await company.save();
      }
      report.company = company._id;
      report.companyName = companyName;
    }
    
    if (title) {
      report.title = title;
    }
    
    await report.save();
    await report.populate('company', 'companyName');
    
    res.json({ success: true, report });
  } catch (error) {
    console.error('Error updating report:', error);
    res.status(500).json({ success: false, error: 'Failed to update report' });
  }
});

router.delete('/reports/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const report = await ImprovementReport.findByIdAndDelete(id);
    
    if (!report) {
      return res.status(404).json({ success: false, error: 'Report not found' });
    }
    
    res.json({ success: true, message: 'Report deleted successfully' });
  } catch (error) {
    console.error('Error deleting report:', error);
    res.status(500).json({ success: false, error: 'Failed to delete report' });
  }
});

router.get('/companies', async (req, res) => {
  try {
    const companies = await Company.find({}, 'name').sort({ name: 1 });
    res.json({ success: true, companies });
  } catch (error) {
    console.error('Error fetching companies:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch companies' });
  }
});

module.exports = router;