import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';

const router = Router();

/** Orden de avance del estado de entrega: nunca se retrocede (ej. READ → DELIVERED). */
const STATUS_RANK: Record<string, number> = { SENT: 1, DELIVERED: 2, READ: 3 };

const META_TO_LOG_STATUS: Record<string, string> = {
  sent: 'SENT',
  delivered: 'DELIVERED',
  read: 'READ',
  failed: 'FAILED',
};

function isValidSignature(req: Request & { rawBody?: Buffer }): boolean {
  const secret = env.WHATSAPP_APP_SECRET;
  if (!secret) {
    // Sin App Secret no se puede validar: solo se tolera fuera de producción
    return env.NODE_ENV !== 'production';
  }
  const header = req.header('x-hub-signature-256') || '';
  if (!header.startsWith('sha256=') || !req.rawBody) return false;
  const expected = crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
  const received = header.slice('sha256='.length);
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * GET: verificación del webhook (Meta envía hub.mode, hub.verify_token y hub.challenge).
 * Configura la misma cadena en WHATSAPP_WEBHOOK_VERIFY_TOKEN y en el panel de Meta.
 */
router.get('/', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expected = env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode === 'subscribe' && expected && token === expected) {
    res.status(200).send(String(challenge ?? ''));
    return;
  }
  res.sendStatus(403);
});

/**
 * POST: estados de entrega (sent / delivered / read / failed) de los mensajes enviados.
 * Actualiza la bitácora de notificaciones usando el id de mensaje (responseId).
 */
router.post('/', async (req: Request, res: Response) => {
  if (!isValidSignature(req as Request & { rawBody?: Buffer })) {
    res.sendStatus(401);
    return;
  }

  // Responder rápido: Meta reintenta si tarda o falla
  res.sendStatus(200);

  try {
    const entries: any[] = Array.isArray(req.body?.entry) ? req.body.entry : [];
    for (const entry of entries) {
      for (const change of entry?.changes ?? []) {
        for (const st of change?.value?.statuses ?? []) {
          const newStatus = META_TO_LOG_STATUS[String(st?.status)];
          if (!st?.id || !newStatus) continue;

          const log = await prisma.whatsAppNotificationLog.findFirst({ where: { responseId: String(st.id) } });
          if (!log) continue;

          if (newStatus === 'FAILED') {
            const err = st.errors?.[0];
            const detail = err ? `${err.title || err.message || 'Error de entrega'} (Code ${err.code})` : 'Entrega fallida';
            await prisma.whatsAppNotificationLog.update({
              where: { id: log.id },
              data: { status: 'FAILED', errorDetails: detail },
            });
            // Entrega fallida: liberar el hito para poder reintentarlo
            const batch = await prisma.productionBatch.findUnique({
              where: { id: log.batchId },
              select: { notifiedMilestones: true },
            });
            if (batch) {
              await prisma.productionBatch.update({
                where: { id: log.batchId },
                data: { notifiedMilestones: { set: batch.notifiedMilestones.filter((m: number) => m !== log.percentage) } },
              });
            }
            continue;
          }

          if ((STATUS_RANK[newStatus] ?? 0) > (STATUS_RANK[log.status] ?? 0)) {
            await prisma.whatsAppNotificationLog.update({ where: { id: log.id }, data: { status: newStatus } });
          }
        }
      }
    }
  } catch (err: unknown) {
    console.error('[WhatsAppWebhook] Error procesando estados:', err);
  }
});

export default router;
