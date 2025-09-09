# X to Notion Chrome Extension

Save X (Twitter) posts directly to your Notion database with one click. Perfect for creating a "read later" collection or building your personal knowledge base.

![X to Notion Demo](demo.gif)

## Features

- **One-click saving** - Save posts with a floating button or extension popup
- **Batch selection** - Select and save multiple posts at once
- **Rich metadata** - Captures text, author, timestamp, engagement metrics, and media
- **Recent saves** - Quick access to recently saved posts
- **Custom database** - Create or use existing Notion databases
- **Smart extraction** - Works with regular posts, threads, quotes, and replies

## Installation

1. **Download the extension**
   ```bash
   git clone https://github.com/yourusername/x-to-notion-extension
   cd x-to-notion-extension
   ```

2. **Load in Chrome**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (top right toggle)
   - Click "Load unpacked"
   - Select the `x-to-notion-extension` folder

3. **Setup Notion Integration**
   - Click the extension icon and select "Setup Notion"
   - Follow the step-by-step setup guide

## Setup Guide

### Step 1: Create Notion Integration

1. Go to [Notion Integrations](https://www.notion.so/my-integrations)
2. Click "New integration"
3. Name it "X to Notion" 
4. Select your workspace
5. Click "Submit"
6. Copy the "Internal Integration Token" (starts with `ntn_` or `secret_`)

### Step 2: Setup Database

**Option A: Create New Database**
- The extension can create a pre-configured database for you
- Just provide a name and optional parent page

**Option B: Use Existing Database**
- Must have these properties (will be auto-created if missing):
  - Title (Title)
  - Tweet Text (Rich Text)
  - Username (Rich Text)
  - Handle (Rich Text)  
  - Tweet URL (URL)
  - Tweeted At (Date)
  - Platform (Select)
  - Saved At (Date)
  - Character Count (Number)
  - Status (Select)

### Step 3: Share Database

1. Open your database in Notion
2. Click "Share" button (top right)
3. Click "Invite"
4. Search for your integration name
5. Select it and click "Invite"

## Usage

### Floating Button Method
- Navigate to any X post
- A blue bookmark button appears on screen
- Click it to instantly save the current post

### Extension Popup Method  
- Click the extension icon in Chrome toolbar
- Click "Save Current Post" for the visible post
- Or use "Batch Select Mode" to save multiple posts

### Batch Selection
1. Click "Batch Select Mode" in the popup
2. Click posts on the timeline to select them
3. Selected posts get a blue border
4. Click "Save Selected" to save all at once

## Supported Post Types

- ✅ Regular posts/tweets
- ✅ Posts with images/videos
- ✅ Quote tweets
- ✅ Reply threads
- ✅ Long-form posts
- ✅ Posts with polls
- ✅ Retweets with comments

## Database Schema

The extension creates/uses these Notion properties:

| Property | Type | Description |
|----------|------|-------------|
| Title | Title | Auto-generated from post text |
| Tweet Text | Rich Text | Full post content |
| Username | Rich Text | Display name of author |
| Handle | Rich Text | @username handle |
| Tweet URL | URL | Direct link to post |
| Tweeted At | Date | Original post timestamp |
| Platform | Select | Always "X/Twitter" |
| Saved At | Date | When you saved it |
| Character Count | Number | Length of post text |
| Status | Select | To Read, Read, Archived |

## Privacy & Security

- ✅ Your Notion token is stored securely in Chrome's sync storage
- ✅ No data is sent to external servers (except Notion API)
- ✅ Extension only accesses x.com and twitter.com
- ✅ All processing happens locally in your browser
- ✅ No tracking or analytics

## Troubleshooting

### Extension not working on X
- Make sure you're on x.com or twitter.com
- Refresh the page and try again
- Check if floating button is hidden behind page elements

### "Failed to save" errors
- Verify your Notion integration token is correct
- Make sure database is shared with your integration
- Check that database has the required properties
- Test connection in extension settings

### Batch mode not working
- Click posts (not just hover)
- Look for blue border on selected posts
- Try refreshing the page if posts aren't selectable

### Missing post data
- Some private/protected accounts may limit data access
- Very long posts might be truncated
- Media URLs may expire over time

## Development

### Project Structure
```
x-to-notion-extension/
├── manifest.json          # Extension configuration
├── popup/                 # Extension popup UI
├── content/              # Content scripts for X.com
├── background/           # Service worker
├── options/              # Settings page
└── icons/               # Extension icons
```

### Build Commands
```bash
# No build process needed - pure HTML/CSS/JS
# Just load the folder in Chrome developer mode
```

### Contributing
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Changelog

### v1.0.0 (Initial Release)
- ✅ Basic post saving functionality
- ✅ Floating button interface
- ✅ Extension popup
- ✅ Batch selection mode
- ✅ Notion integration setup
- ✅ Recent saves tracking

## Support

- 📖 [Documentation](https://github.com/yourusername/x-to-notion-extension#readme)
- 🐛 [Report Issues](https://github.com/yourusername/x-to-notion-extension/issues)
- 💡 [Feature Requests](https://github.com/yourusername/x-to-notion-extension/issues)

## License

MIT License - see [LICENSE](LICENSE) for details.

---

**Made with ❤️ for the Notion community**

*This extension is not affiliated with Notion Labs, Inc. or X Corp.*