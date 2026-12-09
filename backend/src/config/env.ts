import dotenv from 'dotenv';
import path from 'path';

// Load .env file in development if present
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const port = process.env.PORT || 4000;
const defaultApiUrl = process.env.RENDER_EXTERNAL_URL || `http://localhost:${port}`;

const ENV_PATH = path.resolve(__dirname, '../../.env');

function readEnv(key: string): string {
  if (process.env.NODE_ENV !== 'production') {
    dotenv.config({ path: ENV_PATH, override: true });
  }
  return (process.env[key] || '').trim();
}

export const env = {
  PORT: port,
  NODE_ENV: process.env.NODE_ENV || 'development',
  API_URL: process.env.API_URL || defaultApiUrl,
  FRONTEND_URL: process.env.FRONTEND_URL || '*',
  SUPABASE_URL: process.env.SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || 'placeholder_anon_key',
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || 'placeholder_service_role_key',
  DATABASE_URL: process.env.DATABASE_URL || '',
  DIRECT_URL: process.env.DIRECT_URL || '',
  JWT_SECRET: process.env.JWT_SECRET || 'super_secret_jwt_key_textiles_lym_2026_intellecta',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'super_secret_refresh_jwt_key_textiles_lym_2026',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  EMAIL_FROM: process.env.EMAIL_FROM || 'Textiles L&M <no-reply@textileslym.com>',
  CLOUDFLARE_TURNSTILE_SECRET_KEY: process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY || '',
  // WhatsApp Cloud API
  // En desarrollo se relee el .env en cada acceso (cambiar credenciales sin reiniciar).
  // En producción las variables vienen del entorno del servidor y no se toca el disco.
  get WHATSAPP_API_TOKEN() {
    return readEnv('WHATSAPP_API_TOKEN');
  },
  get WHATSAPP_PHONE_NUMBER_ID() {
    return readEnv('WHATSAPP_PHONE_NUMBER_ID');
  },
  get WHATSAPP_BUSINESS_ACCOUNT_ID() {
    return readEnv('WHATSAPP_BUSINESS_ACCOUNT_ID');
  },
  get WHATSAPP_API_VERSION() {
    return readEnv('WHATSAPP_API_VERSION') || 'v23.0';
  },
  /** Plantilla aprobada en Meta (categoría Utility) para avisos de hitos. Obligatoria en producción. */
  get WHATSAPP_TEMPLATE_NAME() {
    return readEnv('WHATSAPP_TEMPLATE_NAME');
  },
  get WHATSAPP_TEMPLATE_LANG() {
    return readEnv('WHATSAPP_TEMPLATE_LANG') || 'es';
  },
  /** Token que tú defines y que Meta devuelve al verificar el webhook. */
  get WHATSAPP_WEBHOOK_VERIFY_TOKEN() {
    return readEnv('WHATSAPP_WEBHOOK_VERIFY_TOKEN');
  },
  /** App Secret de la app de Meta: valida la firma X-Hub-Signature-256 del webhook. */
  get WHATSAPP_APP_SECRET() {
    return readEnv('WHATSAPP_APP_SECRET');
  },
  /**
   * Consulta de RUC (SUNAT) vía servicio de terceros. RUC_API_URL admite el marcador {ruc},
   * ej. https://api.proveedor.pe/v2/sunat/ruc?numero={ruc}. RUC_API_TOKEN se envía como Bearer.
   */
  get RUC_API_URL() {
    return readEnv('RUC_API_URL');
  },
  get RUC_API_TOKEN() {
    return readEnv('RUC_API_TOKEN');
  },
  get WHATSAPP_DEFAULT_COUNTRY_CODE() {
    return readEnv('WHATSAPP_DEFAULT_COUNTRY_CODE') || '51';
  },
};

if (env.NODE_ENV === 'production') {
  const insecureDefaults = [
    !process.env.JWT_SECRET && 'JWT_SECRET',
    !process.env.JWT_REFRESH_SECRET && 'JWT_REFRESH_SECRET',
  ].filter(Boolean);
  if (insecureDefaults.length > 0) {
    console.warn(
      `[env] ⚠️ ${insecureDefaults.join(', ')} sin definir en producción: se usan valores por defecto públicos. Define secretos propios.`
    );
  }
}

/**
 * Base pública del frontend para los enlaces de seguimiento (mensaje y botón de WhatsApp).
 * Prioridad: FRONTEND_PUBLIC_URL (explícita) → primer valor de FRONTEND_URL → www.lymtextil.com.
 * Si usas un dominio propio en Vercel, define FRONTEND_PUBLIC_URL con ese dominio exacto.
 */
export function getPublicFrontendBase(): string {
  const fallback = 'https://www.lymtextil.com';
  const clean = (u: string) => u.split(',')[0].trim().replace(/\/+$/, '');

  const explicit = clean(readEnv('FRONTEND_PUBLIC_URL'));
  if (/^https:\/\//i.test(explicit)) return explicit;

  const url = clean(env.FRONTEND_URL || '');
  if (!/^https:\/\//i.test(url) || url.includes('localhost')) return fallback;
  return url;
}
