class OpenAIService {
  constructor() {
    this.apiKey = null;
    this.baseUrl = 'https://api.openai.com/v1';
    this.isInitialized = false;
    this.categories = [
      'Technology', 'News', 'Entertainment', 'Sports', 'Politics', 
      'Business', 'Science', 'Health', 'Education', 'Culture', 
      'Personal', 'Humor', 'Opinion', 'Other'
    ];
  }

  async initialize() {
    if (this.isInitialized) return;
    
    try {
      const config = await this.getConfig();
      if (!config.openaiApiKey) {
        throw new Error('OpenAI API key not configured');
      }
      
      this.apiKey = config.openaiApiKey;
      this.isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize OpenAI service:', error);
      throw error;
    }
  }

  async getConfig() {
    const result = await chrome.storage.sync.get(['openaiApiKey', 'aiEnabled', 'customCategories']);
    
    // Get categories from Notion database if available
    let categories = this.categories; // fallback
    try {
      const cachedResult = await chrome.storage.local.get(['notionCategories']);
      if (cachedResult.notionCategories && cachedResult.notionCategories.length > 0) {
        categories = cachedResult.notionCategories;
      } else if (result.customCategories) {
        categories = result.customCategories;
      }
    } catch (error) {
      console.warn('Could not get categories from cache, using defaults:', error);
    }
    
    return {
      openaiApiKey: result.openaiApiKey,
      aiEnabled: result.aiEnabled !== false, // Default to true
      customCategories: categories
    };
  }

  async processPost(postData) {
    try {
      await this.initialize();
      const config = await this.getConfig();
      
      if (!config.aiEnabled) {
        return null; // AI processing disabled
      }

      // Use Promise.all to run all AI tasks concurrently for faster processing
      const [summary, category, keywords, sentiment, smartTitle] = await Promise.all([
        this.summarizePost(postData.text),
        this.categorizePost(postData.text, config.customCategories),
        this.extractKeywords(postData.text),
        this.analyzeSentiment(postData.text),
        this.generateSmartTitle(postData.text)
      ]);

      return {
        summary,
        category,
        keywords,
        sentiment,
        smartTitle,
        processedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error processing post with AI:', error);
      return null; // Return null so the post can still be saved without AI data
    }
  }

  async summarizePost(text) {
    if (!text || text.length < 20) {
      return text; // Too short to summarize
    }

    try {
      const response = await this.callOpenAI({
        model: "gpt-5-nano",
        input: `Summarize this social media post in 2-3 concise sentences. Focus on the main point or message:\n\n"${text}"`,
        reasoning: { effort: "minimal" },
        text: { verbosity: "low" }
      });

      return response.output_text.trim();
    } catch (error) {
      console.error('Error summarizing post:', error);
      return text.length > 200 ? text.substring(0, 200) + '...' : text;
    }
  }

  async categorizePost(text, categories) {
    try {
      const categoriesList = categories.join(', ');
      
      const response = await this.callOpenAI({
        model: "gpt-5-nano",
        input: `Classify this social media post into exactly ONE category from this list: ${categoriesList}

Post: "${text}"

Respond with only the category name, nothing else.`,
        reasoning: { effort: "minimal" },
        text: { verbosity: "low" }
      });

      const category = response.output_text.trim();
      
      // Validate the response is one of our categories
      if (categories.includes(category)) {
        return category;
      }
      
      // Fallback: find the closest match
      const lowerCategory = category.toLowerCase();
      const match = categories.find(cat => 
        cat.toLowerCase() === lowerCategory || 
        cat.toLowerCase().includes(lowerCategory) ||
        lowerCategory.includes(cat.toLowerCase())
      );
      
      return match || 'Other';
    } catch (error) {
      console.error('Error categorizing post:', error);
      return 'Other';
    }
  }

  async extractKeywords(text) {
    try {
      const response = await this.callOpenAI({
        model: "gpt-5-nano",
        input: `Extract 3-5 key topics or keywords from this social media post. Return only the keywords separated by commas:

"${text}"`,
        reasoning: { effort: "minimal" },
        text: { verbosity: "low" }
      });

      const keywords = response.output_text.trim()
        .split(',')
        .map(keyword => keyword.trim())
        .filter(keyword => keyword.length > 0 && keyword.length < 30)
        .slice(0, 5); // Limit to 5 keywords

      return keywords;
    } catch (error) {
      console.error('Error extracting keywords:', error);
      // Fallback: extract hashtags and mentions
      const hashtags = Array.from(text.matchAll(/#(\w+)/g)).map(match => match[1]);
      const mentions = Array.from(text.matchAll(/@(\w+)/g)).map(match => `@${match[1]}`);
      return [...hashtags, ...mentions].slice(0, 5);
    }
  }

  async analyzeSentiment(text) {
    try {
      const response = await this.callOpenAI({
        model: "gpt-5-nano",
        input: `Analyze the sentiment of this social media post. Respond with exactly one word: "Positive", "Negative", or "Neutral":

"${text}"`,
        reasoning: { effort: "minimal" },
        text: { verbosity: "low" }
      });

      const sentiment = response.output_text.trim();
      
      if (['Positive', 'Negative', 'Neutral'].includes(sentiment)) {
        return sentiment;
      }
      
      return 'Neutral'; // Default fallback
    } catch (error) {
      console.error('Error analyzing sentiment:', error);
      return 'Neutral';
    }
  }

  async generateSmartTitle(text) {
    if (!text || text.length < 10) {
      return null;
    }

    try {
      const response = await this.callOpenAI({
        model: "gpt-5-nano",
        input: `Create a concise 3-5 word title for this social media post that captures its main topic. Be specific and descriptive, avoid generic words:

"${text}"

Examples:
- "Just launched our new AI product!" → "AI Product Launch"
- "Working from coffee shop today" → "Coffee Shop Work"
- "Breaking: Apple announces iPhone" → "Apple iPhone Announcement"

Respond with only the title, nothing else.`,
        reasoning: { effort: "minimal" },
        text: { verbosity: "low" }
      });

      const title = response.output_text.trim();
      
      // Validate the title is reasonable (3-50 characters, not too generic)
      if (title && title.length >= 3 && title.length <= 50 && !title.toLowerCase().includes('post')) {
        return title;
      }
      
      return null;
    } catch (error) {
      console.error('Error generating smart title:', error);
      return null;
    }
  }

  // Cache management to avoid re-processing identical posts
  generateCacheKey(text) {
    // Simple hash function for caching
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return `ai_cache_${Math.abs(hash)}`;
  }

  async getCachedResult(text) {
    const cacheKey = this.generateCacheKey(text);
    const result = await chrome.storage.local.get([cacheKey]);
    
    if (result[cacheKey]) {
      const cached = result[cacheKey];
      // Check if cached result is less than 24 hours old
      if (Date.now() - cached.timestamp < 24 * 60 * 60 * 1000) {
        return cached.data;
      }
    }
    
    return null;
  }

  async setCachedResult(text, data) {
    const cacheKey = this.generateCacheKey(text);
    await chrome.storage.local.set({
      [cacheKey]: {
        data,
        timestamp: Date.now()
      }
    });
  }

  async processPostWithCache(postData) {
    if (!postData.text) return null;
    
    // Check cache first
    const cached = await this.getCachedResult(postData.text);
    if (cached) {
      return cached;
    }
    
    // Process with AI
    const result = await this.processPost(postData);
    
    // Cache the result
    if (result) {
      await this.setCachedResult(postData.text, result);
    }
    
    return result;
  }

  async callOpenAI(requestBody) {
    try {
      await this.initialize();
      
      const response = await fetch(`${this.baseUrl}/responses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        let errorMessage = `OpenAI API error: ${response.status}`;
        try {
          const error = await response.json();
          errorMessage = error.error?.message || errorMessage;
        } catch (e) {
          // If can't parse JSON, use status message
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();
      console.log('OpenAI response:', result);
      
      // Handle Responses API format
      if (result.output && result.output.length > 0) {
        const firstOutput = result.output[0];
        if (firstOutput.type === 'message' && firstOutput.content && firstOutput.content.length > 0) {
          const textContent = firstOutput.content.find(c => c.type === 'output_text');
          if (textContent && textContent.text) {
            return { output_text: textContent.text };
          }
        }
      }
      
      // Fallback for other formats
      if (result.output_text) {
        return result;
      } else if (result.choices && result.choices[0] && result.choices[0].message) {
        return { output_text: result.choices[0].message.content };
      } else {
        console.error('Unexpected OpenAI response format:', result);
        throw new Error('Unexpected response format from OpenAI API');
      }
    } catch (error) {
      console.error('OpenAI API call failed:', error);
      throw error;
    }
  }
}

// Export for use in service worker
if (typeof globalThis !== 'undefined') {
  globalThis.OpenAIService = OpenAIService;
}