# Quick Setup Guide

## 1. Load Extension in Chrome
1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (top right toggle)
3. Click "Load unpacked"
4. Select this folder (`x-to-notion-extension`)

## 2. Add Icons (Important!)
- Check the `/icons/ICON_INSTRUCTIONS.md` file
- Download or create 4 icon files (16px, 32px, 48px, 128px)
- Place them in the `/icons/` folder

## 3. Setup Notion Integration
1. Click the extension icon → "Setup Notion"
2. Go to [Notion Integrations](https://www.notion.so/my-integrations)
3. Create new integration called "X to Notion"
4. Copy the integration token (starts with `ntn_` or `secret_`)
5. Paste it in the extension settings

## 4. Setup Database
**Option A - Let extension create one:**
- Click "Create New Database"
- Enter name like "X Posts" 
- Click "Create Database"

**Option B - Use existing database:**
- Click "Use Existing Database"
- Paste your database URL
- Click "Connect Database"

## 5. Share Database
1. Open your database in Notion
2. Click "Share" button
3. Invite your "X to Notion" integration

## 6. Test It!
1. Go to x.com or twitter.com
2. Look for the floating blue bookmark button
3. Or click the extension icon → "Save Current Post"

## Troubleshooting
- **No floating button?** Refresh the page
- **Save failed?** Check that database is shared with integration
- **Token invalid?** Make sure it starts with `ntn_` or `secret_`

That's it! You now have a working X-to-Notion extension.