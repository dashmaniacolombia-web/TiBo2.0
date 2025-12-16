import cron from 'node-cron';
import {
  getPendingScheduledBatches,
  updateScheduledBatchStatus,
  getAllClients,
  getAllInvoices,
  createDelivery,
  updateDeliveryStatus,
  createActivityLog,
  getActiveMessageTemplate,
} from './db';
import { processTemplate } from './templateProcessor';
import { sendWhatsAppMessage, simulateWhatsAppMessage } from './whatsappService';
import { notifyOwner } from './_core/notification';

/**
 * Ejecuta un lote programado
 */
async function executeBatch(batchId: number) {
  console.log(`[Scheduler] Ejecutando lote programado ID: ${batchId}`);

  try {
    // Marcar como procesando
    await updateScheduledBatchStatus(batchId, 'processing', {
      executedAt: new Date(),
    });

    // Obtener clientes y facturas
    const clients = await getAllClients();
    const invoices = await getAllInvoices();

    if (clients.length === 0 || invoices.length === 0) {
      throw new Error('No hay clientes o facturas disponibles');
    }

    // Obtener plantilla activa
    const activeTemplate = await getActiveMessageTemplate();

    let successCount = 0;
    let failedCount = 0;

    // Procesar cada factura
    for (const invoice of invoices) {
      try {
        // Encontrar cliente emparejado
        let matchedClient = null;

        if (invoice.extractedData) {
          const extractedData = JSON.parse(invoice.extractedData);

          if (extractedData.clientName) {
            const normalizedPdfName = extractedData.clientName.toLowerCase().trim();

            // Búsqueda exacta
            matchedClient = clients.find(
              (c) => c.name.toLowerCase().trim() === normalizedPdfName
            );

            // Búsqueda parcial si no se encontró exacta
            if (!matchedClient) {
              matchedClient = clients.find((c) => {
                const clientName = c.name.toLowerCase().trim();
                return clientName.includes(normalizedPdfName) || normalizedPdfName.includes(clientName);
              });
            }
          }
        }

        // Asignar al primer cliente si no hay coincidencia
        if (!matchedClient && clients.length > 0) {
          matchedClient = clients[0];
        }

        if (!matchedClient) {
          console.warn(`[Scheduler] No se encontró cliente para factura ${invoice.invoiceNumber}`);
          failedCount++;
          continue;
        }

        // Crear registro de entrega
        const delivery = await createDelivery({
          invoiceId: invoice.id,
          clientId: matchedClient.id,
          phoneNumber: matchedClient.phone,
          status: 'pending',
        });

        // Preparar variables para plantilla
        const extractedData = invoice.extractedData ? JSON.parse(invoice.extractedData) : {};
        const templateVariables = {
          nombre: matchedClient.name,
          numero_factura: invoice.invoiceNumber,
          monto: extractedData.amount || '',
          fecha: extractedData.date || '',
          email: matchedClient.email || '',
          telefono: matchedClient.phone,
        };

        // Procesar plantilla o usar mensaje por defecto
        const message = activeTemplate
          ? processTemplate(activeTemplate.content, templateVariables)
          : `Hola ${matchedClient.name}, adjunto encontrarás tu factura ${invoice.invoiceNumber}.`;

        // Enviar por WhatsApp (siempre simulación en lotes programados)
        const sendResult = await simulateWhatsAppMessage(
          matchedClient.phone,
          message,
          invoice.fileUrl
        );

        if (sendResult.success) {
          await updateDeliveryStatus(delivery.id, 'sent', sendResult.messageId);
          successCount++;
        } else {
          await updateDeliveryStatus(delivery.id, 'failed', undefined, sendResult.error);
          failedCount++;
        }

        // Pequeña pausa para no saturar
        await new Promise(resolve => setTimeout(resolve, 100));

      } catch (error) {
        console.error(`[Scheduler] Error procesando factura ${invoice.invoiceNumber}:`, error);
        failedCount++;
      }
    }

    // Marcar como completado
    await updateScheduledBatchStatus(batchId, 'completed', {
      successCount,
      failedCount,
    });

    // Notificar al propietario
    await notifyOwner({
      title: 'Lote programado ejecutado',
      content: `El lote programado ID ${batchId} se ejecutó exitosamente. ${successCount} envíos exitosos, ${failedCount} fallidos.`,
    });

    await createActivityLog({
      action: 'Lote programado ejecutado',
      details: `Lote ID ${batchId}: ${successCount} exitosos, ${failedCount} fallidos`,
      status: 'success',
    });

    console.log(`[Scheduler] Lote ${batchId} completado: ${successCount} exitosos, ${failedCount} fallidos`);

  } catch (error) {
    console.error(`[Scheduler] Error ejecutando lote ${batchId}:`, error);

    await updateScheduledBatchStatus(batchId, 'failed', {
      errorMessage: error instanceof Error ? error.message : 'Error desconocido',
    });

    await createActivityLog({
      action: 'Error en lote programado',
      details: `Lote ID ${batchId}: ${error instanceof Error ? error.message : 'Error desconocido'}`,
      status: 'error',
    });
  }
}

/**
 * Verifica y ejecuta lotes programados pendientes
 */
async function checkPendingBatches() {
  try {
    const pendingBatches = await getPendingScheduledBatches();

    for (const batch of pendingBatches) {
      console.log(`[Scheduler] Lote pendiente encontrado: ${batch.id} - ${batch.name}`);
      await executeBatch(batch.id);
    }
  } catch (error) {
    console.error('[Scheduler] Error verificando lotes pendientes:', error);
  }
}

/**
 * Inicializa el scheduler de cron
 */
export function initializeScheduler() {
  console.log('[Scheduler] Inicializando scheduler de lotes programados...');

  // Ejecutar cada minuto para verificar lotes pendientes
  cron.schedule('* * * * *', async () => {
    await checkPendingBatches();
  });

  console.log('[Scheduler] Scheduler inicializado (verificación cada minuto)');
}
