class OptionsManager {
  constructor() {
    this.currentSettings = {};
    this.init();
  }

  async init() {
    this.bindEvents();
    await this.loadSettings();
    await this.updateConnectionStatus();
  }

  bindEvents() {
    document.getElementById('create-database-btn').addEventListener('click', () => {
      this.showDatabaseForm('create');
    });

    document.getElementById('use-existing-btn').addEventListener('click', () => {
      this.showDatabaseForm('existing');
    });

    document.getElementById('create-db-submit').addEventListener('click', () => {
      this.createDatabase();
    });

    document.getElementById('connect-db-submit').addEventListener('click', () => {
      this.connectExistingDatabase();
    });

    document.getElementById('test-connection-btn').addEventListener('click', () => {
      this.testConnection();
    });

    document.getElementById('save-settings-btn').addEventListener('click', () => {
      this.saveSettings();
    });

    document.getElementById('clear-settings-btn').addEventListener('click', () => {
      this.clearSettings();
    });

    document.querySelector('.notification-close').addEventListener('click', () => {
      this.hideNotification();
    });

    document.getElementById('notion-token').addEventListener('input', () => {
      this.validateToken();
    });

    // AI settings event handlers
    document.getElementById('ai-enabled').addEventListener('change', (e) => {
      this.toggleAISettings(e.target.checked);
    });

    document.getElementById('openai-token').addEventListener('input', () => {
      this.validateOpenAIToken();
    });

    document.getElementById('sync-categories-btn').addEventListener('click', () => {
      this.syncCategories();
    });
  }

  async loadSettings() {
    try {
      const result = await chrome.storage.sync.get([
        'notionToken',
        'databaseId',
        'databaseName',
        'openaiApiKey',
        'aiEnabled',
        'customCategories'
      ]);

      this.currentSettings = result;

      if (result.notionToken) {
        document.getElementById('notion-token').value = result.notionToken;
      }

      if (result.databaseId && result.databaseName) {
        this.showConnectionStatus(true, result.databaseName);
      }

      // Load AI settings
      const aiEnabled = result.aiEnabled !== false; // Default to true
      document.getElementById('ai-enabled').checked = aiEnabled;
      this.toggleAISettings(aiEnabled);

      if (result.openaiApiKey) {
        document.getElementById('openai-token').value = result.openaiApiKey;
      }

      // Load and display categories
      this.loadCategories();
    } catch (error) {
      console.error('Error loading settings:', error);
      this.showNotification('Error loading settings', 'error');
    }
  }

  async loadCategories() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getCategories' });
      if (response.success && response.categories && response.categories.length > 0) {
        this.displayCategories(response.categories);
      } else {
        this.displayCategories([]);
      }
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  }

  displayCategories(categories) {
    const display = document.getElementById('categories-display');
    if (categories.length > 0) {
      display.innerHTML = `
        <div class="categories-list">
          ${categories.map(cat => `<span class="category-tag">${cat}</span>`).join('')}
        </div>
        <small>${categories.length} categories loaded from your Notion database</small>
      `;
    } else {
      display.innerHTML = '<small>No categories found. Make sure your Notion database has a "Category" select field.</small>';
    }
  }

  async syncCategories() {
    const button = document.getElementById('sync-categories-btn');
    const status = document.getElementById('category-sync-status');
    
    button.disabled = true;
    button.textContent = 'Syncing...';
    status.textContent = '';
    
    try {
      const response = await chrome.runtime.sendMessage({ action: 'syncCategories' });
      if (response.success) {
        this.displayCategories(response.categories);
        status.textContent = `✓ Synced ${response.categories.length} categories`;
        status.className = 'category-sync-status success';
        this.showNotification(`Successfully synced ${response.categories.length} categories from Notion`, 'success');
      } else {
        status.textContent = '✗ Sync failed';
        status.className = 'category-sync-status error';
        this.showNotification('Failed to sync categories from Notion', 'error');
      }
    } catch (error) {
      console.error('Error syncing categories:', error);
      status.textContent = '✗ Sync failed';
      status.className = 'category-sync-status error';
      this.showNotification('Error syncing categories', 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'Sync from Notion';
      
      // Clear status after 3 seconds
      setTimeout(() => {
        status.textContent = '';
        status.className = 'category-sync-status';
      }, 3000);
    }
  }

  validateToken() {
    const token = document.getElementById('notion-token').value.trim();
    const isValid = (token.startsWith('secret_') || token.startsWith('ntn_')) && token.length > 20;
    
    const input = document.getElementById('notion-token');
    if (token && !isValid) {
      input.style.borderColor = '#ef4444';
    } else {
      input.style.borderColor = '#d1d5db';
    }

    return isValid;
  }

  validateOpenAIToken() {
    const token = document.getElementById('openai-token').value.trim();
    const isValid = token.startsWith('sk-') && token.length > 20;
    
    const input = document.getElementById('openai-token');
    if (token && !isValid) {
      input.style.borderColor = '#ef4444';
    } else {
      input.style.borderColor = '#d1d5db';
    }

    return isValid;
  }

  toggleAISettings(enabled) {
    const aiSettings = document.getElementById('ai-settings');
    if (enabled) {
      aiSettings.style.display = 'block';
      aiSettings.style.opacity = '1';
    } else {
      aiSettings.style.display = 'none';
      aiSettings.style.opacity = '0.5';
    }
  }

  showDatabaseForm(type) {
    const createForm = document.getElementById('create-database-form');
    const existingForm = document.getElementById('existing-database-form');

    if (type === 'create') {
      createForm.classList.remove('hidden');
      existingForm.classList.add('hidden');
    } else {
      existingForm.classList.remove('hidden');
      createForm.classList.add('hidden');
    }
  }

  async createDatabase() {
    const token = document.getElementById('notion-token').value.trim();
    const dbName = document.getElementById('database-name').value.trim() || 'X Posts';
    const parentPageUrl = document.getElementById('parent-page').value.trim();

    if (!token || !this.validateToken()) {
      this.showNotification('Please enter a valid Notion integration token', 'error');
      return;
    }

    if (!parentPageUrl) {
      this.showNotification('Parent page URL is required for database creation. Please provide a Notion page URL where you want to create the database.', 'error');
      return;
    }

    this.showLoading('Creating database...');

    try {
      const parentId = this.extractNotionId(parentPageUrl);
      if (!parentId) {
        throw new Error('Invalid parent page URL. Please check the URL format.');
      }

      const database = await this.callNotionAPI('/databases', 'POST', {
        parent: { 
          type: 'page_id', 
          page_id: parentId 
        },
        title: [
          {
            type: 'text',
            text: { content: dbName }
          }
        ],
        properties: this.getDefaultDatabaseProperties()
      }, token);

      await this.saveConfiguration({
        notionToken: token,
        databaseId: database.id,
        databaseName: dbName
      });

      this.showNotification(`Database "${dbName}" created successfully!`, 'success');
      this.showConnectionStatus(true, dbName);
      
    } catch (error) {
      console.error('Error creating database:', error);
      this.showNotification(`Error creating database: ${error.message}`, 'error');
    } finally {
      this.hideLoading();
    }
  }

  async connectExistingDatabase() {
    const token = document.getElementById('notion-token').value.trim();
    const dbUrl = document.getElementById('database-url').value.trim();

    if (!token || !this.validateToken()) {
      this.showNotification('Please enter a valid Notion integration token', 'error');
      return;
    }

    if (!dbUrl) {
      this.showNotification('Please enter a database URL', 'error');
      return;
    }

    const databaseId = this.extractNotionId(dbUrl);
    if (!databaseId) {
      this.showNotification('Invalid database URL. Please check the URL format.', 'error');
      return;
    }

    this.showLoading('Connecting to database...');

    try {
      const database = await this.callNotionAPI(`/databases/${databaseId}`, 'GET', null, token);
      const dbName = database.title[0]?.plain_text || 'Unnamed Database';

      await this.saveConfiguration({
        notionToken: token,
        databaseId: databaseId,
        databaseName: dbName
      });

      this.showNotification(`Connected to "${dbName}" successfully!`, 'success');
      this.showConnectionStatus(true, dbName);

    } catch (error) {
      console.error('Error connecting to database:', error);
      this.showNotification(`Error connecting to database: ${error.message}`, 'error');
    } finally {
      this.hideLoading();
    }
  }

  async testConnection() {
    this.showLoading('Testing connection...');

    try {
      const response = await chrome.runtime.sendMessage({ action: 'testConnection' });

      if (response.success) {
        this.showNotification('Connection successful!', 'success');
        this.updateDatabaseInfo(response.database);
      } else {
        this.showNotification(`Connection failed: ${response.error}`, 'error');
      }
    } catch (error) {
      console.error('Error testing connection:', error);
      this.showNotification('Error testing connection', 'error');
    } finally {
      this.hideLoading();
    }
  }

  async updateConnectionStatus() {
    const result = await chrome.storage.sync.get(['notionToken', 'databaseId', 'databaseName']);
    
    if (result.notionToken && result.databaseId) {
      this.showConnectionStatus(true, result.databaseName);
      document.getElementById('connection-status').classList.remove('hidden');
    } else {
      this.showConnectionStatus(false);
      document.getElementById('connection-status').classList.remove('hidden');
    }
  }

  showConnectionStatus(connected, dbName = null) {
    const indicator = document.querySelector('.status-indicator');
    const statusText = document.querySelector('.status-text');
    const statusDesc = document.querySelector('.status-description');

    if (connected) {
      indicator.classList.add('connected');
      statusText.textContent = 'Connected';
      statusDesc.textContent = dbName ? `Database: ${dbName}` : 'Ready to save posts';
    } else {
      indicator.classList.remove('connected');
      statusText.textContent = 'Disconnected';
      statusDesc.textContent = 'Configure your settings above';
    }
  }

  updateDatabaseInfo(database) {
    document.getElementById('db-name').textContent = database.title;
    document.getElementById('db-id').textContent = database.id;
    document.getElementById('db-properties').textContent = database.properties.join(', ');
    document.getElementById('database-info').classList.remove('hidden');
  }

  async saveSettings() {
    const token = document.getElementById('notion-token').value.trim();
    const openaiToken = document.getElementById('openai-token').value.trim();
    const aiEnabled = document.getElementById('ai-enabled').checked;
    const customCategoriesText = document.getElementById('custom-categories').value.trim();

    if (!token) {
      this.showNotification('Please enter a Notion integration token', 'error');
      return;
    }

    if (!this.validateToken()) {
      this.showNotification('Please enter a valid Notion integration token', 'error');
      return;
    }

    // Validate OpenAI token if AI is enabled and token is provided
    if (aiEnabled && openaiToken && !this.validateOpenAIToken()) {
      this.showNotification('Please enter a valid OpenAI API key', 'error');
      return;
    }

    try {
      const settings = {
        notionToken: token,
        aiEnabled: aiEnabled
      };

      if (openaiToken) {
        settings.openaiApiKey = openaiToken;
      }

      if (customCategoriesText) {
        // Parse custom categories
        const customCategories = customCategoriesText
          .split(',')
          .map(cat => cat.trim())
          .filter(cat => cat.length > 0);
        
        if (customCategories.length > 0) {
          settings.customCategories = customCategories;
        }
      }

      await chrome.storage.sync.set(settings);
      this.showNotification('Settings saved successfully!', 'success');
    } catch (error) {
      console.error('Error saving settings:', error);
      this.showNotification('Error saving settings', 'error');
    }
  }

  async clearSettings() {
    if (!confirm('Are you sure you want to clear all settings? This action cannot be undone.')) {
      return;
    }

    try {
      await chrome.storage.sync.clear();
      await chrome.storage.local.clear();
      
      document.getElementById('notion-token').value = '';
      document.getElementById('database-url').value = '';
      document.getElementById('database-name').value = 'X Posts';
      document.getElementById('parent-page').value = '';
      document.getElementById('openai-token').value = '';
      document.getElementById('ai-enabled').checked = true;
      
      this.showConnectionStatus(false);
      document.getElementById('database-info').classList.add('hidden');
      this.toggleAISettings(true);
      
      this.showNotification('All settings cleared successfully!', 'success');
    } catch (error) {
      console.error('Error clearing settings:', error);
      this.showNotification('Error clearing settings', 'error');
    }
  }

  async saveConfiguration(config) {
    await chrome.storage.sync.set(config);
    this.currentSettings = { ...this.currentSettings, ...config };
  }

  async callNotionAPI(endpoint, method = 'GET', body = null, token = null) {
    const url = `https://api.notion.com/v1${endpoint}`;
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Notion-Version': '2022-06-28'
    };

    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || `API request failed: ${response.status}`);
    }

    return data;
  }

  extractNotionId(url) {
    const patterns = [
      /notion\.so\/([a-f0-9]{32})/,
      /notion\.so\/.*-([a-f0-9]{32})/,
      /([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        let id = match[1];
        if (id.length === 32) {
          id = id.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
        }
        return id;
      }
    }
    return null;
  }

  getDefaultDatabaseProperties() {
    return {
      'Title': { title: {} },
      'Tweet Text': { rich_text: {} },
      'Username': { rich_text: {} },
      'Handle': { rich_text: {} },
      'Tweet URL': { url: {} },
      'Tweeted At': { date: {} },
      'Platform': {
        select: {
          options: [
            { name: 'X/Twitter', color: 'blue' },
            { name: 'Instagram', color: 'pink' },
            { name: 'LinkedIn', color: 'blue' }
          ]
        }
      },
      'Saved At': { date: {} },
      'Character Count': { number: {} },
      'AI Summary': { rich_text: {} },
      'Category': {
        select: {
          options: [
            { name: 'Technology', color: 'blue' },
            { name: 'News', color: 'red' },
            { name: 'Entertainment', color: 'purple' },
            { name: 'Sports', color: 'green' },
            { name: 'Politics', color: 'orange' },
            { name: 'Business', color: 'brown' },
            { name: 'Science', color: 'pink' },
            { name: 'Health', color: 'green' },
            { name: 'Education', color: 'yellow' },
            { name: 'Culture', color: 'purple' },
            { name: 'Personal', color: 'gray' },
            { name: 'Humor', color: 'yellow' },
            { name: 'Opinion', color: 'red' },
            { name: 'Other', color: 'default' }
          ]
        }
      },
      'Keywords': { multi_select: {} },
      'Sentiment': {
        select: {
          options: [
            { name: 'Positive', color: 'green' },
            { name: 'Negative', color: 'red' },
            { name: 'Neutral', color: 'gray' }
          ]
        }
      },
      'AI Processed': { checkbox: {} },
      'AI Processed At': { date: {} },
      'Status': {
        select: {
          options: [
            { name: 'To Read', color: 'yellow' },
            { name: 'Read', color: 'green' },
            { name: 'Archived', color: 'gray' }
          ]
        }
      }
    };
  }

  showLoading(text = 'Loading...') {
    document.getElementById('loading-text').textContent = text;
    document.getElementById('loading-overlay').classList.remove('hidden');
  }

  hideLoading() {
    document.getElementById('loading-overlay').classList.add('hidden');
  }

  showNotification(message, type = 'success') {
    const notification = document.getElementById('notification');
    const text = document.querySelector('.notification-text');
    
    text.textContent = message;
    notification.className = `notification ${type}`;
    notification.classList.remove('hidden');
    
    setTimeout(() => {
      this.hideNotification();
    }, 5000);
  }

  hideNotification() {
    document.getElementById('notification').classList.add('hidden');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new OptionsManager();
});