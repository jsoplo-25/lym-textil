import { env, getPublicFrontendBase } from '../config/env';
import { prisma } from '../config/prisma';

export interface WhatsAppSendResult {
  success: boolean;
  simulated?: boolean;
  messageId?: string;
  error?: string;
}

export interface ThresholdMilestoneCheckResult {
  checked: boolean;
  batchNumber?: string;
  totalFabricKg?: number;
  readyRollsCount?: number;
  readyKg?: number;
  accumulatedKg?: number;
  percentage?: number;
  notifiedMilestones?: number[];
  newlyNotified?: number[];
  errors?: string[];
  reason?: string;
}

/** Parámetros del cuerpo de la plantilla de hitos, en el orden {{1}}..{{6}}. */
export interface MilestoneTemplateVars {
  supplierName: string;
  batchNumber: string;
  percentage: number;
  progressText: string; // "450.00 Kg de 1500.00 Kg"
  readyText: string; // "2 rollo(s) (300.00 Kg)"
  /** Código de seguimiento: se usa como sufijo del botón "Ver seguimiento" (…/tracking/{{1}}). */
  trackingCode: string;
}

interface GraphCallOutcome {
  ok: boolean;
  data: any;
  networkError?: string;
}

/** Meta rechaza saltos de línea, tabs y más de 4 espacios seguidos en parámetros de plantilla. */
const sanitizeParam = (value: string | number): string =>
  String(value).replace(/[\n\t\r]+/g, ' ').replace(/ {5,}/g, '    ').trim() || '-';

export class WhatsAppService {
  /**
   * Normaliza el número para WhatsApp. Si es un celular local de 9 dígitos
   * antepone el código de país por defecto (WHATSAPP_DEFAULT_COUNTRY_CODE, Perú = 51).
   */
  static cleanPhoneNumber(rawPhone: string): string {
    if (!rawPhone) return '';
    let cleaned = rawPhone.replace(/[^\d+]/g, '');
    if (cleaned.startsWith('+')) {
      cleaned = cleaned.substring(1);
    }
    if (cleaned.length === 9 && cleaned.startsWith('9')) {
      cleaned = `${env.WHATSAPP_DEFAULT_COUNTRY_CODE}${cleaned}`;
    }
    return cleaned;
  }

  static isConfigured(): boolean {
    return Boolean(env.WHATSAPP_API_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
  }

  /** Meta exige plantilla cuando pasaron más de 24 h desde el último mensaje del cliente. */
  static isWindowClosedError(error?: string): boolean {
    if (!error) return false;
    const e = error.toLowerCase();
    return error.includes('131047') || e.includes('re-engagement') || e.includes('24 hour') || e.includes('template');
  }

  /** Llamada única a Graph API /messages (compartida por texto y plantilla). */
  private static async callMessagesApi(payload: Record<string, unknown>): Promise<GraphCallOutcome> {
    const url = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...payload }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await response.json().catch(() => ({}))) as any;
      return { ok: response.ok, data };
    } catch (err: unknown) {
      return {
        ok: false,
        data: null,
        networkError: err instanceof Error ? err.message : 'Error desconocido al invocar WhatsApp API',
      };
    }
  }

  private static toResult(outcome: GraphCallOutcome, fallbackMsg: string): WhatsAppSendResult {
    if (outcome.networkError) {
      console.error('[WhatsAppService] Error de conexión:', outcome.networkError);
      return { success: false, error: outcome.networkError };
    }
    if (!outcome.ok) {
      const e = outcome.data?.error;
      const code = e?.code ? ` (Code ${e.code})` : '';
      const subcode = e?.error_subcode ? ` (Subcode ${e.error_subcode})` : '';
      const details = e?.error_data?.details ? ` - ${e.error_data.details}` : '';
      console.error('[WhatsAppService] Error en respuesta de Meta API:', JSON.stringify(outcome.data));
      return { success: false, error: `${e?.message || fallbackMsg}${code}${subcode}${details}` };
    }
    return { success: true, messageId: outcome.data?.messages?.[0]?.id || 'msg_sent_ok' };
  }

  /**
   * Sin credenciales: en desarrollo se simula; en producción se falla para no marcar
   * hitos como notificados cuando en realidad no se envió nada.
   */
  private static notConfiguredResult(cleanedPhone: string): WhatsAppSendResult {
    if (env.NODE_ENV === 'production') {
      console.error('[WhatsAppService] WHATSAPP_API_TOKEN / WHATSAPP_PHONE_NUMBER_ID no configurados en producción.');
      return { success: false, error: 'WhatsApp no está configurado en el servidor.' };
    }
    console.warn(`[WhatsAppService] Credenciales no configuradas. Modo SIMULACIÓN para ${cleanedPhone}.`);
    return { success: true, simulated: true, messageId: `simulated_${Date.now()}` };
  }

  /** Mensaje de texto libre (solo llega dentro de la ventana de 24 h del cliente). */
  static async sendTextMessage(toPhone: string, text: string): Promise<WhatsAppSendResult> {
    const cleanedPhone = this.cleanPhoneNumber(toPhone);
    if (!cleanedPhone) return { success: false, error: 'Número de teléfono inválido o vacío.' };
    if (!this.isConfigured()) return this.notConfiguredResult(cleanedPhone);

    const outcome = await this.callMessagesApi({
      to: cleanedPhone,
      type: 'text',
      text: { preview_url: false, body: text },
    });
    return this.toResult(outcome, 'Error al enviar mensaje por WhatsApp');
  }

  /** Plantilla aprobada de Meta, con parámetros opcionales para el cuerpo ({{1}}, {{2}}…). */
  static async sendTemplateMessage(
    toPhone: string,
    templateName: string,
    languageCode: string,
    bodyParams: Array<string | number> = [],
    /** Sufijo dinámico del botón URL de la plantilla (si la plantilla tiene botón). */
    buttonUrlSuffix?: string
  ): Promise<WhatsAppSendResult> {
    const cleanedPhone = this.cleanPhoneNumber(toPhone);
    if (!cleanedPhone) return { success: false, error: 'Número de teléfono inválido o vacío.' };
    if (!this.isConfigured()) return this.notConfiguredResult(cleanedPhone);

    const outcome = await this.callMessagesApi({
      to: cleanedPhone,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
        ...(bodyParams.length > 0 || buttonUrlSuffix
          ? {
              components: [
                ...(bodyParams.length > 0
                  ? [
                      {
                        type: 'body',
                        parameters: bodyParams.map((p) => ({ type: 'text', text: sanitizeParam(p) })),
                      },
                    ]
                  : []),
                ...(buttonUrlSuffix
                  ? [
                      {
                        type: 'button',
                        sub_type: 'url',
                        index: '0',
                        parameters: [{ type: 'text', text: encodeURIComponent(buttonUrlSuffix) }],
                      },
                    ]
                  : []),
              ],
            }
          : {}),
      },
    });
    return this.toResult(outcome, 'Error al enviar plantilla WhatsApp');
  }

  /**
   * Aviso de hito. Con WHATSAPP_TEMPLATE_NAME usa siempre la plantilla aprobada
   * (única vía válida para iniciar conversación con un proveedor). Sin ella intenta
   * texto libre y, si la ventana de 24 h está cerrada, devuelve un error explicativo.
   */
  static async sendMilestoneNotification(
    toPhone: string,
    text: string,
    vars: MilestoneTemplateVars
  ): Promise<WhatsAppSendResult> {
    const templateName = env.WHATSAPP_TEMPLATE_NAME;
    if (templateName) {
      return this.sendTemplateMessage(
        toPhone,
        templateName,
        env.WHATSAPP_TEMPLATE_LANG,
        [vars.supplierName, vars.batchNumber, `${vars.percentage}%`, vars.progressText, vars.readyText],
        vars.trackingCode
      );
    }

    const result = await this.sendTextMessage(toPhone, text);
    if (!result.success && this.isWindowClosedError(result.error)) {
      return {
        success: false,
        error: `${result.error} — Falta configurar WHATSAPP_TEMPLATE_NAME con una plantilla aprobada en Meta para escribir a proveedores fuera de la ventana de 24 h.`,
      };
    }
    return result;
  }

  /**
   * Evalúa si un lote ha alcanzado los umbrales del 25%, 50%, 75% o 100% de rollos
   * en estado 'Listo para recojo' (o entregados acumulados) respecto al Total de kilos de tela.
   * Si se alcanza un umbral no notificado previamente, envía la notificación por WhatsApp al proveedor.
   */
  static async checkAndNotifyPickupThreshold(batchId: string): Promise<ThresholdMilestoneCheckResult> {
    try {
      const batch = await prisma.productionBatch.findUnique({
        where: { id: batchId },
        include: {
          supplier: true,
          rolls: true,
        },
      });

      if (!batch) {
        return { checked: false, reason: 'Lote no encontrado.' };
      }

      const totalFabricKg = batch.totalFabricKg ?? 0;
      if (totalFabricKg <= 0) {
        return {
          checked: false,
          batchNumber: batch.batchNumber,
          reason: 'El lote no tiene configurado el "Total de kilos de tela" (o es 0), por lo que no se pueden calcular porcentajes.',
        };
      }

      // Rollos que están actualmente listos para recojo
      const readyRolls = batch.rolls.filter((r: { status: string; weight: number | null }) => r.status === 'READY_FOR_PICKUP');
      const readyKg = readyRolls.reduce((sum: number, r: { weight: number | null }) => sum + (r.weight || 0), 0);
      const readyRollsCount = readyRolls.length;

      // Rollos acumulados que han completado producción y alcanzaron recojo o entrega
      const completedRolls = batch.rolls.filter(
        (r: { status: string; weight: number | null }) => r.status === 'READY_FOR_PICKUP' || r.status === 'DELIVERED'
      );
      const accumulatedKg = completedRolls.reduce((sum: number, r: { weight: number | null }) => sum + (r.weight || 0), 0);

      // Porcentaje alcanzado con respecto al total de kilos de tela proyectados
      const rawPercentage = (accumulatedKg / totalFabricKg) * 100;
      const currentPercentage = Math.floor(rawPercentage);

      const targetMilestones = [25, 50, 75, 100];
      const rawNotifiedList = Array.isArray(batch.notifiedMilestones) ? [...batch.notifiedMilestones] : [];

      // Normalizar: si un hito superior ya fue notificado, marcar automáticamente
      // todos los inferiores como notificados (evita reenvíos de hitos menores)
      const highestNotified = rawNotifiedList.length > 0 ? Math.max(...rawNotifiedList.map(Number)) : 0;
      const notifiedList = [...new Set([
        ...rawNotifiedList,
        ...targetMilestones.filter((m) => m <= highestNotified),
      ])];

      const newlyNotified: number[] = [];
      const errors: string[] = [];

      const supplierPhone = batch.supplier?.phone || '';
      const supplierName = batch.supplier?.name || batch.supplierName || 'Estimado Proveedor';

      // Asegurar que el lote tenga código de seguimiento único
      let trackingCode = batch.trackingCode;
      if (!trackingCode) {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let random = '';
        for (let i = 0; i < 6; i++) {
          random += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        trackingCode = `TRK-${random}`;
        try {
          await prisma.productionBatch.update({
            where: { id: batch.id },
            data: { trackingCode },
          });
        } catch {
          // Continuar con trackingCode generado si fallara el update
        }
      }

      // URL oficial de seguimiento para proveedores
      const frontendBase = getPublicFrontendBase();
      const trackingUrl = `${frontendBase}/tracking/${encodeURIComponent(trackingCode)}`;

      // Determinar qué hitos nuevos se han alcanzado (no notificados previamente)
      const pendingMilestones = targetMilestones.filter(
        (m) => currentPercentage >= m && !notifiedList.includes(m)
      );

      if (pendingMilestones.length > 0) {
        // Solo enviar notificación del hito MÁS ALTO alcanzado
        // Los hitos anteriores se marcan como notificados silenciosamente
        const highestMilestone = pendingMilestones[pendingMilestones.length - 1];
        const skippedMilestones = pendingMilestones.slice(0, -1);

        // Reservar los hitos de forma atómica ANTES de enviar: si otra petición concurrente
        // (updateRoll / approveRoll) ya reservó este hito, no se envía el mensaje dos veces.
        const claim = await prisma.productionBatch.updateMany({
          where: { id: batch.id, NOT: { notifiedMilestones: { has: highestMilestone } } },
          data: { notifiedMilestones: { push: [...skippedMilestones, highestMilestone] } },
        });
        if (claim.count === 0) {
          return {
            checked: true,
            batchNumber: batch.batchNumber,
            totalFabricKg,
            readyRollsCount,
            readyKg: parseFloat(readyKg.toFixed(2)),
            accumulatedKg: parseFloat(accumulatedKg.toFixed(2)),
            percentage: currentPercentage,
            notifiedMilestones: notifiedList,
            newlyNotified: [],
            reason: `El hito ${highestMilestone}% ya fue notificado por otro proceso.`,
          };
        }

        // Hitos saltados: quedan registrados como notificados sin enviar mensaje
        for (const skipped of skippedMilestones) {
          notifiedList.push(skipped);
          newlyNotified.push(skipped);

          try {
            await prisma.whatsAppNotificationLog.create({
              data: {
                batchId: batch.id,
                supplierId: batch.supplierId,
                supplierName,
                phoneNumber: supplierPhone || 'SIN_NUMERO',
                percentage: skipped,
                totalKg: totalFabricKg,
                readyKg,
                rollsCount: readyRollsCount,
                message: `[SALTADO] Hito ${skipped}% superado directamente. Se notificó el hito ${highestMilestone}% en su lugar.`,
                status: 'SKIPPED',
                responseId: null,
                errorDetails: null,
              },
            });
          } catch (logErr: unknown) {
            console.error('[WhatsAppService] Error al guardar log de hito saltado:', logErr);
          }
        }

        // Enviar notificación SOLO del hito más alto
        const message = [
          `🏭 *TEXTILES L&M - Notificación de Recojo de Rollos*`,
          ``,
          `Estimado(a) *${supplierName}*, le informamos sobre el avance de producción de su lote:`,
          ``,
          `📦 *Lote:* ${batch.batchNumber}`,
          `🔍 *Código de Seguimiento:* ${trackingCode}`,
          `🎯 *Avance de producción:* ¡Se ha alcanzado el *${highestMilestone}%*! (${accumulatedKg.toFixed(2)} Kg de ${totalFabricKg.toFixed(2)} Kg)`,
          `🧺 *Rollos disponibles para recojo:* ${readyRollsCount} rollo(s) (${readyKg.toFixed(2)} Kg)`,
          ``,
          `🌐 *Ver seguimiento en vivo de sus rollos:*`,
          `${trackingUrl}`,
          ``,
          `Puede coordinar con planta para el recojo de los rollos disponibles.`,
          `📍 *Textiles L&M*`,
        ].join('\n');

        let sendStatus = 'SENT';
        let delivered = false;
        let responseId: string | undefined = undefined;
        let errorDetails: string | undefined = undefined;

        if (!supplierPhone) {
          sendStatus = 'FAILED';
          errorDetails = 'El proveedor no tiene número de teléfono / WhatsApp registrado en su ficha.';
          errors.push(`Hito ${highestMilestone}%: Proveedor sin teléfono registrado.`);
        } else {
          const sendResult = await this.sendMilestoneNotification(supplierPhone, message, {
            supplierName,
            batchNumber: batch.batchNumber,
            percentage: highestMilestone,
            progressText: `${accumulatedKg.toFixed(2)} Kg de ${totalFabricKg.toFixed(2)} Kg`,
            readyText: `${readyRollsCount} rollo(s) (${readyKg.toFixed(2)} Kg)`,
            trackingCode,
          });

          if (sendResult.success) {
            sendStatus = sendResult.simulated ? 'SIMULATED' : 'SENT';
            responseId = sendResult.messageId;
            newlyNotified.push(highestMilestone);
            notifiedList.push(highestMilestone);
            delivered = true;
          } else {
            sendStatus = 'FAILED';
            errorDetails = sendResult.error || 'Error al enviar por WhatsApp';
            errors.push(`Hito ${highestMilestone}%: ${errorDetails}`);
          }
        }

        // Si no se pudo enviar, liberar la reserva del hito para reintentarlo en el próximo evento
        if (!delivered) {
          try {
            const fresh = await prisma.productionBatch.findUnique({
              where: { id: batch.id },
              select: { notifiedMilestones: true },
            });
            await prisma.productionBatch.update({
              where: { id: batch.id },
              data: {
                notifiedMilestones: {
                  set: (fresh?.notifiedMilestones ?? []).filter((m: number) => m !== highestMilestone),
                },
              },
            });
          } catch (releaseErr: unknown) {
            console.error('[WhatsAppService] Error al liberar reserva de hito:', releaseErr);
          }
        }

        // Registrar en bitácora de notificaciones de WhatsApp
        try {
          await prisma.whatsAppNotificationLog.create({
            data: {
              batchId: batch.id,
              supplierId: batch.supplierId,
              supplierName,
              phoneNumber: supplierPhone || 'SIN_NUMERO',
              percentage: highestMilestone,
              totalKg: totalFabricKg,
              readyKg,
              rollsCount: readyRollsCount,
              message,
              status: sendStatus,
              responseId: responseId || null,
              errorDetails: errorDetails || null,
            },
          });
        } catch (logErr: unknown) {
          console.error('[WhatsAppService] Error al guardar log de WhatsApp:', logErr);
        }
      }

      return {
        checked: true,
        batchNumber: batch.batchNumber,
        totalFabricKg,
        readyRollsCount,
        readyKg: parseFloat(readyKg.toFixed(2)),
        accumulatedKg: parseFloat(accumulatedKg.toFixed(2)),
        percentage: currentPercentage,
        notifiedMilestones: notifiedList,
        newlyNotified,
        errors: errors.length > 0 ? errors : undefined,
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Error inesperado al calcular hitos de WhatsApp';
      console.error('[WhatsAppService] Error en checkAndNotifyPickupThreshold:', err);
      return { checked: false, reason: errorMsg };
    }
  }
}
