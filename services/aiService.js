const axios = require('axios');

class AIService {
  constructor() {
    this.providers = {
      grok: {
        name: 'Grok',
        url: 'https://api.x.ai/v1/chat/completions',
        apiKey: process.env.GROK_API_KEY,
        model: 'grok-beta',
        maxTokens: 4000,
        available: true
      },
      gemini: {
        name: 'Gemini',
        url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent',
        apiKey: process.env.GEMINI_API_KEY,
        model: 'gemini-pro',
        maxTokens: 4000,
        available: true
      },
      chatgpt: {
        name: 'ChatGPT',
        url: 'https://api.openai.com/v1/chat/completions',
        apiKey: process.env.OPENAI_API_KEY,
        model: 'gpt-3.5-turbo',
        maxTokens: 4000,
        available: true
      },
      witai: {
        name: 'Wit.ai',
        url: 'https://api.wit.ai/message',
        apiKey: process.env.WIT_AI_SERVER_TOKEN,
        available: true
      }
    };
    
    this.fallbackOrder = ['grok', 'chatgpt', 'gemini', 'witai'];
    this.rateLimits = new Map();
    this.errorCounts = new Map();
  }

  // Main method to send message with intelligent provider selection
  async sendMessage(message, options = {}) {
    const {
      provider = 'auto',
      temperature = 0.7,
      maxTokens = 4000,
      conversationHistory = [],
      systemPrompt = null,
      files = [],
      websiteUrl = null
    } = options;

    const startTime = Date.now();
    let selectedProvider = provider;
    let response = null;
    let error = null;

    // Auto-select provider if not specified
    if (provider === 'auto') {
      selectedProvider = this.selectBestProvider();
    }

    // Try primary provider
    try {
      response = await this.callProvider(selectedProvider, message, {
        temperature,
        maxTokens,
        conversationHistory,
        systemPrompt,
        files,
        websiteUrl
      });
      
      if (response.success) {
        this.resetErrorCount(selectedProvider);
        return {
          success: true,
          content: response.content,
          provider: selectedProvider,
          processingTime: Date.now() - startTime,
          tokenCount: response.tokenCount || 0,
          cost: this.calculateCost(selectedProvider, response.tokenCount || 0),
          metadata: response.metadata || {}
        };
      }
    } catch (err) {
      error = err;
      this.incrementErrorCount(selectedProvider);
      console.warn(`${selectedProvider} failed:`, err.message);
    }

    // Try fallback providers
    for (const fallbackProvider of this.fallbackOrder) {
      if (fallbackProvider === selectedProvider) continue;
      if (!this.isProviderAvailable(fallbackProvider)) continue;

      try {
        console.log(`Trying fallback provider: ${fallbackProvider}`);
        response = await this.callProvider(fallbackProvider, message, {
          temperature,
          maxTokens,
          conversationHistory,
          systemPrompt,
          files,
          websiteUrl
        });
        
        if (response.success) {
          this.resetErrorCount(fallbackProvider);
          return {
            success: true,
            content: response.content,
            provider: fallbackProvider,
            processingTime: Date.now() - startTime,
            tokenCount: response.tokenCount || 0,
            cost: this.calculateCost(fallbackProvider, response.tokenCount || 0),
            metadata: response.metadata || {},
            fallbackUsed: true,
            originalProvider: selectedProvider
          };
        }
      } catch (err) {
        this.incrementErrorCount(fallbackProvider);
        console.warn(`Fallback ${fallbackProvider} failed:`, err.message);
      }
    }

    // All providers failed, return fallback response
    return {
      success: false,
      content: this.generateFallbackResponse(message),
      provider: 'fallback',
      processingTime: Date.now() - startTime,
      tokenCount: 0,
      cost: 0,
      error: error?.message || 'All AI providers failed',
      fallbackUsed: true
    };
  }

  // Call specific AI provider
  async callProvider(provider, message, options) {
    const providerConfig = this.providers[provider];
    if (!providerConfig || !providerConfig.available) {
      throw new Error(`Provider ${provider} not available`);
    }

    switch (provider) {
      case 'grok':
        return await this.callGrok(message, options);
      case 'gemini':
        return await this.callGemini(message, options);
      case 'chatgpt':
        return await this.callChatGPT(message, options);
      case 'witai':
        return await this.callWitAI(message, options);
      default:
        throw new Error(`Unknown provider: ${provider}`);
    }
  }

  // Grok API implementation
  async callGrok(message, options) {
    const { apiKey, url, model } = this.providers.grok;
    if (!apiKey || apiKey === 'your-grok-api-key-here') {
      throw new Error('Grok API key not configured');
    }

    const messages = this.buildMessageHistory(message, options);
    
    const response = await axios.post(url, {
      model,
      messages,
      temperature: options.temperature || 0.7,
      max_tokens: options.maxTokens || 4000,
      stream: false
    }, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    if (response.data.choices && response.data.choices[0]) {
      return {
        success: true,
        content: response.data.choices[0].message.content,
        tokenCount: response.data.usage?.total_tokens || 0,
        metadata: {
          model: response.data.model,
          finishReason: response.data.choices[0].finish_reason
        }
      };
    }

    throw new Error('Invalid response from Grok API');
  }

  // Gemini API implementation
  async callGemini(message, options) {
    const { apiKey, url } = this.providers.gemini;
    if (!apiKey) {
      throw new Error('Gemini API key not configured');
    }

    const requestBody = {
      contents: [{
        parts: [{ text: this.buildPromptWithHistory(message, options) }]
      }],
      generationConfig: {
        temperature: options.temperature || 0.7,
        maxOutputTokens: options.maxTokens || 4000
      }
    };

    const response = await axios.post(`${url}?key=${apiKey}`, requestBody, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 30000
    });

    if (response.data.candidates && response.data.candidates[0]) {
      const candidate = response.data.candidates[0];
      return {
        success: true,
        content: candidate.content.parts[0].text,
        tokenCount: response.data.usageMetadata?.totalTokenCount || 0,
        metadata: {
          finishReason: candidate.finishReason,
          safetyRatings: candidate.safetyRatings
        }
      };
    }

    throw new Error('Invalid response from Gemini API');
  }

  // ChatGPT API implementation
  async callChatGPT(message, options) {
    const { apiKey, url, model } = this.providers.chatgpt;
    if (!apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const messages = this.buildMessageHistory(message, options);
    
    const response = await axios.post(url, {
      model,
      messages,
      temperature: options.temperature || 0.7,
      max_tokens: options.maxTokens || 4000
    }, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    if (response.data.choices && response.data.choices[0]) {
      return {
        success: true,
        content: response.data.choices[0].message.content,
        tokenCount: response.data.usage?.total_tokens || 0,
        metadata: {
          model: response.data.model,
          finishReason: response.data.choices[0].finish_reason
        }
      };
    }

    throw new Error('Invalid response from ChatGPT API');
  }

  // Wit.ai implementation (for basic NLP)
  async callWitAI(message, options) {
    const { apiKey, url } = this.providers.witai;
    if (!apiKey) {
      throw new Error('Wit.ai token not configured');
    }

    const response = await axios.get(url, {
      params: { q: message },
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    // Wit.ai provides NLP analysis, convert to chat response
    const analysis = response.data;
    const fallbackResponse = this.generateIntelligentFallback(message, analysis);
    
    return {
      success: true,
      content: fallbackResponse,
      tokenCount: 0,
      metadata: {
        entities: analysis.entities,
        intents: analysis.intents,
        traits: analysis.traits
      }
    };
  }

  // Helper methods
  buildMessageHistory(message, options) {
    const messages = [];
    
    // Add system prompt
    if (options.systemPrompt) {
      messages.push({ role: 'system', content: options.systemPrompt });
    } else {
      messages.push({
        role: 'system',
        content: 'You are a helpful AI assistant. Provide accurate, detailed, and helpful responses.'
      });
    }

    // Add conversation history
    if (options.conversationHistory && options.conversationHistory.length > 0) {
      const recentHistory = options.conversationHistory.slice(-10); // Last 10 messages
      messages.push(...recentHistory);
    }

    // Add current message with context
    let enhancedMessage = message;
    if (options.websiteUrl) {
      enhancedMessage += `\n\nWebsite context: ${options.websiteUrl}`;
    }
    if (options.files && options.files.length > 0) {
      enhancedMessage += `\n\nFiles provided: ${options.files.length} file(s)`;
    }

    messages.push({ role: 'user', content: enhancedMessage });
    return messages;
  }

  buildPromptWithHistory(message, options) {
    let prompt = '';
    
    if (options.systemPrompt) {
      prompt += options.systemPrompt + '\n\n';
    }

    if (options.conversationHistory && options.conversationHistory.length > 0) {
      prompt += 'Previous conversation:\n';
      options.conversationHistory.slice(-5).forEach(msg => {
        prompt += `${msg.role}: ${msg.content}\n`;
      });
      prompt += '\n';
    }

    prompt += `User: ${message}`;
    return prompt;
  }

  selectBestProvider() {
    // Select provider based on availability and error rates
    for (const provider of this.fallbackOrder) {
      if (this.isProviderAvailable(provider) && this.getErrorCount(provider) < 3) {
        return provider;
      }
    }
    return this.fallbackOrder[0]; // Default to first provider
  }

  isProviderAvailable(provider) {
    const config = this.providers[provider];
    return config && config.available && config.apiKey && 
           config.apiKey !== `your-${provider}-api-key-here`;
  }

  incrementErrorCount(provider) {
    const current = this.errorCounts.get(provider) || 0;
    this.errorCounts.set(provider, current + 1);
    
    // Temporarily disable provider if too many errors
    if (current >= 5) {
      this.providers[provider].available = false;
      setTimeout(() => {
        this.providers[provider].available = true;
        this.errorCounts.set(provider, 0);
      }, 300000); // 5 minutes
    }
  }

  resetErrorCount(provider) {
    this.errorCounts.set(provider, 0);
  }

  getErrorCount(provider) {
    return this.errorCounts.get(provider) || 0;
  }

  calculateCost(provider, tokenCount) {
    const costs = {
      grok: 0.00001, // Example cost per token
      chatgpt: 0.000002,
      gemini: 0.000001,
      witai: 0
    };
    return (costs[provider] || 0) * tokenCount;
  }

  generateIntelligentFallback(message, witAnalysis) {
    // Generate intelligent response based on Wit.ai analysis and message content
    const entities = witAnalysis?.entities || {};
    const intents = witAnalysis?.intents || [];
    
    // Enhanced response generation based on message content
    const lowerMessage = message.toLowerCase();
    
    // Greeting responses
    if (lowerMessage.includes('hello') || lowerMessage.includes('hi') || lowerMessage.includes('سلام') || lowerMessage.includes('ہیلو')) {
      return 'سلام علیکم! میں آپ کی کیسے مدد کر سکتا ہوں؟ آپ مجھ سے کوئی بھی سوال پوچھ سکتے ہیں۔';
    }
    
    // Question responses
    if (lowerMessage.includes('?') || lowerMessage.includes('کیا') || lowerMessage.includes('کیسے') || lowerMessage.includes('کب') || lowerMessage.includes('کہاں')) {
      return 'یہ ایک اچھا سوال ہے! اگرچہ فی الوقت AI services میں کچھ تکنیکی مسائل ہیں، لیکن میں آپ کی مدد کرنے کی کوشش کروں گا۔ براہ کرم اپنا سوال مزید تفصیل سے بتائیں۔';
    }
    
    // Help requests
    if (lowerMessage.includes('help') || lowerMessage.includes('مدد') || lowerMessage.includes('assistance')) {
      return 'جی ہاں، میں آپ کی مدد کے لیے حاضر ہوں! آپ مجھ سے مختلف قسم کے سوالات پوچھ سکتے ہیں جیسے کہ:\n• عام معلومات\n• تکنیکی مسائل\n• رپورٹ تیاری\n• ڈیٹا تجزیہ\n\nآپ کا کیا سوال ہے؟';
    }
    
    // Thank you responses
    if (lowerMessage.includes('thank') || lowerMessage.includes('شکریہ') || lowerMessage.includes('thanks')) {
      return 'آپ کا بہت شکریہ! اگر آپ کو مزید کوئی مدد چاہیے تو بے جھجک پوچھیں۔';
    }
    
    // Default intelligent response
    return `میں آپ کے پیغام "${message}" کو سمجھ گیا ہوں۔ اگرچہ فی الوقت AI services میں کچھ تکنیکی مسائل ہیں، لیکن میں آپ کی مدد کرنے کی کوشش کر رہا ہوں۔ کیا آپ اپنا سوال مزید واضح کر سکتے ہیں؟`;
  }

  generateFallbackResponse(message) {
    const responses = {
      urdu: [
        'معذرت، فی الوقت AI سروسز دستیاب نہیں ہیں۔ براہ کرم بعد میں کوشش کریں۔',
        'تکنیکی مسئلہ کی وجہ سے AI جواب نہیں دے سکا۔ آپ یہ کام کر سکتے ہیں:',
        '• دستی طور پر ڈیٹا کا جائزہ لیں',
        '• بنیادی رپورٹ تیار کریں',
        '• بعد میں AI سے مدد لیں'
      ],
      english: [
        'I apologize, but AI services are temporarily unavailable. Please try again later.',
        'Due to technical issues, I cannot provide an AI response right now. You can:',
        '• Manually review your data',
        '• Create basic reports',
        '• Try AI assistance later'
      ],
      hindi: [
        'खुशी, AI सेवाएं अस्थायी रूप से अनुपलब्ध हैं। कृपया बाद में प्रयास करें।',
        'तकनीकी समस्याओं के कारण, मैं अभी AI प्रतिक्रिया प्रदान नहीं कर सकता। आप कर सकते हैं:',
        '• मैन्युअल रूप से अपने डेटा की समीक्षा करें',
        '• बुनियादी रिपोर्ट बनाएं',
        '• बाद में AI सहायता का प्रयास करें'
      ]
    };

    // Detect language and return appropriate response
    const language = this.detectLanguage(message);
    const responseArray = responses[language] || responses.english;
    return responseArray.join('\n');
  }

  detectLanguage(text) {
    const urduPattern = /[\u0600-\u06FF]/;
    const hindiPattern = /[\u0900-\u097F]/;
    
    if (urduPattern.test(text)) return 'urdu';
    if (hindiPattern.test(text)) return 'hindi';
    return 'english';
  }

  // Provider status methods
  getProviderStatus() {
    const status = {};
    for (const [name, config] of Object.entries(this.providers)) {
      status[name] = {
        available: config.available,
        hasApiKey: !!config.apiKey && config.apiKey !== `your-${name}-api-key-here`,
        errorCount: this.getErrorCount(name),
        lastUsed: this.rateLimits.get(name) || null
      };
    }
    return status;
  }

  async testProvider(provider) {
    try {
      const response = await this.callProvider(provider, 'Hello, this is a test message.', {
        temperature: 0.1,
        maxTokens: 50
      });
      return { success: true, provider, response: response.content };
    } catch (error) {
      return { success: false, provider, error: error.message };
    }
  }
}

module.exports = new AIService();