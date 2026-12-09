import { env } from '../config/env';

export interface RucLookupResult {
  ruc: string;
  /** Razón social (o nombre completo en RUC 10). */
  name: string;
  /** Domicilio fiscal (con distrito/provincia/departamento cuando el servicio los entrega). */
  address: string;
  /** Estado del contribuyente: ACTIVO, BAJA DE OFICIO, SUSPENSION TEMPORAL… */
  status: string;
  /** Condición de domicilio: HABIDO, NO HABIDO… */
  condition: string;
  isActive: boolean;
  isHabido: boolean;
}

/**
 * Dígito verificador del RUC (módulo 11, el algoritmo de SUNAT). Detecta errores de tipeo
 * sin consultar ningún servicio; no prueba que el RUC exista.
 */
export function isValidRucChecksum(ruc: string): boolean {
  if (!/^\d{11}$/.test(ruc)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((acc, w, i) => acc + w * Number(ruc[i]), 0);
  const check = 11 - (sum % 11);
  const expected = check === 10 ? 0 : check === 11 ? 1 : check;
  return expected === Number(ruc[10]);
}

export class RucLookupError extends Error {
  constructor(
    message: string,
    public readonly httpStatus: number,
    public readonly code: 'NOT_CONFIGURED' | 'NOT_FOUND' | 'AUTH' | 'RATE_LIMIT' | 'TIMEOUT' | 'UPSTREAM'
  ) {
    super(message);
  }
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const cache = new Map<string, { data: RucLookupResult; expires: number }>();

/** Primer valor de texto no vacío entre las claves candidatas (los servicios nombran distinto los campos). */
function pick(obj: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

function buildAddress(obj: Record<string, unknown>): string {
  const full = pick(obj, ['direccion_completa', 'direccionCompleta']);
  if (full) return full;

  const street = pick(obj, ['direccion', 'domicilio_fiscal', 'domicilioFiscal', 'address']);
  const parts = [street, pick(obj, ['distrito']), pick(obj, ['provincia']), pick(obj, ['departamento'])]
    .filter(Boolean);

  // Evita repetir un tramo que ya viene dentro de la dirección
  const unique: string[] = [];
  for (const p of parts) {
    if (!unique.some((u) => u.toUpperCase().includes(p.toUpperCase()))) unique.push(p);
  }
  return unique.join(', ');
}

export class RucLookupService {
  /**
   * Comprueba que el RUC exista en SUNAT. Lanza error solo cuando el servicio confirma que
   * NO existe. Si el servicio no está disponible (sin configurar, caído, límite de consultas),
   * se deja pasar para no bloquear el registro; el dígito verificador ya filtró los errores de tipeo.
   */
  static async assertExists(ruc: string): Promise<void> {
    try {
      await this.lookup(ruc);
    } catch (err: unknown) {
      if (err instanceof RucLookupError && err.code === 'NOT_FOUND') throw err;
      console.warn(
        `[RucLookup] No se pudo verificar el RUC ${ruc}; se permite continuar:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  static isConfigured(): boolean {
    return Boolean(env.RUC_API_URL);
  }

  static async lookup(ruc: string): Promise<RucLookupResult> {
    const cached = cache.get(ruc);
    if (cached && cached.expires > Date.now()) return cached.data;

    const baseUrl = env.RUC_API_URL;
    if (!baseUrl) {
      throw new RucLookupError(
        'La consulta automática de RUC no está configurada en el servidor.',
        503,
        'NOT_CONFIGURED'
      );
    }

    const url = baseUrl.includes('{ruc}')
      ? baseUrl.replace('{ruc}', encodeURIComponent(ruc))
      : `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}numero=${encodeURIComponent(ruc)}`;

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          ...(env.RUC_API_TOKEN ? { Authorization: `Bearer ${env.RUC_API_TOKEN}` } : {}),
        },
        signal: AbortSignal.timeout(10000),
      });
    } catch (err: unknown) {
      const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      throw new RucLookupError(
        isTimeout ? 'El servicio de consulta de RUC tardó demasiado en responder.' : 'No se pudo conectar con el servicio de consulta de RUC.',
        504,
        isTimeout ? 'TIMEOUT' : 'UPSTREAM'
      );
    }

    // 422 = 'ruc no valido' (Decolecta básico); 400 = 'Invalid request' (Decolecta avanzado)
    if (response.status === 404 || response.status === 422 || response.status === 400) {
      throw new RucLookupError('No se encontró el RUC en SUNAT. Verifica el número.', 404, 'NOT_FOUND');
    }
    if (response.status === 401 || response.status === 403) {
      console.error('[RucLookup] El servicio rechazó las credenciales (RUC_API_TOKEN).');
      throw new RucLookupError('El servicio de consulta de RUC rechazó las credenciales del servidor.', 502, 'AUTH');
    }
    if (response.status === 429) {
      throw new RucLookupError('Se alcanzó el límite de consultas del servicio de RUC. Intenta más tarde.', 429, 'RATE_LIMIT');
    }
    if (!response.ok) {
      console.error(`[RucLookup] Respuesta inesperada: HTTP ${response.status}`);
      throw new RucLookupError('El servicio de consulta de RUC no está disponible.', 502, 'UPSTREAM');
    }

    const raw = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    // Algunos servicios envuelven los datos en { data: {...} } o { result: {...} }
    const body = (raw && typeof raw.data === 'object' && raw.data ? raw.data : raw?.result && typeof raw.result === 'object' ? raw.result : raw) as
      | Record<string, unknown>
      | null;

    const name = body ? pick(body, ['razonSocial', 'razon_social', 'nombre_o_razon_social', 'nombreRazonSocial', 'nombre']) : '';
    if (!body || !name) {
      throw new RucLookupError('No se encontró el RUC en SUNAT. Verifica el número.', 404, 'NOT_FOUND');
    }

    const status = pick(body, ['estado', 'estado_contribuyente', 'estadoContribuyente']).toUpperCase();
    const condition = pick(body, ['condicion', 'condicion_domicilio', 'condicionDomicilio']).toUpperCase();

    const data: RucLookupResult = {
      ruc,
      name: name.slice(0, 100),
      address: buildAddress(body).slice(0, 200),
      status,
      condition,
      isActive: status === 'ACTIVO',
      isHabido: condition === 'HABIDO',
    };

    cache.set(ruc, { data, expires: Date.now() + CACHE_TTL_MS });
    return data;
  }
}
