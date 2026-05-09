import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  MONGODB_URI: z.string().url().optional(),
  AMPLIFY_MONGODB_URI: z.string().url().optional(),

  AWS_REGION: z.string().min(1).optional(),
  AMPLIFY_AWS_REGION: z.string().min(1).optional(),
  AWS_ACCESS_KEY_ID: z.string().min(1).optional(),
  AMPLIFY_AWS_ACCESS_KEY_ID: z.string().min(1).optional(),
  AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  AMPLIFY_AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  AWS_S3_BUCKET: z.string().min(1).optional(),
  AMPLIFY_AWS_S3_BUCKET: z.string().min(1).optional(),
  BEDROCK_MODEL_ID: z.string().min(1).optional(),
  AMPLIFY_BEDROCK_MODEL_ID: z.string().min(1).optional(),

  OBSCURA_SERVER_IP: z.string().min(1).optional(),
  AMPLIFY_OBSCURA_SERVER_IP: z.string().min(1).optional(),
  OBSCURA_X_API_KEY: z.string().min(1).optional(),
  AMPLIFY_OBSCURA_X_API_KEY: z.string().min(1).optional(),

  REDIS_URL: z.string().optional(),
  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z.string().optional(),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_TLS: z.string().optional(),

  ALLOWED_ORIGINS: z.string().optional(),
  ADMIN_API_KEY: z.string().optional(),
  JWT_SECRET: z.string().optional(),
  JWT_REFRESH_SECRET: z.string().optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().optional(),
  JWT_REFRESH_EXPIRES_IN: z.string().optional(),
  MAX_UPLOAD_BYTES: z.string().optional(),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error("❌ Invalid environment variables:", _env.error.format());
  throw new Error("Invalid environment variables");
}

const env = _env.data;

function pickEnv(primary?: string, fallback?: string): string | undefined {
  return primary && primary.trim().length > 0 ? primary : fallback?.trim() || undefined;
}

function requireEnv(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`Missing required env: ${name}`);
  }
  return value;
}

const mongoUri = requireEnv(
  pickEnv(env.MONGODB_URI, env.AMPLIFY_MONGODB_URI),
  "MONGODB_URI"
);

const awsRegion = requireEnv(
  pickEnv(env.AWS_REGION, env.AMPLIFY_AWS_REGION),
  "AWS_REGION"
);

const s3Bucket = requireEnv(
  pickEnv(env.AWS_S3_BUCKET, env.AMPLIFY_AWS_S3_BUCKET),
  "AWS_S3_BUCKET"
);

const bedrockModelId = requireEnv(
  pickEnv(env.BEDROCK_MODEL_ID, env.AMPLIFY_BEDROCK_MODEL_ID),
  "BEDROCK_MODEL_ID"
);

const obscuraServerIp = requireEnv(
  pickEnv(env.OBSCURA_SERVER_IP, env.AMPLIFY_OBSCURA_SERVER_IP),
  "OBSCURA_SERVER_IP"
);

const obscuraApiKey = requireEnv(
  pickEnv(env.OBSCURA_X_API_KEY, env.AMPLIFY_OBSCURA_X_API_KEY),
  "OBSCURA_X_API_KEY"
);

const maxUploadBytes = Number(env.MAX_UPLOAD_BYTES || 2 * 1024 * 1024);

export const config = {
  mongo: {
    uri: mongoUri,
  },
  aws: {
    region: awsRegion,
    accessKeyId: pickEnv(env.AWS_ACCESS_KEY_ID, env.AMPLIFY_AWS_ACCESS_KEY_ID),
    secretAccessKey: pickEnv(env.AWS_SECRET_ACCESS_KEY, env.AMPLIFY_AWS_SECRET_ACCESS_KEY),
    s3Bucket,
  },
  bedrock: {
    modelId: bedrockModelId,
  },
  obscura: {
    serverIp: obscuraServerIp,
    xApiKey: obscuraApiKey,
  },
  redis: {
    url: env.REDIS_URL,
    host: env.REDIS_HOST,
    port: env.REDIS_PORT ? Number(env.REDIS_PORT) : undefined,
    password: env.REDIS_PASSWORD,
    tls: env.REDIS_TLS === "true",
  },
  http: {
    allowedOrigins: env.ALLOWED_ORIGINS,
  },
  admin: {
    apiKey: env.ADMIN_API_KEY,
  },
  jwt: {
    secret: env.JWT_SECRET || "your-super-secret-key-change-in-production",
    refreshSecret: env.JWT_REFRESH_SECRET || `${env.JWT_SECRET || "your-super-secret-key-change-in-production"}-refresh`,
    accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN || "30d",
  },
  uploads: {
    maxBytes: Number.isFinite(maxUploadBytes) ? maxUploadBytes : 2 * 1024 * 1024,
  },
  isDev: env.NODE_ENV === "development",
  isProd: env.NODE_ENV === "production",
} as const;
