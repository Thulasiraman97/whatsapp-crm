// ============================================
// WeLe EdTech - Application Configuration
// Centralized config from environment variables
// ============================================
import dotenv from 'dotenv';
dotenv.config();

const config = {
  // Server
  port: parseInt(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',

  // MongoDB
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/wele_whatsapp',

  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
  },

  // WhatsApp Cloud API
  whatsapp: {
    apiVersion: process.env.WHATSAPP_API_VERSION || 'v22.0',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
    businessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID,
    appId: process.env.WHATSAPP_APP_ID,
    appSecret: process.env.WHATSAPP_APP_SECRET,
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || 'wele_verify_token_2024',
    webhookSecret: process.env.WHATSAPP_WEBHOOK_SECRET || '',
    get apiUrl() {
      return `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}`;
    },
  },

  // OpenAI Models
  llm: {
    apiUrl: process.env.LLM_API_URL || 'https://api.openai.com/v1/chat/completions',
    apiKey: process.env.LLM_API_KEY,
    model: process.env.LLM_MODEL || 'gpt-4o',
    maxTokens: 1024,
    temperature: 0.7,
  },

  // Milvus
  milvus: {
    host: process.env.MILVUS_HOST || 'ai.wele.in',
    port: parseInt(process.env.MILVUS_PORT) || 19530,
    collection: process.env.MILVUS_COLLECTION || 'wele_documents_openai',
  },

  // Lead scoring thresholds
  leadScoring: {
    hotThreshold: parseInt(process.env.LEAD_SCORE_HOT_THRESHOLD) || 70,
    warmThreshold: parseInt(process.env.LEAD_SCORE_WARM_THRESHOLD) || 40,
  },

  // AI
  aiConfidenceThreshold: parseFloat(process.env.AI_CONFIDENCE_THRESHOLD) || 0.6,

  // JWT
  jwtSecret: process.env.JWT_SECRET || 'wele_jwt_secret',

  // Admin
  adminPhone: process.env.ADMIN_PHONE || '919043104868',

  // TeleCMI
  telecmi: {
    appId: process.env.TELECMI_APP_ID || '',
    secret: process.env.TELECMI_SECRET || '',
    userId: process.env.TELECMI_USER_ID || '',
    callerId: process.env.TELECMI_CALLER_ID || '',
    region: process.env.TELECMI_REGION || 'india',
  },

  // Facebook/Instagram API
  facebook: {
    pageId: process.env.FB_PAGE_ID || '1042940672228756',
    appId: process.env.FB_APP_ID || '1538811787221053',
    accessToken: process.env.FB_PAGE_ACCESS_TOKEN,
    instagramAccessToken: process.env.INSTAGRAM_ACCESS_TOKEN,
  },

  // Zoho Cliq
  zohoCliq: {
    webhookUrl: process.env.ZOHO_CLIQ_WEBHOOK_URL || '',
  },
};

export default config;
