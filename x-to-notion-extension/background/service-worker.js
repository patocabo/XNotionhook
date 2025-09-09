// Import OpenAI service
try {
  importScripts('openai-service.js');
  console.log('OpenAI service loaded successfully');
} catch (error) {
  console.error('Failed to load OpenAI service:', error);
}

class NotionAPI {
  constructor() {
    this.baseUrl = 'https://api.notion.com/v1';
    this.version = '2022-06-28';
    this.openaiService = new OpenAIService();
  }

  async makeRequest(endpoint, options = {}) {
    const config = await this.getConfig();
    if (!config.token) {
      throw new Error('Notion token not configured');
    }

    const url = `${this.baseUrl}${endpoint}`;
    const response = await fetch(url, {
      method: options.method || 'GET',
      headers: {
        'Authorization': `Bearer ${config.token}`,
        'Content-Type': 'application/json',
        'Notion-Version': this.version,
        ...options.headers
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });

    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after') || '1';
      await this.delay(parseInt(retryAfter) * 1000);
      return this.makeRequest(endpoint, options);
    }

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || `API request failed: ${response.status}`);
    }

    return data;
  }

  async getConfig() {
    const result = await chrome.storage.sync.get(['notionToken', 'databaseId']);
    return {
      token: result.notionToken,
      databaseId: result.databaseId
    };
  }

  async createPage(properties) {
    const config = await this.getConfig();
    return this.makeRequest('/pages', {
      method: 'POST',
      body: {
        parent: { database_id: config.databaseId },
        properties
      }
    });
  }

  async getDatabase(databaseId) {
    return this.makeRequest(`/databases/${databaseId}`);
  }

  async fetchDatabaseCategories(databaseId = null) {
    try {
      const config = await this.getConfig();
      const dbId = databaseId || config.databaseId;
      
      if (!dbId) {
        console.warn('No database ID available for fetching categories');
        return [];
      }

      const database = await this.getDatabase(dbId);
      
      // Check if Category property exists and is a select type
      if (database.properties && database.properties['Category']) {
        const categoryProp = database.properties['Category'];
        
        if (categoryProp.type === 'select' && categoryProp.select && categoryProp.select.options) {
          const categories = categoryProp.select.options.map(option => option.name);
          console.log('Fetched categories from Notion:', categories);
          
          // Cache the categories
          await this.cacheCategories(categories);
          
          return categories;
        }
      }
      
      console.warn('No Category select field found in database');
      return [];
    } catch (error) {
      console.error('Error fetching database categories:', error);
      return [];
    }
  }

  async cacheCategories(categories) {
    try {
      await chrome.storage.local.set({
        notionCategories: categories,
        categoriesLastFetched: Date.now()
      });
      console.log('Categories cached successfully:', categories);
    } catch (error) {
      console.error('Error caching categories:', error);
    }
  }

  async getCachedCategories() {
    try {
      const result = await chrome.storage.local.get(['notionCategories', 'categoriesLastFetched']);
      
      // Check if categories are less than 1 hour old
      const oneHour = 60 * 60 * 1000;
      const isFresh = result.categoriesLastFetched && 
                      (Date.now() - result.categoriesLastFetched < oneHour);
      
      if (result.notionCategories && isFresh) {
        return result.notionCategories;
      }
      
      // Categories are stale or don't exist, fetch fresh ones
      return await this.fetchDatabaseCategories();
    } catch (error) {
      console.error('Error getting cached categories:', error);
      return [];
    }
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  formatPostProperties(postData, aiData = null) {
    const title = this.generateSmartTitle(postData, aiData);
    
    const properties = {
      'Title': {
        title: [{ text: { content: title } }]
      },
      'Tweet Text': {
        rich_text: [{ text: { content: postData.text || '' } }]
      },
      'Username': {
        rich_text: [{ text: { content: postData.username || '' } }]
      },
      'Handle': {
        rich_text: [{ text: { content: postData.handle || '' } }]
      },
      'Tweet URL': {
        url: postData.postUrl || ''
      },
      'Tweeted At': {
        date: postData.timestamp ? { start: postData.timestamp } : null
      },
      'Platform': {
        select: { name: 'X/Twitter' }
      },
      'Saved At': {
        date: { start: new Date().toISOString() }
      },
      'Character Count': {
        number: postData.text ? postData.text.length : 0
      }
    };

    // Add AI-generated fields if available
    if (aiData) {
      console.log('Adding AI data to Notion properties:', aiData);
      
      // Add AI Summary if available
      if (aiData.summary) {
        properties['AI Summary'] = {
          rich_text: [{ text: { content: aiData.summary } }]
        };
      }
      
      // Add Category if available
      if (aiData.category) {
        properties['Category'] = {
          select: { name: aiData.category }
        };
      }
      
      // Add Keywords if available
      if (aiData.keywords && aiData.keywords.length > 0) {
        properties['Keywords'] = {
          multi_select: aiData.keywords.map(keyword => ({ name: keyword.substring(0, 100) })) // Limit keyword length
        };
      }
      
      // Add Sentiment if available
      if (aiData.sentiment) {
        properties['Sentiment'] = {
          select: { name: aiData.sentiment }
        };
      }
      
      // Mark as AI processed
      properties['AI Processed'] = {
        checkbox: true
      };
      
      properties['AI Processed At'] = {
        date: { start: aiData.processedAt || new Date().toISOString() }
      };
    } else {
      // Mark as not AI processed
      properties['AI Processed'] = {
        checkbox: false
      };
    }

    return properties;
  }

  generateSmartTitle(postData, aiData = null) {
    const text = postData.text || '';
    const username = postData.username || '';
    
    // Priority 1: Use AI-generated smart title if available
    if (aiData && aiData.smartTitle) {
      return aiData.smartTitle;
    }
    
    // Priority 2: If AI provided a summary, try to extract title from it
    if (aiData && aiData.summary) {
      const titleFromAI = this.extractTitleFromSummary(aiData.summary);
      if (titleFromAI) return titleFromAI;
    }
    
    // Strategy 1: Use hashtags (most descriptive)
    if (postData.hashtags && postData.hashtags.length > 0) {
      const hashtagTitle = postData.hashtags.slice(0, 3).join(' ');
      if (hashtagTitle.length <= 50) {
        return hashtagTitle;
      }
    }
    
    // Strategy 2: Mentions - check if it's a reply or mention
    if (postData.mentions && postData.mentions.length > 0) {
      const mention = postData.mentions[0];
      if (text.toLowerCase().includes('what') || text.includes('?')) {
        return `${mention} Question`;
      }
      return `${mention} Mention`;
    }
    
    // Strategy 3: Check for common patterns
    const patterns = [
      { pattern: /^breaking[:\s]/i, title: 'Breaking News' },
      { pattern: /^announcement[:\s]/i, title: 'Announcement' },
      { pattern: /^reminder[:\s]/i, title: 'Reminder' },
      { pattern: /^thread[:\s]/i, title: 'Thread' },
      { pattern: /^update[:\s]/i, title: 'Update' }
    ];
    
    for (const {pattern, title} of patterns) {
      if (pattern.test(text)) {
        const words = this.extractKeyWords(text);
        return words.length > 0 ? `${title}: ${words.slice(0, 2).join(' ')}` : title;
      }
    }
    
    // Strategy 4: Extract key words from the beginning
    const keyWords = this.extractKeyWords(text);
    if (keyWords.length >= 2) {
      const title = keyWords.slice(0, 4).join(' ');
      if (title.length <= 50) {
        return this.capitalizeTitle(title);
      }
    }
    
    // Strategy 5: Use category if available from AI
    if (aiData && aiData.category && aiData.category !== 'Other') {
      return `${aiData.category} Post`;
    }
    
    // Strategy 6: Use username + Post
    if (username) {
      return `${username} Post`;
    }
    
    // Final fallback
    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `X Post ${today}`;
  }
  
  extractTitleFromSummary(summary) {
    // Try to get the main topic from the first sentence of the summary
    const firstSentence = summary.split('.')[0];
    const words = this.extractKeyWords(firstSentence);
    if (words.length >= 2) {
      const title = words.slice(0, 4).join(' ');
      if (title.length <= 50) {
        return this.capitalizeTitle(title);
      }
    }
    return null;
  }
  
  extractKeyWords(text) {
    if (!text) return [];
    
    // Remove common stop words and extract meaningful words
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 
      'of', 'with', 'by', 'is', 'are', 'was', 'were', 'been', 'be', 'have', 
      'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
      'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 
      'they', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'me', 'him',
      'her', 'us', 'them', 'just', 'very', 'so', 'too', 'really', 'now'
    ]);
    
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ') // Remove punctuation
      .split(/\s+/)
      .filter(word => 
        word.length > 2 && 
        !stopWords.has(word) && 
        !word.match(/^\d+$/) // Remove pure numbers
      )
      .slice(0, 10); // Limit to first 10 meaningful words
  }
  
  capitalizeTitle(title) {
    return title
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }
  
  truncateText(text, maxLength) {
    if (!text || text.length <= maxLength) return text;
    return text.substring(0, maxLength - 3) + '...';
  }
}

class ServiceWorker {
  constructor() {
    console.log('Service Worker initializing...');
    this.notion = new NotionAPI();
    this.setupMessageHandlers();
    console.log('Service Worker initialized successfully');
  }

  setupMessageHandlers() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true;
    });

    chrome.runtime.onInstalled.addListener((details) => {
      if (details.reason === 'install') {
        chrome.runtime.openOptionsPage();
      }
    });
  }

  async handleMessage(message, sender, sendResponse) {
    console.log('Received message:', message.action, message.data ? 'with data' : 'no data');
    try {
      switch (message.action) {
        case 'savePost':
          const result = await this.savePost(message.data);
          console.log('Save result:', result);
          sendResponse(result);
          break;

        case 'saveBatchPosts':
          const batchResult = await this.saveBatchPosts(message.data);
          sendResponse(batchResult);
          break;

        case 'testConnection':
          const testResult = await this.testNotionConnection();
          sendResponse(testResult);
          break;

        case 'getDatabaseInfo':
          const dbInfo = await this.getDatabaseInfo(message.databaseId);
          sendResponse(dbInfo);
          break;

        case 'syncCategories':
          const categories = await this.notion.fetchDatabaseCategories();
          sendResponse({ success: true, categories });
          break;

        case 'getCategories':
          const cachedCategories = await this.notion.getCachedCategories();
          sendResponse({ success: true, categories: cachedCategories });
          break;

        case 'updateBatchCount':
          chrome.runtime.sendMessage(message);
          sendResponse({ success: true });
          break;

        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  async savePost(postData) {
    console.log('Starting savePost with data:', postData);
    try {
      // Check if we have basic configuration
      const config = await this.notion.getConfig();
      console.log('Notion config check:', { hasToken: !!config.token, hasDatabaseId: !!config.databaseId });
      
      if (!config.token || !config.databaseId) {
        throw new Error('Notion token or database ID not configured. Please check your settings.');
      }

      // Process post with AI
      let aiData = null;
      try {
        console.log('Starting AI processing...');
        aiData = await this.notion.openaiService.processPostWithCache(postData);
        console.log('AI processing result:', aiData ? 'success' : 'skipped');
      } catch (aiError) {
        console.warn('AI processing failed, saving post without AI data:', aiError.message);
      }
      
      console.log('Creating Notion page...');
      const properties = this.notion.formatPostProperties(postData, aiData);
      
      let result;
      let usedAiData = aiData;
      let warning = null;
      
      try {
        result = await this.notion.createPage(properties);
        console.log('Notion page created:', result.id);
      } catch (notionError) {
        // If error contains "not a property that exists", try again without AI properties
        if (notionError.message && notionError.message.includes('not a property that exists')) {
          console.warn('Database missing AI properties, retrying without AI data...');
          const basicProperties = this.notion.formatPostProperties(postData, null);
          result = await this.notion.createPage(basicProperties);
          console.log('Notion page created without AI data:', result.id);
          usedAiData = null;
          warning = 'Saved without AI data - database missing AI properties';
        } else {
          throw notionError;
        }
      }
      
      await this.addToRecentSaves(postData, usedAiData);
      
      return { 
        success: true, 
        pageId: result.id,
        url: result.url,
        aiProcessed: !!usedAiData,
        warning: warning
      };
    } catch (error) {
      console.error('Error saving post:', error);
      return { 
        success: false, 
        error: error.message 
      };
    }
  }

  async saveBatchPosts(postsData) {
    try {
      const results = [];
      const batchSize = 3;
      
      for (let i = 0; i < postsData.length; i += batchSize) {
        const batch = postsData.slice(i, i + batchSize);
        const batchPromises = batch.map(postData => 
          this.savePost(postData).catch(error => ({
            success: false,
            error: error.message,
            postData
          }))
        );
        
        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);
        
        if (i + batchSize < postsData.length) {
          await this.notion.delay(1000);
        }
      }
      
      const successful = results.filter(r => r.success).length;
      const failed = results.length - successful;
      
      if (successful > 0) {
        return {
          success: true,
          message: `Successfully saved ${successful} posts` + 
                   (failed > 0 ? ` (${failed} failed)` : ''),
          results
        };
      } else {
        return {
          success: false,
          error: `Failed to save all ${results.length} posts`,
          results
        };
      }
    } catch (error) {
      console.error('Error saving batch posts:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async testNotionConnection() {
    try {
      const config = await this.notion.getConfig();
      if (!config.token || !config.databaseId) {
        return {
          success: false,
          error: 'Configuration incomplete'
        };
      }

      const database = await this.notion.getDatabase(config.databaseId);
      
      return {
        success: true,
        database: {
          id: database.id,
          title: database.title[0]?.plain_text || 'Unnamed Database',
          properties: Object.keys(database.properties)
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getDatabaseInfo(databaseId) {
    try {
      const database = await this.notion.getDatabase(databaseId);
      return {
        success: true,
        database: {
          id: database.id,
          title: database.title[0]?.plain_text || 'Unnamed Database',
          properties: Object.keys(database.properties)
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async addToRecentSaves(postData, aiData = null) {
    try {
      const result = await chrome.storage.local.get(['recentSaves']);
      const recentSaves = result.recentSaves || [];
      
      const saveEntry = {
        text: postData.text,
        username: postData.username,
        handle: postData.handle,
        postUrl: postData.postUrl,
        savedAt: new Date().toISOString(),
        aiProcessed: !!aiData,
        summary: aiData?.summary,
        category: aiData?.category
      };
      
      recentSaves.unshift(saveEntry);
      
      if (recentSaves.length > 10) {
        recentSaves.splice(10);
      }
      
      await chrome.storage.local.set({ recentSaves });
    } catch (error) {
      console.error('Error adding to recent saves:', error);
    }
  }
}

const serviceWorker = new ServiceWorker();

// Auto-sync categories on extension startup
chrome.runtime.onStartup.addListener(async () => {
  console.log('Extension startup - syncing categories...');
  await serviceWorker.notion.getCachedCategories();
});

// Also sync when extension is installed/updated
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    chrome.runtime.openOptionsPage();
  }
  // Sync categories on install/update
  console.log('Extension installed/updated - syncing categories...');
  setTimeout(async () => {
    await serviceWorker.notion.getCachedCategories();
  }, 2000); // Wait a bit for user to configure settings
});