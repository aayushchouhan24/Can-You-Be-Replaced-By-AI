import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  MONGODB_URI: z.string().url(),
  APP_AWS_REGION: z.string().default("us-east-1"), // optional: without it, users bring their own AI key / a local browser is used
  APP_AWS_ACCESS_KEY_ID: z.string().default(""), // optional: without it, users bring their own AI key / a local browser is used
  APP_AWS_SECRET_ACCESS_KEY: z.string().default(""), // optional: without it, users bring their own AI key / a local browser is used
  APP_AWS_S3_BUCKET: z.string().default(""), // optional: without it, users bring their own AI key / a local browser is used
  BEDROCK_MODEL_ID: z.string().default(""), // comma-separated: "model1,model2,model3"
  OBSCURA_SERVER_IP: z.string().default(""), // optional: without it, users bring their own AI key / a local browser is used
  OBSCURA_X_API_KEY: z.string().default(""), // optional: without it, users bring their own AI key / a local browser is used
  REDIS_URL: z.string().min(1, "Redis URL is required"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error("❌ Invalid environment variables:", _env.error.format());
  throw new Error("Invalid environment variables");
}

const env = _env.data;

export const config = {
  mongo: {
    uri: env.MONGODB_URI,
  },
  aws: {
    region: env.APP_AWS_REGION,
    accessKeyId: env.APP_AWS_ACCESS_KEY_ID,
    secretAccessKey: env.APP_AWS_SECRET_ACCESS_KEY,
    s3Bucket: env.APP_AWS_S3_BUCKET,
  },
  bedrock: {
    // Ordered list — first model is tried first, then fallback in sequence
    modelIds: env.BEDROCK_MODEL_ID.split(",").map(id => id.trim()).filter(Boolean),
  },
  obscura: {
    serverIp: env.OBSCURA_SERVER_IP,
    xApiKey: env.OBSCURA_X_API_KEY,
  },
  redis: {
    url: env.REDIS_URL,
  },
  isDev: env.NODE_ENV === "development",
  isProd: env.NODE_ENV === "production",
} as const;
