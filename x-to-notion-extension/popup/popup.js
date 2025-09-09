class PopupManager {
  constructor() {
    this.isConfigured = false;
    this.batchMode = false;
    this.selectedPosts = new Set();
    this.init();
  }

  async init() {
    this.bindEvents();
    await this.checkConfiguration();
    this.loadRecentSaves();
  }

  bindEvents() {
    document.getElementById('setup-btn').addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });

    document.getElementById('settings-btn').addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });

    document.getElementById('help-btn').addEventListener('click', () => {
      chrome.tabs.create({ 
        url: 'https://github.com/yourusername/x-to-notion-extension#readme' 
      });
    });

    document.getElementById('save-current-btn').addEventListener('click', () => {
      this.saveCurrentPost();
    });

    document.getElementById('batch-mode-btn').addEventListener('click', () => {
      this.toggleBatchMode();
    });

    document.getElementById('save-batch-btn').addEventListener('click', () => {
      this.saveBatchPosts();
    });

    document.getElementById('cancel-batch-btn').addEventListener('click', () => {
      this.cancelBatchMode();
    });

    const statusClose = document.querySelector('.status-close');
    if (statusClose) {
      statusClose.addEventListener('click', () => {
        this.hideStatusMessage();
      });
    }
  }

  async checkConfiguration() {
    try {
      const result = await chrome.storage.sync.get(['notionToken', 'databaseId', 'databaseName']);
      
      if (result.notionToken && result.databaseId) {
        this.isConfigured = true;
        document.getElementById('database-name').textContent = result.databaseName || 'Unnamed Database';
        this.showSection('configured');
      } else {
        this.showSection('not-configured');
      }
    } catch (error) {
      console.error('Error checking configuration:', error);
      this.showSection('not-configured');
    }
  }

  showSection(sectionId) {
    const sections = ['loading', 'configured', 'not-configured'];
    sections.forEach(id => {
      const element = document.getElementById(id);
      if (element) {
        element.classList.toggle('hidden', id !== sectionId);
      }
    });
  }

  async saveCurrentPost() {
    this.showStatusMessage('Saving current post...', false);
    
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: this.getCurrentPostData
      });
      
      if (results && results[0] && results[0].result) {
        const postData = results[0].result;
        const response = await this.sendToBackground('savePost', postData);
        
        if (response.success) {
          this.showStatusMessage('Post saved to Notion!', true);
          this.loadRecentSaves();
        } else {
          this.showStatusMessage(`Failed to save: ${response.error}`, false);
        }
      } else {
        this.showStatusMessage('No post found on this page', false);
      }
    } catch (error) {
      console.error('Error saving current post:', error);
      this.showStatusMessage('Error saving post', false);
    }
  }

  getCurrentPostData() {
    const extractor = window.extractor;
    if (!extractor) {
      console.error('Extractor not found');
      return null;
    }

    const postElements = document.querySelectorAll('article');
    let targetPost = null;

    if (window.location.href.includes('/status/')) {
      targetPost = postElements[0];
    } else {
      postElements.forEach(article => {
        const rect = article.getBoundingClientRect();
        if (rect.top >= 0 && rect.top <= window.innerHeight / 2) {
          targetPost = article;
        }
      });
    }

    if (targetPost) {
      return extractor.extractPostData(targetPost);
    }
    
    return null;
  }

  async toggleBatchMode() {
    if (!this.batchMode) {
      this.batchMode = true;
      document.getElementById('batch-controls').classList.remove('hidden');
      document.getElementById('batch-mode-btn').textContent = 'Exit Batch Mode';
      
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: this.enableBatchSelection
      });
      
      this.showStatusMessage('Batch mode enabled. Click posts to select them.', true);
    } else {
      this.cancelBatchMode();
    }
  }

  enableBatchSelection() {
    const posts = document.querySelectorAll('article');
    posts.forEach((post, index) => {
      post.style.cursor = 'pointer';
      post.style.transition = 'all 0.2s ease';
      
      post.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (post.classList.contains('x-to-notion-selected')) {
          post.classList.remove('x-to-notion-selected');
          post.style.background = '';
          post.style.border = '';
        } else {
          post.classList.add('x-to-notion-selected');
          post.style.background = 'rgba(29, 155, 240, 0.1)';
          post.style.border = '2px solid #1d9bf0';
        }
        
        const selectedCount = document.querySelectorAll('.x-to-notion-selected').length;
        window.postMessage({ 
          type: 'batch-selection-update', 
          count: selectedCount 
        }, '*');
      });
    });

    const style = document.createElement('style');
    style.id = 'x-to-notion-batch-styles';
    style.textContent = `
      .x-to-notion-selected {
        background: rgba(29, 155, 240, 0.1) !important;
        border: 2px solid #1d9bf0 !important;
        border-radius: 8px !important;
      }
    `;
    document.head.appendChild(style);

    window.addEventListener('message', (event) => {
      if (event.data.type === 'batch-selection-update') {
        chrome.runtime.sendMessage({
          action: 'updateBatchCount',
          count: event.data.count
        });
      }
    });
  }

  async saveBatchPosts() {
    this.showStatusMessage('Saving selected posts...', false);
    
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: this.getBatchPostData
      });
      
      if (results && results[0] && results[0].result) {
        const postsData = results[0].result;
        
        if (postsData.length === 0) {
          this.showStatusMessage('No posts selected', false);
          return;
        }
        
        const response = await this.sendToBackground('saveBatchPosts', postsData);
        
        if (response.success) {
          this.showStatusMessage(`${postsData.length} posts saved to Notion!`, true);
          this.loadRecentSaves();
          this.cancelBatchMode();
        } else {
          this.showStatusMessage(`Failed to save: ${response.error}`, false);
        }
      } else {
        this.showStatusMessage('No posts selected', false);
      }
    } catch (error) {
      console.error('Error saving batch posts:', error);
      this.showStatusMessage('Error saving posts', false);
    }
  }

  getBatchPostData() {
    const extractor = window.extractor;
    if (!extractor) return [];

    const selectedPosts = document.querySelectorAll('.x-to-notion-selected');
    const postsData = [];
    
    selectedPosts.forEach(post => {
      const data = extractor.extractPostData(post);
      if (data) {
        postsData.push(data);
      }
    });
    
    return postsData;
  }

  async cancelBatchMode() {
    this.batchMode = false;
    document.getElementById('batch-controls').classList.add('hidden');
    document.getElementById('batch-mode-btn').innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
        <path d="m9 9 5 5m0-5-5 5"/>
      </svg>
      Batch Select Mode
    `;
    document.getElementById('selected-count').textContent = '0';
    
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      function: this.disableBatchSelection
    });
  }

  disableBatchSelection() {
    const posts = document.querySelectorAll('article');
    posts.forEach(post => {
      post.style.cursor = '';
      post.style.background = '';
      post.style.border = '';
      post.classList.remove('x-to-notion-selected');
    });
    
    const style = document.getElementById('x-to-notion-batch-styles');
    if (style) {
      style.remove();
    }
  }

  async loadRecentSaves() {
    try {
      const result = await chrome.storage.local.get(['recentSaves']);
      const recentSaves = result.recentSaves || [];
      
      const recentList = document.getElementById('recent-list');
      
      if (recentSaves.length === 0) {
        recentList.innerHTML = '<div class="empty-state">No saved posts yet</div>';
        return;
      }
      
      recentList.innerHTML = recentSaves.slice(0, 3).map(save => `
        <div class="recent-item" data-url="${save.postUrl}">
          <div class="recent-item-text">${this.truncateText(save.text, 60)}</div>
          <div class="recent-item-meta">
            <span>@${save.handle}</span>
            <span>${this.formatDate(save.savedAt)}</span>
          </div>
        </div>
      `).join('');
      
      recentList.querySelectorAll('.recent-item').forEach(item => {
        item.addEventListener('click', () => {
          const url = item.getAttribute('data-url');
          chrome.tabs.create({ url });
        });
      });
    } catch (error) {
      console.error('Error loading recent saves:', error);
    }
  }

  async sendToBackground(action, data) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ action, data }, resolve);
    });
  }

  showStatusMessage(message, isSuccess) {
    const statusEl = document.getElementById('status-message');
    const textEl = statusEl.querySelector('.status-text');
    
    textEl.textContent = message;
    statusEl.classList.toggle('error', !isSuccess);
    statusEl.classList.remove('hidden');
    
    setTimeout(() => {
      this.hideStatusMessage();
    }, 3000);
  }

  hideStatusMessage() {
    document.getElementById('status-message').classList.add('hidden');
  }

  truncateText(text, length) {
    if (text.length <= length) return text;
    return text.substring(0, length) + '...';
  }

  formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'updateBatchCount') {
    document.getElementById('selected-count').textContent = message.count;
  }
});

document.addEventListener('DOMContentLoaded', () => {
  new PopupManager();
});