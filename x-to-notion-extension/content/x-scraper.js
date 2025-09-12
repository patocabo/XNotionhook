class XPostExtractor {
  constructor() {
    this.currentUrl = window.location.href;
    this.savedPosts = new Set(); // Track saved posts to show status
    this.initializePostButtons();
    this.setupObservers();
  }

  extractPostData(postElement) {
    try {
      const article = postElement.closest('article') || postElement;
      
      const textElement = article.querySelector('[data-testid="tweetText"]');
      const text = textElement ? textElement.innerText.trim() : '';
      
      const usernameElement = article.querySelector('[data-testid="User-Name"]');
      const username = usernameElement ? usernameElement.innerText.split('\n')[0] : '';
      
      const handleElement = article.querySelector('[data-testid="User-Name"] [href*="/"]');
      const handle = handleElement ? handleElement.getAttribute('href').replace('/', '') : '';
      
      const timeElement = article.querySelector('time');
      const timestamp = timeElement ? timeElement.getAttribute('datetime') : new Date().toISOString();
      
      const linkElement = article.querySelector('a[href*="/status/"]');
      const postUrl = linkElement ? 'https://x.com' + linkElement.getAttribute('href') : window.location.href;
      
      const mediaElements = article.querySelectorAll('[data-testid="tweetPhoto"] img, [data-testid="videoPlayer"]');
      const mediaUrls = Array.from(mediaElements).map(el => {
        if (el.tagName === 'IMG') return el.src;
        if (el.tagName === 'VIDEO') return el.src;
        return null;
      }).filter(Boolean);
      
      const hashtags = Array.from(text.matchAll(/#(\w+)/g)).map(match => match[1]);
      const mentions = Array.from(text.matchAll(/@(\w+)/g)).map(match => match[1]);
      
      const engagementElements = {
        replies: article.querySelector('[data-testid="reply"]'),
        retweets: article.querySelector('[data-testid="retweet"]'),
        likes: article.querySelector('[data-testid="like"]')
      };
      
      const engagement = {};
      Object.keys(engagementElements).forEach(key => {
        const el = engagementElements[key];
        if (el) {
          const countEl = el.querySelector('[data-testid*="count"]');
          const ariaLabel = el.getAttribute('aria-label') || '';
          const count = countEl ? countEl.innerText : ariaLabel.match(/\d+/) ? ariaLabel.match(/\d+/)[0] : '0';
          engagement[key] = parseInt(count) || 0;
        }
      });

      return {
        text,
        username,
        handle,
        timestamp,
        postUrl,
        mediaUrls,
        hashtags,
        mentions,
        engagement,
        extractedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error extracting post data:', error);
      return null;
    }
  }

  findPostElement(element) {
    return element.closest('article') || element.closest('[data-testid="tweet"]');
  }

  initializePostButtons() {
    // Add save buttons to existing posts
    this.addButtonsToAllPosts();
  }

  addButtonsToAllPosts() {
    const posts = document.querySelectorAll('article');
    posts.forEach(post => this.addSaveButtonToPost(post));
  }

  addSaveButtonToPost(article) {
    // Skip if button already exists
    if (article.querySelector('.notion-save-btn')) return;

    // Find the action bar (where reply, retweet, like buttons are)
    const actionBar = article.querySelector('[role="group"]');
    if (!actionBar) return;

    // Create save button
    const saveButton = this.createSaveButton(article);
    
    // Insert button at the end of the action bar
    actionBar.appendChild(saveButton);
  }

  createSaveButton(article) {
    const button = document.createElement('div');
    button.className = 'notion-save-btn';
    button.setAttribute('data-testid', 'notion-save');
    
    // Get unique identifier for this post
    const postId = this.getPostId(article);
    const isSaved = this.savedPosts.has(postId);
    
    button.innerHTML = `
      <div class="notion-save-button-inner">
        <svg width="18" height="18" viewBox="0 0 15 15" fill="${isSaved ? "#1d9bf0" : "rgb(113, 118, 123)"}" stroke="currentColor" stroke-width="0">
          <path d="M3.25781 3.11684C3.67771 3.45796 3.83523 3.43193 4.62369 3.37933L12.0571 2.93299C12.2147 2.93299 12.0836 2.77571 12.0311 2.74957L10.7965 1.85711C10.56 1.67347 10.2448 1.46315 9.64083 1.51576L2.44308 2.04074C2.18059 2.06677 2.12815 2.19801 2.2327 2.30322L3.25781 3.11684ZM3.7041 4.84917V12.6704C3.7041 13.0907 3.91415 13.248 4.38693 13.222L12.5562 12.7493C13.0292 12.7233 13.0819 12.4341 13.0819 12.0927V4.32397C13.0819 3.98306 12.9508 3.79921 12.6612 3.82545L4.12422 4.32397C3.80918 4.35044 3.7041 4.50803 3.7041 4.84917ZM11.7688 5.26872C11.8212 5.50518 11.7688 5.74142 11.5319 5.76799L11.1383 5.84641V11.6205C10.7965 11.8042 10.4814 11.9092 10.2188 11.9092C9.79835 11.9092 9.69305 11.7779 9.37812 11.3844L6.80345 7.34249V11.2532L7.61816 11.437C7.61816 11.437 7.61816 11.9092 6.96086 11.9092L5.14879 12.0143C5.09615 11.9092 5.14879 11.647 5.33259 11.5944L5.80546 11.4634V6.29276L5.1489 6.24015C5.09625 6.00369 5.22739 5.66278 5.5954 5.63631L7.53935 5.50528L10.2188 9.5998V5.97765L9.53564 5.89924C9.4832 5.61018 9.69305 5.40028 9.95576 5.37425L11.7688 5.26872ZM1.83874 1.33212L9.32557 0.780787C10.245 0.701932 10.4815 0.754753 11.0594 1.17452L13.4492 2.85424C13.8436 3.14309 13.975 3.22173 13.975 3.53661V12.7493C13.975 13.3266 13.7647 13.6681 13.0293 13.7203L4.33492 14.2454C3.78291 14.2717 3.52019 14.193 3.23111 13.8253L1.47116 11.5419C1.1558 11.1216 1.02466 10.8071 1.02466 10.4392V2.25041C1.02466 1.77825 1.23504 1.38441 1.83874 1.33212Z"/>
        </svg>
        <span class="notion-save-text">${isSaved ? "Saved" : "Save"}</span>
      </div>
    `;

    // Style to match X's action buttons
    button.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px;
      border-radius: 9999px;
      cursor: pointer;
      transition: background-color 0.2s;
      color: ${isSaved ? '#1d9bf0' : 'rgb(83, 100, 113)'};
      min-width: 32px;
      min-height: 32px;
    `;

    // Add hover effect
    button.addEventListener('mouseenter', () => {
      button.style.backgroundColor = isSaved ? 'rgba(29, 155, 240, 0.1)' : 'rgba(15, 20, 25, 0.1)';
    });

    button.addEventListener('mouseleave', () => {
      button.style.backgroundColor = 'transparent';
    });

    // Add click handler
    button.addEventListener('click', (e) => {
      e.stopPropagation(); // Prevent opening the post
      this.savePost(article, button);
    });

    return button;
  }

  getPostId(article) {
    // Try to get unique identifier from post URL
    const linkElement = article.querySelector('a[href*="/status/"]');
    if (linkElement) {
      const match = linkElement.getAttribute('href').match(/\/status\/(\d+)/);
      if (match) return match[1];
    }
    
    // Fallback: use post text as identifier
    const textElement = article.querySelector('[data-testid="tweetText"]');
    if (textElement) {
      return btoa(textElement.innerText.substring(0, 100)).replace(/[^a-zA-Z0-9]/g, '');
    }
    
    return 'unknown-' + Math.random().toString(36).substr(2, 9);
  }

  savePost(article, button) {
    const postData = this.extractPostData(article);
    if (!postData) return;

    // Show loading state
    this.updateButtonState(button, 'loading');

    try {
      chrome.runtime.sendMessage({
        action: 'savePost',
        data: postData
      }, (response) => {
        // Check if extension context is still valid
        if (chrome.runtime.lastError) {
          console.error('Extension context error:', chrome.runtime.lastError.message);
          this.updateButtonState(button, 'error');
          this.showSaveStatus({ 
            success: false, 
            error: 'Extension was reloaded. Please refresh this page and try again.' 
          }, button);
          return;
        }
        
        if (response) {
          if (response.success) {
            const postId = this.getPostId(article);
            this.savedPosts.add(postId);
            this.updateButtonState(button, 'saved');
            this.showSaveStatus(response, button);
          } else {
            this.updateButtonState(button, 'error');
            this.showSaveStatus(response, button);
          }
        } else {
          this.updateButtonState(button, 'error');
          this.showSaveStatus({ 
            success: false, 
            error: 'No response from extension. Please refresh this page.' 
          }, button);
        }
      });
    } catch (error) {
      console.error('Error sending message:', error);
      this.updateButtonState(button, 'error');
      this.showSaveStatus({ 
        success: false, 
        error: 'Extension error. Please refresh this page and try again.' 
      }, button);
    }
  }

  updateButtonState(button, state) {
    const svg = button.querySelector('svg');
    const text = button.querySelector('.notion-save-text');
    
    // Notion logo path (same as original)
    const notionPath = `<path d="M3.25781 3.11684C3.67771 3.45796 3.83523 3.43193 4.62369 3.37933L12.0571 2.93299C12.2147 2.93299 12.0836 2.77571 12.0311 2.74957L10.7965 1.85711C10.56 1.67347 10.2448 1.46315 9.64083 1.51576L2.44308 2.04074C2.18059 2.06677 2.12815 2.19801 2.2327 2.30322L3.25781 3.11684ZM3.7041 4.84917V12.6704C3.7041 13.0907 3.91415 13.248 4.38693 13.222L12.5562 12.7493C13.0292 12.7233 13.0819 12.4341 13.0819 12.0927V4.32397C13.0819 3.98306 12.9508 3.79921 12.6612 3.82545L4.12422 4.32397C3.80918 4.35044 3.7041 4.50803 3.7041 4.84917ZM11.7688 5.26872C11.8212 5.50518 11.7688 5.74142 11.5319 5.76799L11.1383 5.84641V11.6205C10.7965 11.8042 10.4814 11.9092 10.2188 11.9092C9.79835 11.9092 9.69305 11.7779 9.37812 11.3844L6.80345 7.34249V11.2532L7.61816 11.437C7.61816 11.437 7.61816 11.9092 6.96086 11.9092L5.14879 12.0143C5.09615 11.9092 5.14879 11.647 5.33259 11.5944L5.80546 11.4634V6.29276L5.1489 6.24015C5.09625 6.00369 5.22739 5.66278 5.5954 5.63631L7.53935 5.50528L10.2188 9.5998V5.97765L9.53564 5.89924C9.4832 5.61018 9.69305 5.40028 9.95576 5.37425L11.7688 5.26872ZM1.83874 1.33212L9.32557 0.780787C10.245 0.701932 10.4815 0.754753 11.0594 1.17452L13.4492 2.85424C13.8436 3.14309 13.975 3.22173 13.975 3.53661V12.7493C13.975 13.3266 13.7647 13.6681 13.0293 13.7203L4.33492 14.2454C3.78291 14.2717 3.52019 14.193 3.23111 13.8253L1.47116 11.5419C1.1558 11.1216 1.02466 10.8071 1.02466 10.4392V2.25041C1.02466 1.77825 1.23504 1.38441 1.83874 1.33212Z"/>`;
    
    switch (state) {
      case 'loading':
        // Smaller spinner that fits the icon size
        svg.setAttribute('viewBox', '0 0 15 15');
        svg.innerHTML = `<circle cx="7.5" cy="7.5" r="6" stroke="currentColor" stroke-width="1.5" fill="none" stroke-dasharray="28" stroke-dashoffset="28">
          <animate attributeName="stroke-dashoffset" dur="1.5s" values="28;0;28" repeatCount="indefinite"/>
        </circle>`;
        text.textContent = 'Saving...';
        button.style.color = '#1d9bf0';
        break;
      case 'saved':
        // Use the same Notion icon, just change the fill color
        svg.setAttribute('viewBox', '0 0 15 15');
        svg.setAttribute('fill', '#1d9bf0');
        svg.innerHTML = notionPath;
        text.textContent = 'Saved';
        button.style.color = '#1d9bf0';
        break;
      case 'error':
        // Reset to original gray Notion icon
        svg.setAttribute('viewBox', '0 0 15 15');
        svg.setAttribute('fill', 'rgb(113, 118, 123)');
        svg.innerHTML = notionPath;
        text.textContent = 'Save';
        button.style.color = 'rgb(83, 100, 113)';
        break;
    }
  }

  showSaveStatus(response, button = null) {
    // If we have a button, show status near it; otherwise, show fixed position
    const status = document.createElement('div');
    
    let message = 'Failed to save';
    if (response.success) {
      message = response.aiProcessed ? 'Saved with AI!' : 'Saved to Notion!';
      if (response.warning) {
        message += ` (${response.warning})`;
      }
    } else if (response.error) {
      message = `Failed: ${response.error}`;
      console.error('Save error:', response.error);
    }
    
    status.innerText = message;
    
    if (button) {
      // Position near the button
      const rect = button.getBoundingClientRect();
      status.style.cssText = `
        position: fixed;
        top: ${rect.top - 40}px;
        left: ${rect.left}px;
        z-index: 10001;
        background: ${response.success ? '#10b981' : '#ef4444'};
        color: white;
        padding: 6px 12px;
        border-radius: 6px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.15);
        font-size: 14px;
        white-space: nowrap;
        animation: fadeInOut 2s ease;
      `;
    } else {
      // Fixed position fallback
      status.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        z-index: 10001;
        background: ${response.success ? '#10b981' : '#ef4444'};
        color: white;
        padding: 12px 16px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        animation: slideIn 0.3s ease;
        max-width: 300px;
        word-wrap: break-word;
      `;
    }
    
    document.body.appendChild(status);
    
    setTimeout(() => {
      status.remove();
    }, response.success ? 2000 : 4000);
  }

  setupObservers() {
    // Watch for URL changes
    let lastUrl = location.href;
    
    // Watch for new posts being added to the DOM
    const observer = new MutationObserver((mutations) => {
      // Check for URL changes
      const url = location.href;
      if (url !== lastUrl) {
        lastUrl = url;
        this.onUrlChange();
      }
      
      // Check for new posts
      mutations.forEach(mutation => {
        mutation.addedNodes.forEach(node => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            // Check if the added node is a post
            if (node.tagName === 'ARTICLE') {
              this.addSaveButtonToPost(node);
            }
            // Or if it contains posts
            const posts = node.querySelectorAll('article');
            posts.forEach(post => this.addSaveButtonToPost(post));
          }
        });
      });
    });

    observer.observe(document.body, { 
      subtree: true, 
      childList: true 
    });

    // Also check periodically for any missed posts
    setInterval(() => {
      this.addButtonsToAllPosts();
    }, 2000);
  }

  onUrlChange() {
    this.currentUrl = window.location.href;
    // Add buttons to posts after navigation
    setTimeout(() => {
      this.addButtonsToAllPosts();
    }, 1000);
  }
}

let extractor;

function initialize() {
  if (!extractor) {
    extractor = new XPostExtractor();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}

const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  
  @keyframes fadeInOut {
    0% { opacity: 0; transform: translateY(10px); }
    20% { opacity: 1; transform: translateY(0); }
    80% { opacity: 1; transform: translateY(0); }
    100% { opacity: 0; transform: translateY(-10px); }
  }
  
  .notion-save-btn .notion-save-button-inner {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  
  .notion-save-btn .notion-save-text {
    font-size: 13px;
    font-weight: 400;
  }
`;
document.head.appendChild(style);