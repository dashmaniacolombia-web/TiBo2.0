import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { 
  bulkCreateClients, 
  getAllClients, 
  deleteAllClients,
  bulkCreateInvoices,
  getAllInvoices,
  deleteAllInvoices,
  createDelivery,
  updateDeliveryStatus,
  getAllDeliveries,
  getDeliveriesByStatus,
  deleteAllDeliveries,
  createActivityLog,
  getAllActivityLogs,
  deleteAllActivityLogs,
  createBatchProcess,
  updateBatchProcess,
  getLatestBatchProcess,
  getAllBatchProcesses,
  getInvoiceByNumber,
  updateInvoiceClient,
  createMessageTemplate,
  getAllMessageTemplates,
  getMessageTemplateById,
  getActiveMessageTemplate,
  updateMessageTemplate,
  setActiveTemplate,
  deleteMessageTemplate,
  initializeDefaultTemplates,
  createScheduledBatch,
  getAllScheduledBatches,
  getScheduledBatchById,
  updateScheduledBatchStatus,
  deleteScheduledBatch,
  getRetryConfig,
  createOrUpdateRetryConfig,
  scheduleRetry,
  getDeliveryStats,
  getDeliveryTrends,
  getHourlyDistribution,
  getTopClients,
  getRetryPerformance,
  createClientSegment,
  getAllClientSegments,
  getClientSegmentById,
  updateClientSegment,
  deleteClientSegment,
  evaluateSegmentFilters,
} from "./db";
import { processExcelFile, validateExcelFile } from "./excelProcessor";
import { processPDFFile, validatePDFFile } from "./pdfProcessor";
import { sendWhatsAppMessage, simulateWhatsAppMessage } from "./whatsappService";
import { notifyOwner } from "./_core/notification";
import { processTemplate, validateTemplate, generatePreview, AVAILABLE_VARIABLES } from "./templateProcessor";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // ==================== UPLOAD & PROCESS ====================
  
  upload: router({
    /**
     * Procesa archivo Excel y guarda clientes en la base de datos
     */
    processExcel: protectedProcedure
      .input(z.object({
        fileData: z.string(), // Base64 encoded
        fileName: z.string(),
      }))
      .mutation(async ({ input }) => {
        try {
          // Decodificar base64
          const buffer = Buffer.from(input.fileData, 'base64');

          // Validar archivo
          const validation = validateExcelFile(buffer);
          if (!validation.valid) {
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: validation.error || 'Archivo Excel inválido',
            });
          }

          // Procesar archivo
          const { clients, errors } = await processExcelFile(buffer);

          if (errors.length > 0 && clients.length === 0) {
            await createActivityLog({
              action: 'Procesamiento de Excel',
              details: `Errores: ${errors.join(', ')}`,
              status: 'error',
            });

            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: `Errores en el archivo: ${errors.join(', ')}`,
            });
          }

          // Limpiar clientes existentes
          await deleteAllClients();

          // Guardar nuevos clientes
          if (clients.length > 0) {
            await bulkCreateClients(clients);
          }

          await createActivityLog({
            action: 'Procesamiento de Excel',
            details: `${clients.length} clientes importados. ${errors.length} errores.`,
            status: errors.length > 0 ? 'info' : 'success',
          });

          return {
            success: true,
            clientsCount: clients.length,
            errors,
          };

        } catch (error) {
          if (error instanceof TRPCError) throw error;
          
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: error instanceof Error ? error.message : 'Error al procesar Excel',
          });
        }
      }),

    /**
     * Procesa múltiples archivos PDF y los guarda en S3 y base de datos
     */
    processPDFs: protectedProcedure
      .input(z.object({
        files: z.array(z.object({
          fileData: z.string(), // Base64 encoded
          fileName: z.string(),
        })),
      }))
      .mutation(async ({ input }) => {
        try {
          const results = {
            successful: 0,
            failed: 0,
            errors: [] as string[],
          };

          // Limpiar facturas existentes
          await deleteAllInvoices();

          // Procesar cada PDF
          for (const file of input.files) {
            try {
              const buffer = Buffer.from(file.fileData, 'base64');

              // Validar PDF
              const validation = await validatePDFFile(buffer);
              if (!validation.valid) {
                results.failed++;
                results.errors.push(`${file.fileName}: ${validation.error}`);
                continue;
              }

              // Procesar y subir a S3
              const processed = await processPDFFile(buffer, file.fileName);
              if (!processed) {
                results.failed++;
                results.errors.push(`${file.fileName}: Error al procesar`);
                continue;
              }

              // Guardar en base de datos
              await bulkCreateInvoices([{
                invoiceNumber: processed.extractedData.invoiceNumber,
                fileName: processed.fileName,
                fileKey: processed.fileKey,
                fileUrl: processed.fileUrl,
                extractedData: JSON.stringify(processed.extractedData),
              }]);

              results.successful++;

            } catch (error) {
              results.failed++;
              results.errors.push(`${file.fileName}: ${error instanceof Error ? error.message : 'Error desconocido'}`);
            }
          }

          await createActivityLog({
            action: 'Procesamiento de PDFs',
            details: `${results.successful} exitosos, ${results.failed} fallidos`,
            status: results.failed > 0 ? 'info' : 'success',
          });

          return results;

        } catch (error) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: error instanceof Error ? error.message : 'Error al procesar PDFs',
          });
        }
      }),
  }),

  // ==================== SCHEDULED BATCHES ====================

  scheduled: router({
    /**
     * Crear un nuevo lote programado
     */
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1, 'El nombre es requerido'),
        description: z.string().optional(),
        scheduledDate: z.date(),
        excelFileName: z.string().optional(),
        pdfCount: z.number().default(0),
        useSimulation: z.boolean().default(true),
      }))
      .mutation(async ({ input, ctx }) => {
        // Validar que la fecha sea futura
        if (input.scheduledDate <= new Date()) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'La fecha programada debe ser futura',
          });
        }

        await createScheduledBatch({
          name: input.name,
          description: input.description,
          scheduledDate: input.scheduledDate,
          excelFileName: input.excelFileName,
          pdfCount: input.pdfCount,
          useSimulation: input.useSimulation ? 1 : 0,
          status: 'pending',
          createdBy: ctx.user.id,
        });

        await createActivityLog({
          action: 'Lote programado creado',
          details: `Lote "${input.name}" programado para ${input.scheduledDate.toLocaleString()}`,
          status: 'info',
        });

        return { success: true };
      }),

    /**
     * Obtener todos los lotes programados
     */
    getAll: protectedProcedure
      .query(async () => {
        const batches = await getAllScheduledBatches();
        
        // Convertir tinyint a boolean
        return batches.map(batch => ({
          ...batch,
          useSimulation: batch.useSimulation === 1,
        }));
      }),

    /**
     * Cancelar un lote programado
     */
    cancel: protectedProcedure
      .input(z.object({
        id: z.number(),
      }))
      .mutation(async ({ input }) => {
        const batch = await getScheduledBatchById(input.id);

        if (!batch) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Lote no encontrado',
          });
        }

        if (batch.status !== 'pending') {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'Solo se pueden cancelar lotes pendientes',
          });
        }

        await updateScheduledBatchStatus(input.id, 'cancelled');

        await createActivityLog({
          action: 'Lote programado cancelado',
          details: `Lote "${batch.name}" cancelado`,
          status: 'info',
        });

        return { success: true };
      }),

    /**
     * Eliminar un lote programado
     */
    delete: protectedProcedure
      .input(z.object({
        id: z.number(),
      }))
      .mutation(async ({ input }) => {
        const batch = await getScheduledBatchById(input.id);

        if (!batch) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Lote no encontrado',
          });
        }

        await deleteScheduledBatch(input.id);

        await createActivityLog({
          action: 'Lote programado eliminado',
          details: `Lote "${batch.name}" eliminado`,
          status: 'info',
        });

        return { success: true };
      }),
  }),

  // ==================== RETRY CONFIG ====================

  retry: router({
    /**
     * Obtener configuración de reintentos
     */
    getConfig: protectedProcedure
      .query(async () => {
        const config = await getRetryConfig();
        
        if (!config) {
          return {
            maxRetries: 3,
            retryIntervalMinutes: 5,
            notifyOnFailure: true,
            enabled: true,
          };
        }
        
        return {
          ...config,
          notifyOnFailure: config.notifyOnFailure === 1,
          enabled: config.enabled === 1,
        };
      }),

    /**
     * Actualizar configuración de reintentos
     */
    updateConfig: protectedProcedure
      .input(z.object({
        maxRetries: z.number().min(1).max(10),
        retryIntervalMinutes: z.number().min(1).max(60),
        notifyOnFailure: z.boolean(),
        enabled: z.boolean(),
      }))
      .mutation(async ({ input }) => {
        await createOrUpdateRetryConfig({
          maxRetries: input.maxRetries,
          retryIntervalMinutes: input.retryIntervalMinutes,
          notifyOnFailure: input.notifyOnFailure ? 1 : 0,
          enabled: input.enabled ? 1 : 0,
        });

        await createActivityLog({
          action: 'Configuración de reintentos actualizada',
          details: `Max reintentos: ${input.maxRetries}, Intervalo: ${input.retryIntervalMinutes}min, Notificar: ${input.notifyOnFailure}, Habilitado: ${input.enabled}`,
          status: 'info',
        });

        return { success: true };
      }),

    /**
     * Forzar reintento manual de un envío fallido
     */
    forceRetry: protectedProcedure
      .input(z.object({
        deliveryId: z.number(),
      }))
      .mutation(async ({ input }) => {
        const config = await getRetryConfig();
        if (!config) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Configuración de reintentos no encontrada',
          });
        }

        await scheduleRetry(input.deliveryId, 0, config.maxRetries); // Intervalo 0 = inmediato

        await createActivityLog({
          action: 'Reintento manual forzado',
          details: `Delivery ID ${input.deliveryId}`,
          status: 'info',
        });

        return { success: true };
      }),
  }),

  // ==================== ANALYTICS ====================

  analytics: router({
    /**
     * Obtener estadísticas generales de envíos
     */
    getStats: protectedProcedure
      .input(z.object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      }).optional())
      .query(async ({ input }) => {
        const startDate = input?.startDate ? new Date(input.startDate) : undefined;
        const endDate = input?.endDate ? new Date(input.endDate) : undefined;
        
        return await getDeliveryStats(startDate, endDate);
      }),

    /**
     * Obtener tendencias de envíos por día
     */
    getTrends: protectedProcedure
      .input(z.object({
        days: z.number().min(1).max(90).default(7),
      }).optional())
      .query(async ({ input }) => {
        return await getDeliveryTrends(input?.days || 7);
      }),

    /**
     * Obtener distribución horaria de envíos
     */
    getHourlyDistribution: protectedProcedure
      .query(async () => {
        return await getHourlyDistribution();
      }),

    /**
     * Obtener top clientes con más facturas
     */
    getTopClients: protectedProcedure
      .input(z.object({
        limit: z.number().min(1).max(50).default(10),
      }).optional())
      .query(async ({ input }) => {
        return await getTopClients(input?.limit || 10);
      }),

    /**
     * Obtener rendimiento del sistema de reintentos
     */
    getRetryPerformance: protectedProcedure
      .query(async () => {
        return await getRetryPerformance();
      }),
  }),

  // ==================== CLIENT SEGMENTS ====================

  segments: router({
    /**
     * Crear nuevo segmento de clientes
     */
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(255),
        description: z.string().optional(),
        filters: z.object({
          nameContains: z.string().optional(),
          emailContains: z.string().optional(),
          emailDomain: z.string().optional(),
          minInvoices: z.number().optional(),
          maxInvoices: z.number().optional(),
          hasSuccessfulDeliveries: z.boolean().optional(),
          hasFailedDeliveries: z.boolean().optional(),
        }),
      }))
      .mutation(async ({ input }) => {
        // Evaluar filtros para contar clientes
        const matchingClients = await evaluateSegmentFilters(input.filters);

        const segment = await createClientSegment({
          name: input.name,
          description: input.description || null,
          filters: JSON.stringify(input.filters),
          clientCount: matchingClients.length,
        });

        await createActivityLog({
          action: 'Segmento creado',
          details: `Segmento "${input.name}" con ${matchingClients.length} clientes`,
          status: 'success',
        });

        return segment;
      }),

    /**
     * Obtener todos los segmentos
     */
    getAll: protectedProcedure
      .query(async () => {
        return await getAllClientSegments();
      }),

    /**
     * Obtener segmento por ID
     */
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return await getClientSegmentById(input.id);
      }),

    /**
     * Actualizar segmento
     */
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(255).optional(),
        description: z.string().optional(),
        filters: z.object({
          nameContains: z.string().optional(),
          emailContains: z.string().optional(),
          emailDomain: z.string().optional(),
          minInvoices: z.number().optional(),
          maxInvoices: z.number().optional(),
          hasSuccessfulDeliveries: z.boolean().optional(),
          hasFailedDeliveries: z.boolean().optional(),
        }).optional(),
      }))
      .mutation(async ({ input }) => {
        const updateData: any = {};

        if (input.name) updateData.name = input.name;
        if (input.description !== undefined) updateData.description = input.description;

        if (input.filters) {
          const matchingClients = await evaluateSegmentFilters(input.filters);
          updateData.filters = JSON.stringify(input.filters);
          updateData.clientCount = matchingClients.length;
        }

        await updateClientSegment(input.id, updateData);

        await createActivityLog({
          action: 'Segmento actualizado',
          details: `Segmento ID ${input.id}`,
          status: 'success',
        });

        return { success: true };
      }),

    /**
     * Eliminar segmento
     */
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteClientSegment(input.id);

        await createActivityLog({
          action: 'Segmento eliminado',
          details: `Segmento ID ${input.id}`,
          status: 'info',
        });

        return { success: true };
      }),

    /**
     * Vista previa de clientes en segmento
     */
    preview: protectedProcedure
      .input(z.object({
        filters: z.object({
          nameContains: z.string().optional(),
          emailContains: z.string().optional(),
          emailDomain: z.string().optional(),
          minInvoices: z.number().optional(),
          maxInvoices: z.number().optional(),
          hasSuccessfulDeliveries: z.boolean().optional(),
          hasFailedDeliveries: z.boolean().optional(),
        }),
      }))
      .query(async ({ input }) => {
        const matchingClients = await evaluateSegmentFilters(input.filters);
        return matchingClients;
      }),
  }),

  // ==================== MATCHING PREVIEW ====================

  matching: router({
    /**
     * Genera vista previa de emparejamientos entre facturas y clientes
     */
    generatePreview: protectedProcedure
      .query(async () => {
        const clients = await getAllClients();
        const invoices = await getAllInvoices();

        if (clients.length === 0) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'No hay clientes cargados. Primero carga el archivo Excel.',
          });
        }

        if (invoices.length === 0) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'No hay facturas cargadas. Primero carga los archivos PDF.',
          });
        }

        // Generar emparejamientos
        const matchings = invoices.map((invoice) => {
          let matchedClient = null;
          let confidence: 'high' | 'medium' | 'low' = 'low';
          let matchReason = 'Sin coincidencia';

          // Intentar emparejar por datos extraídos del PDF
          if (invoice.extractedData) {
            const extractedData = JSON.parse(invoice.extractedData);
            
            if (extractedData.clientName) {
              const normalizedPdfName = extractedData.clientName.toLowerCase().trim();
              
              // Búsqueda exacta
              matchedClient = clients.find(
                (c) => c.name.toLowerCase().trim() === normalizedPdfName
              );

              if (matchedClient) {
                confidence = 'high';
                matchReason = 'Nombre exacto en PDF';
              } else {
                // Búsqueda parcial
                matchedClient = clients.find(
                  (c) => {
                    const clientName = c.name.toLowerCase().trim();
                    return clientName.includes(normalizedPdfName) || normalizedPdfName.includes(clientName);
                  }
                );

                if (matchedClient) {
                  confidence = 'medium';
                  matchReason = 'Nombre similar en PDF';
                }
              }
            }
          }

          // Si no se encontró coincidencia, asignar al primer cliente
          if (!matchedClient && clients.length > 0) {
            matchedClient = clients[0];
            confidence = 'low';
            matchReason = 'Asignación automática (revisar)';
          }

          return {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            invoiceFileName: invoice.fileName,
            invoiceFileUrl: invoice.fileUrl,
            extractedData: invoice.extractedData ? JSON.parse(invoice.extractedData) : null,
            matchedClientId: matchedClient?.id || null,
            matchedClientName: matchedClient?.name || 'Sin asignar',
            matchedClientPhone: matchedClient?.phone || '',
            matchedClientEmail: matchedClient?.email || '',
            confidence,
            matchReason,
          };
        });

        return {
          matchings,
          clients,
          stats: {
            total: matchings.length,
            high: matchings.filter(m => m.confidence === 'high').length,
            medium: matchings.filter(m => m.confidence === 'medium').length,
            low: matchings.filter(m => m.confidence === 'low').length,
          },
        };
      }),

    /**
     * Actualiza el emparejamiento de una factura
     */
    updateMatching: protectedProcedure
      .input(z.object({
        invoiceId: z.number(),
        clientId: z.number(),
      }))
      .mutation(async ({ input }) => {
        await updateInvoiceClient(input.invoiceId, input.clientId);

        await createActivityLog({
          action: 'Emparejamiento actualizado',
          details: `Factura ID ${input.invoiceId} reasignada a cliente ID ${input.clientId}`,
          status: 'info',
        });

        return { success: true };
      }),
  }),

  // ==================== DELIVERY OPERATIONS ====================

  delivery: router({  /**
     * Inicia el proceso de envío masivo
     */
    startBatchDelivery: protectedProcedure
      .input(z.object({
        whatsappConfig: z.object({
          apiUrl: z.string().optional(),
          accessToken: z.string().optional(),
          phoneNumberId: z.string().optional(),
        }).optional(),
        useSimulation: z.boolean().default(true),
      }))
      .mutation(async ({ ctx, input }) => {
        try {
          // Obtener clientes y facturas
          const clients = await getAllClients();
          const invoices = await getAllInvoices();

          if (clients.length === 0) {
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: 'No hay clientes cargados',
            });
          }

          if (invoices.length === 0) {
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: 'No hay facturas cargadas',
            });
          }

          // Crear proceso batch
          const batchProcess = await createBatchProcess({
            userId: ctx.user.id,
            totalClients: clients.length,
            totalInvoices: invoices.length,
            status: 'processing',
          });

          // Limpiar entregas anteriores
          await deleteAllDeliveries();

          await createActivityLog({
            action: 'Inicio de envío masivo',
            details: `${clients.length} clientes, ${invoices.length} facturas`,
            status: 'info',
          });

          // Emparejar facturas con clientes y crear entregas
          let successCount = 0;
          let failCount = 0;

          for (const invoice of invoices) {
            try {
              // Buscar cliente por nombre en los datos extraídos del PDF
              let matchedClient = null;
              
              if (invoice.extractedData) {
                const extractedData = JSON.parse(invoice.extractedData);
                const pdfClientName = extractedData.clientName?.toLowerCase().trim();

                if (pdfClientName) {
                  matchedClient = clients.find(c => 
                    c.name.toLowerCase().includes(pdfClientName) ||
                    pdfClientName.includes(c.name.toLowerCase())
                  );
                }
              }

              // Si no se encontró match, usar el primer cliente (para demo)
              if (!matchedClient && clients.length > 0) {
                matchedClient = clients[0];
              }

              if (!matchedClient) continue;

              // Actualizar relación factura-cliente
              await updateInvoiceClient(invoice.id, matchedClient.id);

              // Crear delivery
              const delivery = await createDelivery({
                invoiceId: invoice.id,
                clientId: matchedClient.id,
                phoneNumber: matchedClient.phone,
                status: 'pending',
              });

              // Obtener plantilla activa
              const activeTemplate = await getActiveMessageTemplate();
              
              // Preparar variables para la plantilla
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

              // Enviar por WhatsApp
              let sendResult;
              
              if (input.useSimulation) {
                sendResult = await simulateWhatsAppMessage(
                  matchedClient.phone,
                  message,
                  invoice.fileUrl
                );
              } else {
                if (!input.whatsappConfig?.apiUrl || !input.whatsappConfig?.accessToken || !input.whatsappConfig?.phoneNumberId) {
                  throw new Error('Configuración de WhatsApp incompleta');
                }

                sendResult = await sendWhatsAppMessage(
                  {
                    apiUrl: input.whatsappConfig.apiUrl,
                    accessToken: input.whatsappConfig.accessToken,
                    phoneNumberId: input.whatsappConfig.phoneNumberId,
                  },
                  matchedClient.phone,
                  message,
                  invoice.fileUrl,
                  invoice.fileName
                );
              }

        if (sendResult.success) {
          await updateDeliveryStatus(delivery.id, 'sent', sendResult.messageId);
          successCount++;
        } else {
          // Obtener configuración de reintentos
          const retryConfig = await getRetryConfig();
          
          if (retryConfig && retryConfig.enabled === 1) {
            // Programar reintento automático
            await scheduleRetry(delivery.id, retryConfig.retryIntervalMinutes, retryConfig.maxRetries);
            await updateDeliveryStatus(delivery.id, 'retrying', undefined, sendResult.error);
          } else {
            // Sin reintentos, marcar como fallido
            await updateDeliveryStatus(delivery.id, 'failed', undefined, sendResult.error);
          }
          failCount++;
        }

              // Pequeño delay entre mensajes
              await new Promise(resolve => setTimeout(resolve, 1000));

            } catch (error) {
              failCount++;
              await createActivityLog({
                action: 'Error en envío',
                details: `Factura ${invoice.invoiceNumber}: ${error instanceof Error ? error.message : 'Error desconocido'}`,
                status: 'error',
              });
            }
          }

          // Actualizar proceso batch
          await updateBatchProcess(batchProcess.id, {
            successfulDeliveries: successCount,
            failedDeliveries: failCount,
            status: 'completed',
            completedAt: new Date(),
          });

          await createActivityLog({
            action: 'Envío masivo completado',
            details: `${successCount} exitosos, ${failCount} fallidos`,
            status: 'success',
          });

          // Notificar al propietario
          await notifyOwner({
            title: 'Envío masivo de facturas completado',
            content: `Se procesaron ${invoices.length} facturas:\n- Exitosos: ${successCount}\n- Fallidos: ${failCount}`,
          });

          return {
            success: true,
            batchId: batchProcess.id,
            totalProcessed: invoices.length,
            successful: successCount,
            failed: failCount,
          };

        } catch (error) {
          if (error instanceof TRPCError) throw error;
          
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: error instanceof Error ? error.message : 'Error en el proceso de envío',
          });
        }
      }),

    /**
     * Obtiene el estado de todas las entregas
     */
    getDeliveryStatus: protectedProcedure
      .query(async () => {
        const deliveries = await getAllDeliveries();
        return deliveries;
      }),

    /**
     * Obtiene estadísticas de entregas
     */
    getStatistics: protectedProcedure
      .query(async () => {
        const allDeliveries = await getAllDeliveries();
        const pending = await getDeliveriesByStatus('pending');
        const sent = await getDeliveriesByStatus('sent');
        const failed = await getDeliveriesByStatus('failed');

        return {
          total: allDeliveries.length,
          pending: pending.length,
          sent: sent.length,
          failed: failed.length,
        };
      }),
  }),

  // ==================== MESSAGE TEMPLATES ====================

  templates: router({
    /**
     * Obtiene todas las plantillas de mensajes
     */
    getAll: protectedProcedure
      .query(async () => {
        return await getAllMessageTemplates();
      }),

    /**
     * Obtiene la plantilla activa
     */
    getActive: protectedProcedure
      .query(async () => {
        return await getActiveMessageTemplate();
      }),

    /**
     * Crea una nueva plantilla
     */
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(100),
        content: z.string().min(1).max(1000),
      }))
      .mutation(async ({ input }) => {
        // Validar plantilla
        const validation = validateTemplate(input.content);
        if (!validation.valid) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: `Errores en la plantilla: ${validation.errors.join(', ')}`,
          });
        }

        const template = await createMessageTemplate({
          name: input.name,
          content: input.content,
          isActive: 0,
          isDefault: 0,
        });

        await createActivityLog({
          action: 'Plantilla creada',
          details: `Plantilla "${input.name}" creada exitosamente`,
          status: 'success',
        });

        return template;
      }),

    /**
     * Actualiza una plantilla existente
     */
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().min(1).max(100).optional(),
        content: z.string().min(1).max(1000).optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, ...updates } = input;

        // Validar plantilla si se actualiza el contenido
        if (updates.content) {
          const validation = validateTemplate(updates.content);
          if (!validation.valid) {
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: `Errores en la plantilla: ${validation.errors.join(', ')}`,
            });
          }
        }

        await updateMessageTemplate(id, updates);

        await createActivityLog({
          action: 'Plantilla actualizada',
          details: `Plantilla ID ${id} actualizada`,
          status: 'success',
        });

        return { success: true };
      }),

    /**
     * Establece una plantilla como activa
     */
    setActive: protectedProcedure
      .input(z.object({
        id: z.number(),
      }))
      .mutation(async ({ input }) => {
        await setActiveTemplate(input.id);

        const template = await getMessageTemplateById(input.id);

        await createActivityLog({
          action: 'Plantilla activada',
          details: `Plantilla "${template?.name}" establecida como activa`,
          status: 'success',
        });

        return { success: true };
      }),

    /**
     * Elimina una plantilla
     */
    delete: protectedProcedure
      .input(z.object({
        id: z.number(),
      }))
      .mutation(async ({ input }) => {
        const template = await getMessageTemplateById(input.id);

        if (template?.isActive) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'No puedes eliminar la plantilla activa. Activa otra plantilla primero.',
          });
        }

        if (template?.isDefault) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'No puedes eliminar plantillas predefinidas del sistema.',
          });
        }

        await deleteMessageTemplate(input.id);

        await createActivityLog({
          action: 'Plantilla eliminada',
          details: `Plantilla "${template?.name}" eliminada`,
          status: 'info',
        });

        return { success: true };
      }),

    /**
     * Valida una plantilla
     */
    validate: protectedProcedure
      .input(z.object({
        content: z.string(),
      }))
      .mutation(async ({ input }) => {
        return validateTemplate(input.content);
      }),

    /**
     * Genera vista previa de una plantilla
     */
    preview: protectedProcedure
      .input(z.object({
        content: z.string(),
      }))
      .mutation(async ({ input }) => {
        return {
          preview: generatePreview(input.content),
        };
      }),

    /**
     * Obtiene las variables disponibles
     */
    getVariables: protectedProcedure
      .query(() => {
        return AVAILABLE_VARIABLES;
      }),

    /**
     * Inicializa plantillas por defecto
     */
    initializeDefaults: protectedProcedure
      .mutation(async () => {
        await initializeDefaultTemplates();
        return { success: true };
      }),
  }),

  // ==================== DATA QUERIES ====================

  data: router({
    /**
     * Obtiene todos los clientes
     */
    getClients: protectedProcedure
      .query(async () => {
        return await getAllClients();
      }),

    /**
     * Obtiene todas las facturas
     */
    getInvoices: protectedProcedure
      .query(async () => {
        return await getAllInvoices();
      }),

    /**
     * Obtiene el historial de actividad
     */
    getActivityLogs: protectedProcedure
      .input(z.object({
        limit: z.number().default(100),
      }))
      .query(async ({ input }) => {
        return await getAllActivityLogs(input.limit);
      }),

    /**
     * Obtiene todos los procesos batch
     */
    getBatchProcesses: protectedProcedure
      .query(async () => {
        return await getAllBatchProcesses();
      }),

    /**
     * Limpia todos los datos
     */
    clearAllData: protectedProcedure
      .mutation(async () => {
        await deleteAllDeliveries();
        await deleteAllInvoices();
        await deleteAllClients();
        await deleteAllActivityLogs();

        await createActivityLog({
          action: 'Limpieza de datos',
          details: 'Todos los datos fueron eliminados',
          status: 'info',
        });

        return { success: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;
