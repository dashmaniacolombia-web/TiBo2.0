import cron from 'node-cron';
import {
  getRetryConfig,
  getDeliveriesForRetry,
  updateDeliveryAfterRetry,
  scheduleRetry,
  createActivityLog,
  initializeRetryConfig,
} from './db';
import { sendWhatsAppMessage, simulateWhatsAppMessage } from './whatsappService';
import { notifyOwner } from './_core/notification';

/**
 * Procesa un reintento de envío
 */
async function processRetry(delivery: any, config: any) {
  console.log(`[Retry] Procesando reintento para delivery ID: ${delivery.id} (intento ${delivery.retryCount + 1}/${config.maxRetries})`);

  try {
    // Obtener URL de factura (asumiendo que está en la tabla invoices)
    // Por ahora usaremos simulación
    const sendResult = await simulateWhatsAppMessage(
      delivery.phoneNumber,
      `Reintento de envío de factura`,
      ''
    );

    if (sendResult.success) {
      // Envío exitoso
      await updateDeliveryAfterRetry(delivery.id, true, sendResult.messageId);

      await createActivityLog({
        action: 'Reintento exitoso',
        details: `Delivery ID ${delivery.id} enviado exitosamente en intento ${delivery.retryCount + 1}`,
        status: 'success',
      });

      console.log(`[Retry] Delivery ${delivery.id} enviado exitosamente`);
    } else {
      // Envío fallido, programar siguiente reintento
      await updateDeliveryAfterRetry(delivery.id, false, undefined, sendResult.error);
      await scheduleRetry(delivery.id, config.retryIntervalMinutes, config.maxRetries);

      const newRetryCount = delivery.retryCount + 1;

      if (newRetryCount >= config.maxRetries) {
        // Reintentos agotados
        console.log(`[Retry] Delivery ${delivery.id} agotó todos los reintentos`);

        if (config.notifyOnFailure === 1) {
          await notifyOwner({
            title: 'Reintentos agotados',
            content: `El envío a ${delivery.phoneNumber} (Delivery ID: ${delivery.id}) falló después de ${config.maxRetries} intentos. Error: ${sendResult.error}`,
          });
        }

        await createActivityLog({
          action: 'Reintentos agotados',
          details: `Delivery ID ${delivery.id} falló después de ${config.maxRetries} intentos`,
          status: 'error',
        });
      } else {
        console.log(`[Retry] Delivery ${delivery.id} programado para reintento en ${config.retryIntervalMinutes} minutos`);

        await createActivityLog({
          action: 'Reintento programado',
          details: `Delivery ID ${delivery.id} programado para reintento ${newRetryCount + 1}/${config.maxRetries}`,
          status: 'info',
        });
      }
    }
  } catch (error) {
    console.error(`[Retry] Error procesando reintento para delivery ${delivery.id}:`, error);

    await updateDeliveryAfterRetry(
      delivery.id,
      false,
      undefined,
      error instanceof Error ? error.message : 'Error desconocido'
    );

    await scheduleRetry(delivery.id, config.retryIntervalMinutes, config.maxRetries);
  }
}

/**
 * Verifica y procesa reintentos pendientes
 */
async function checkPendingRetries() {
  try {
    const config = await getRetryConfig();

    if (!config || config.enabled !== 1) {
      return; // Sistema de reintentos deshabilitado
    }

    const pendingRetries = await getDeliveriesForRetry();

    if (pendingRetries.length === 0) {
      return;
    }

    console.log(`[Retry] ${pendingRetries.length} reintentos pendientes encontrados`);

    for (const delivery of pendingRetries) {
      await processRetry(delivery, config);

      // Pequeña pausa para no saturar
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  } catch (error) {
    console.error('[Retry] Error verificando reintentos pendientes:', error);
  }
}

/**
 * Inicializa el procesador de reintentos
 */
export async function initializeRetryProcessor() {
  console.log('[Retry] Inicializando procesador de reintentos...');

  // Inicializar configuración por defecto si no existe
  await initializeRetryConfig();

  // Ejecutar cada minuto para verificar reintentos pendientes
  cron.schedule('* * * * *', async () => {
    await checkPendingRetries();
  });

  console.log('[Retry] Procesador de reintentos inicializado (verificación cada minuto)');
}
