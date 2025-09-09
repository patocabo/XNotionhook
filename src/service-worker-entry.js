// This file serves as the entry point for the service worker bundle
import OpenAIService from './openai-service.js';

// Make OpenAIService available globally in the service worker
globalThis.OpenAIService = OpenAIService;

// Export for module bundlers
export default OpenAIService;