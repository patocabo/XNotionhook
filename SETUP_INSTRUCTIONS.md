# X to Notion Extension with AI Features

## 🚀 Setup Instructions

### 1. Build the Extension

First, install dependencies and build the extension:

```bash
npm install
npm run build
```

### 2. Load Extension in Chrome

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked" 
4. Select the `x-to-notion-extension` folder

### 3. Configure the Extension

1. Click the extension icon in Chrome toolbar
2. Click "Options" or right-click the extension and select "Options"
3. Follow the setup steps:

#### Step 1: Notion Integration
- Create a Notion integration at https://www.notion.so/my-integrations
- Copy the integration token
- Paste it in the "Notion Integration Token" field

#### Step 2: Database Setup
- Create a new database or connect to existing one
- Share the database with your integration

#### Step 3: AI Features (Optional)
- Toggle "Enable AI Processing"
- Get an OpenAI API key from https://platform.openai.com/api-keys
- Enter your OpenAI API key
- Customize categories if desired (or use defaults)

### 4. Features

The extension now includes these AI-powered features using **GPT-5 nano**:

- **Smart Summaries**: 2-3 sentence summaries of each post
- **Auto Categorization**: Intelligent classification into categories
- **Keyword Extraction**: Key topics and hashtags identification  
- **Sentiment Analysis**: Positive, Negative, or Neutral sentiment

### 5. New Notion Database Fields

When AI processing is enabled, these fields are automatically added to your Notion database:

- **AI Summary** (rich_text)
- **Category** (select) 
- **Keywords** (multi_select)
- **Sentiment** (select)
- **AI Processed** (checkbox)
- **AI Processed At** (date)

### 6. Usage

1. Go to X.com (Twitter)
2. The floating save button will appear when viewing posts
3. Click the button to save posts with AI enhancement
4. Posts will be automatically summarized and categorized before saving to Notion

### 7. Development

To make changes to the extension:

```bash
# Make your changes to files in src/ or the extension files
npm run build  # Rebuild when you change src/ files
# Reload the extension in chrome://extensions/
```

### 8. Troubleshooting

- **Build errors**: Make sure all npm dependencies are installed
- **AI not working**: Verify your OpenAI API key is valid and has credits
- **Notion errors**: Ensure your integration token and database are properly shared
- **Extension not loading**: Check the Chrome console for errors

### 9. Notes

- AI processing is cached for 24 hours to save API costs
- Posts are still saved to Notion even if AI processing fails
- You can disable AI features and still use basic post saving
- The extension works with both new and existing Notion databases

Enjoy your enhanced X-to-Notion experience with AI! 🎉