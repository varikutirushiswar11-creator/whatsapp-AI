import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), "../.env") });
dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: parseInt(process.env.PORT || "4000", 10),
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  databaseUrl: process.env.DATABASE_URL || "file:./dev.db",

  adminUsername: process.env.ADMIN_USERNAME || "admin",
  adminPasswordHash: process.env.ADMIN_PASSWORD_HASH || "",
  adminPassword: process.env.ADMIN_PASSWORD || "change-me-in-production",
  jwtSecret: process.env.JWT_SECRET || "dev-only-jwt-secret-change-in-production",

  aiProvider: (process.env.AI_PROVIDER || "mock").toLowerCase(),
  aiModel: process.env.AI_MODEL || "gpt-4o-mini",
  aiApiKey: process.env.AI_API_KEY || "",
  aiBaseUrl: process.env.AI_BASE_URL || "https://api.openai.com/v1",
  aiTemperature: parseFloat(process.env.AI_TEMPERATURE || "0.4"),
  aiMaxTokens: parseInt(process.env.AI_MAX_TOKENS || "1200", 10),

  searchProvider: (process.env.SEARCH_PROVIDER || "none").toLowerCase(),
  searchApiKey: process.env.SEARCH_API_KEY || "",

  whatsappMode: (process.env.WHATSAPP_MODE || "mock").toLowerCase(),
  whatsappApiVersion: process.env.WHATSAPP_API_VERSION || "v21.0",
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
  whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN || "",
  whatsappVerifyToken: process.env.WHATSAPP_VERIFY_TOKEN || "lifesolve-verify-token",
  whatsappAppSecret: process.env.WHATSAPP_APP_SECRET || "",

  dataRetentionDays: parseInt(process.env.DATA_RETENTION_DAYS || "90", 10),
  allowAdminTranscriptView: process.env.ALLOW_ADMIN_TRANSCRIPT_VIEW === "true",
};
