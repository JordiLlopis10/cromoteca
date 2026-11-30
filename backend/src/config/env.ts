import 'dotenv/config';
import { z } from 'zod';

const booleanFlag = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .default(false);

const optionalString = z
  .string()
  .optional()
  .transform((value) => (value ? value : undefined));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.string().default('info'),
  LOG_DIR: z.string().default('logs'),

  // URL del frontend (CORS y redirecciones OAuth) y URL pública de esta API.
  FRONTEND_URL: z.url().default('http://localhost:5173'),
  PUBLIC_API_URL: z.url().default('http://localhost:3000'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatoria'),
  DB_POOL_MAX: z.coerce.number().int().positive().default(20),
  DB_QUERY_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  DB_WRITE_TIMEOUT_MS: z.coerce.number().int().positive().default(1_000),
  DB_RETRY_DELAY_MS: z.coerce.number().int().nonnegative().default(2_000),

  // `memory://` usa un Redis simulado en proceso (solo desarrollo local y tests).
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // Claves RSA en PEM. Fuera de producción se generan solas en backend/.keys.
  JWT_PRIVATE_KEY: optionalString,
  JWT_PUBLIC_KEY: optionalString,

  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  GOOGLE_CALLBACK_URL: optionalString,

  STORAGE_DRIVER: z.enum(['s3', 'local']).default('s3'),
  LOCAL_STORAGE_DIR: z.string().default('.local/uploads'),
  S3_ENDPOINT: optionalString,
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default('cromoteca-images'),
  S3_ACCESS_KEY: optionalString,
  S3_SECRET_KEY: optionalString,
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .default(true),
  CDN_BASE_URL: optionalString,

  // Con PRICE_PROVIDER_MOCK=true los precios son simulados y la API lo indica.
  PRICE_PROVIDER_MOCK: booleanFlag,
  EBAY_CLIENT_ID: optionalString,
  EBAY_CLIENT_SECRET: optionalString,
  EBAY_BASE_URL: z.url().default('https://api.ebay.com'),
  EBAY_MARKETPLACE_ID: z.string().default('EBAY_ES'),
  EBAY_INSIGHTS_ENABLED: booleanFlag,
  // Wallapop y Vinted no tienen API pública: solo se usan si se configura una URL.
  WALLAPOP_API_URL: optionalString,
  VINTED_API_URL: optionalString,

  // Fotos de referencia de los jugadores: Wikipedia (licencias libres) o ninguna.
  PLAYER_PHOTO_PROVIDER: z.enum(['wikipedia', 'none']).default('wikipedia'),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Configuración de entorno inválida:\n${problems}`);
  }
  return parsed.data;
}

export const env = loadEnv();
export const isProduction = env.NODE_ENV === 'production';
