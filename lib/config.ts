import { z } from "zod";

const secrets =
  typeof process.env.secrets === "string"
    ? JSON.parse(process.env.secrets)
    : {};

const mergedEnv = {
  ...process.env,
  ...secrets,
};

const envSchema = z.object({
  AMPLIFY_MONGODB_URI: z.string().min(1),
  AMPLIFY_AWS_REGION: z.string().min(1),
  AMPLIFY_AWS_ACCESS_KEY_ID: z.string().min(1),
  AMPLIFY_AWS_SECRET_ACCESS_KEY: z.string().min(1),
  AMPLIFY_AWS_S3_BUCKET: z.string().min(1),
  AMPLIFY_BEDROCK_MODEL_ID: z.string().min(1),
  AMPLIFY_OBSCURA_SERVER_IP: z.string().min(1),
  AMPLIFY_OBSCURA_X_API_KEY: z.string().min(1),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
});

const _env = envSchema.safeParse(mergedEnv);

if (!_env.success) {
  console.error(
    "❌ Invalid environment variables:",
    _env.error.format()
  );

  console.error("Available env keys:", Object.keys(mergedEnv));

  throw new Error("Invalid environment variables");
}

const env = _env.data;

export const config = {
  mongo: {
    uri: env.AMPLIFY_MONGODB_URI,
  },

  aws: {
    region: env.AMPLIFY_AWS_REGION,
    accessKeyId: env.AMPLIFY_AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AMPLIFY_AWS_SECRET_ACCESS_KEY,
    s3Bucket: env.AMPLIFY_AWS_S3_BUCKET,
  },

  bedrock: {
    modelId: env.AMPLIFY_BEDROCK_MODEL_ID,
  },

  obscura: {
    serverIp: env.AMPLIFY_OBSCURA_SERVER_IP,
    xApiKey: env.AMPLIFY_OBSCURA_X_API_KEY,
  },

  isDev: env.NODE_ENV === "development",
  isProd: env.NODE_ENV === "production",
} as const;