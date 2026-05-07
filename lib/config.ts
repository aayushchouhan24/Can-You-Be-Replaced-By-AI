import { z } from "zod";

const envSchema = z.object({
  MONGODB_URI: z.string().url(),
  APP_AWS_REGION: z.string().min(1),
  APP_AWS_ACCESS_KEY_ID: z.string().min(1),
  APP_AWS_SECRET_ACCESS_KEY: z.string().min(1),
  APP_AWS_S3_BUCKET: z.string().min(1),
  BEDROCK_MODEL_ID: z.string().min(1),
  OBSCURA_SERVER_IP: z.string().min(1),
  OBSCURA_X_API_KEY: z.string().min(1),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

const _env = envSchema
  .transform((data) => ({
    ...data,
    AWS_REGION: data.APP_AWS_REGION,
    AWS_ACCESS_KEY_ID: data.APP_AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY: data.APP_AWS_SECRET_ACCESS_KEY,
    AWS_S3_BUCKET: data.APP_AWS_S3_BUCKET,
  }))
  .safeParse(process.env);

if (!_env.success) {
  console.error("❌ Invalid environment variables:", _env.error.format());
  throw new Error("Invalid environment variables");
}

export const env = _env.data;
