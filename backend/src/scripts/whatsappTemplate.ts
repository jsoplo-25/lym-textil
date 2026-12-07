/**
 * Gestión de la plantilla de WhatsApp de avisos de hito.
 *
 *   npm run whatsapp:template:create   → envía la plantilla a revisión de Meta
 *   npm run whatsapp:template:status   → consulta su estado (PENDING / APPROVED / REJECTED)
 *
 * Usa WHATSAPP_API_TOKEN (con permiso whatsapp_business_management),
 * WHATSAPP_BUSINESS_ACCOUNT_ID y WHATSAPP_TEMPLATE_NAME / WHATSAPP_TEMPLATE_LANG del entorno.
 */
import { env } from '../config/env';

const DEFAULT_NAME = 'aviso_hito_recojo';

// Orden de variables = el que envía WhatsAppService.sendMilestoneNotification
const BODY_TEXT =
  'Hola {{1}}, su lote {{2}} alcanzó el {{3}} de avance ({{4}}). ' +
  'Rollos listos para recojo: {{5}}. Seguimiento en vivo: {{6}}. Textiles L&M';

const BODY_EXAMPLES = [
  'Confecciones Andina SAC',
  'LOTE-0042',
  '50%',
  '750.00 Kg de 1500.00 Kg',
  '2 rollo(s) (750.00 Kg)',
  'https://www.lymtextil.com/tracking/TRK-ABC234',
];

function requireConfig() {
  const missing = [
    !env.WHATSAPP_API_TOKEN && 'WHATSAPP_API_TOKEN',
    !env.WHATSAPP_BUSINESS_ACCOUNT_ID && 'WHATSAPP_BUSINESS_ACCOUNT_ID',
  ].filter(Boolean);
  if (missing.length > 0) {
    console.error(`❌ Faltan variables de entorno: ${missing.join(', ')}`);
    process.exit(1);
  }
  return {
    base: `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_BUSINESS_ACCOUNT_ID}/message_templates`,
    headers: { Authorization: `Bearer ${env.WHATSAPP_API_TOKEN}`, 'Content-Type': 'application/json' },
    name: env.WHATSAPP_TEMPLATE_NAME || DEFAULT_NAME,
    lang: env.WHATSAPP_TEMPLATE_LANG,
  };
}

async function createTemplate() {
  const { base, headers, name, lang } = requireConfig();
  console.log(`Enviando plantilla "${name}" (${lang}, UTILITY) a revisión de Meta…`);

  const res = await fetch(base, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name,
      language: lang,
      category: 'UTILITY',
      components: [{ type: 'BODY', text: BODY_TEXT, example: { body_text: [BODY_EXAMPLES] } }],
    }),
  });
  const data = (await res.json().catch(() => ({}))) as any;

  if (!res.ok) {
    const e = data?.error;
    console.error(`❌ Meta rechazó la solicitud: ${e?.error_user_msg || e?.message || res.statusText} (Code ${e?.code ?? '?'})`);
    if (e?.code === 100 && String(e?.error_subcode) === '2388023') {
      console.error('   Ya existe una plantilla con ese nombre e idioma. Usa otro nombre o consulta su estado.');
    }
    if (e?.code === 200 || e?.code === 10) {
      console.error('   El token no tiene el permiso whatsapp_business_management.');
    }
    process.exit(1);
  }

  console.log(`✅ Plantilla creada. id=${data.id} estado=${data.status} categoría=${data.category}`);
  console.log(`   Si no la tienes aún, define WHATSAPP_TEMPLATE_NAME=${name} en el entorno.`);
  console.log('   Consulta la aprobación con: npm run whatsapp:template:status');
}

async function templateStatus() {
  const { base, headers, name } = requireConfig();
  const url = `${base}?name=${encodeURIComponent(name)}&fields=name,language,status,category,rejected_reason`;
  const res = await fetch(url, { headers });
  const data = (await res.json().catch(() => ({}))) as any;

  if (!res.ok) {
    console.error(`❌ ${data?.error?.message || res.statusText} (Code ${data?.error?.code ?? '?'})`);
    process.exit(1);
  }
  const items: any[] = data?.data ?? [];
  if (items.length === 0) {
    console.log(`No existe una plantilla llamada "${name}". Créala con: npm run whatsapp:template:create`);
    return;
  }
  for (const t of items) {
    const reason = t.rejected_reason && t.rejected_reason !== 'NONE' ? ` · motivo: ${t.rejected_reason}` : '';
    console.log(`• ${t.name} [${t.language}] → ${t.status} (${t.category})${reason}`);
  }
}

const command = process.argv[2];
(command === 'create' ? createTemplate() : command === 'status' ? templateStatus() : Promise.reject(new Error('Uso: create | status')))
  .catch((err: unknown) => {
    console.error('❌', err instanceof Error ? err.message : err);
    process.exit(1);
  });
