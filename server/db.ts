import { eq, and, lte, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser, users,
  clients, Client, InsertClient,
  invoices, Invoice, InsertInvoice,
  deliveries, Delivery, InsertDelivery,
  activityLogs, ActivityLog, InsertActivityLog,
  batchProcesses, BatchProcess, InsertBatchProcess,
  messageTemplates, MessageTemplate, InsertMessageTemplate,
  scheduledBatches, InsertScheduledBatch,
  retryConfig, RetryConfig, InsertRetryConfig,
  clientSegments, ClientSegment, InsertClientSegment
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ==================== USER OPERATIONS ====================

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ==================== CLIENT OPERATIONS ====================

export async function createClient(client: InsertClient): Promise<Client> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(clients).values(client);
  const insertedId = Number(result[0].insertId);
  
  const inserted = await db.select().from(clients).where(eq(clients.id, insertedId)).limit(1);
  if (!inserted[0]) throw new Error("Failed to retrieve inserted client");
  
  return inserted[0];
}

export async function bulkCreateClients(clientList: InsertClient[]): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  if (clientList.length === 0) return;
  await db.insert(clients).values(clientList);
}

export async function getAllClients(): Promise<Client[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(clients).orderBy(desc(clients.createdAt));
}

export async function getClientById(id: number): Promise<Client | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(clients).where(eq(clients.id, id)).limit(1);
  return result[0];
}

export async function deleteAllClients(): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(clients);
}

// ==================== INVOICE OPERATIONS ====================

export async function createInvoice(invoice: InsertInvoice): Promise<Invoice> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(invoices).values(invoice);
  const insertedId = Number(result[0].insertId);
  
  const inserted = await db.select().from(invoices).where(eq(invoices.id, insertedId)).limit(1);
  if (!inserted[0]) throw new Error("Failed to retrieve inserted invoice");
  
  return inserted[0];
}

export async function bulkCreateInvoices(invoiceList: InsertInvoice[]): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  if (invoiceList.length === 0) return;
  await db.insert(invoices).values(invoiceList);
}

export async function getAllInvoices(): Promise<Invoice[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(invoices).orderBy(desc(invoices.createdAt));
}

export async function getInvoiceByNumber(invoiceNumber: string): Promise<Invoice | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(invoices).where(eq(invoices.invoiceNumber, invoiceNumber)).limit(1);
  return result[0];
}

export async function updateInvoiceClient(invoiceId: number, clientId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(invoices).set({ clientId }).where(eq(invoices.id, invoiceId));
}

export async function deleteAllInvoices(): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(invoices);
}

// ==================== DELIVERY OPERATIONS ====================

export async function createDelivery(delivery: InsertDelivery): Promise<Delivery> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(deliveries).values(delivery);
  const insertedId = Number(result[0].insertId);
  
  const inserted = await db.select().from(deliveries).where(eq(deliveries.id, insertedId)).limit(1);
  if (!inserted[0]) throw new Error("Failed to retrieve inserted delivery");
  
  return inserted[0];
}

export async function updateDeliveryStatus(
  deliveryId: number, 
  status: "pending" | "sent" | "failed" | "retrying",
  whatsappMessageId?: string,
  errorMessage?: string
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const updateData: any = { status };
  if (status === "sent") {
    updateData.sentAt = new Date();
    if (whatsappMessageId) updateData.whatsappMessageId = whatsappMessageId;
  }
  if (status === "failed" && errorMessage) {
    updateData.errorMessage = errorMessage;
  }
  
  await db.update(deliveries).set(updateData).where(eq(deliveries.id, deliveryId));
}

export async function getAllDeliveries(): Promise<Delivery[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(deliveries).orderBy(desc(deliveries.createdAt));
}

export async function getDeliveriesByStatus(status: "pending" | "sent" | "failed"): Promise<Delivery[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(deliveries).where(eq(deliveries.status, status));
}

export async function deleteAllDeliveries(): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(deliveries);
}

// ==================== ACTIVITY LOG OPERATIONS ====================

export async function createActivityLog(log: InsertActivityLog): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(activityLogs).values(log);
}

export async function getAllActivityLogs(limit: number = 100): Promise<ActivityLog[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(activityLogs).orderBy(desc(activityLogs.timestamp)).limit(limit);
}

export async function deleteAllActivityLogs(): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(activityLogs);
}

// ==================== BATCH PROCESS OPERATIONS ====================

export async function createBatchProcess(batch: InsertBatchProcess): Promise<BatchProcess> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(batchProcesses).values(batch);
  const insertedId = Number(result[0].insertId);
  
  const inserted = await db.select().from(batchProcesses).where(eq(batchProcesses.id, insertedId)).limit(1);
  if (!inserted[0]) throw new Error("Failed to retrieve inserted batch process");
  
  return inserted[0];
}

export async function updateBatchProcess(
  batchId: number,
  updates: {
    successfulDeliveries?: number;
    failedDeliveries?: number;
    status?: "processing" | "completed" | "failed";
    completedAt?: Date;
  }
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(batchProcesses).set(updates).where(eq(batchProcesses.id, batchId));
}

export async function getLatestBatchProcess(): Promise<BatchProcess | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(batchProcesses).orderBy(desc(batchProcesses.startedAt)).limit(1);
  return result[0];
}

export async function getAllBatchProcesses(): Promise<BatchProcess[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(batchProcesses).orderBy(desc(batchProcesses.startedAt));
}

// ==================== MESSAGE TEMPLATE OPERATIONS ====================

export async function createMessageTemplate(template: InsertMessageTemplate): Promise<MessageTemplate> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(messageTemplates).values(template);
  const insertedId = Number(result[0].insertId);
  
  const inserted = await db.select().from(messageTemplates).where(eq(messageTemplates.id, insertedId)).limit(1);
  if (!inserted[0]) throw new Error("Failed to retrieve inserted template");
  
  return inserted[0];
}

export async function getAllMessageTemplates(): Promise<MessageTemplate[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(messageTemplates).orderBy(desc(messageTemplates.createdAt));
}

export async function getMessageTemplateById(id: number): Promise<MessageTemplate | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(messageTemplates).where(eq(messageTemplates.id, id)).limit(1);
  return result[0];
}

export async function getActiveMessageTemplate(): Promise<MessageTemplate | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(messageTemplates).where(eq(messageTemplates.isActive, 1)).limit(1);
  return result[0];
}

export async function updateMessageTemplate(
  id: number,
  updates: Partial<InsertMessageTemplate>
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(messageTemplates).set(updates).where(eq(messageTemplates.id, id));
}

export async function setActiveTemplate(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Desactivar todas las plantillas
  await db.update(messageTemplates).set({ isActive: 0 });
  
  // Activar la plantilla seleccionada
  await db.update(messageTemplates).set({ isActive: 1 }).where(eq(messageTemplates.id, id));
}

export async function deleteMessageTemplate(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.delete(messageTemplates).where(eq(messageTemplates.id, id));
}

export async function initializeDefaultTemplates(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  
  // Verificar si ya existen plantillas
  const existing = await getAllMessageTemplates();
  if (existing.length > 0) return;
  
  // Crear plantillas por defecto
  const defaultTemplates: InsertMessageTemplate[] = [
    {
      name: "Plantilla Formal",
      content: "Estimado/a {{nombre}}, adjunto encontrará su factura número {{numero_factura}}. Gracias por su preferencia.",
      isActive: 1,
      isDefault: 1,
    },
    {
      name: "Plantilla Casual",
      content: "Hola {{nombre}}, te enviamos tu factura {{numero_factura}}. ¡Gracias por tu compra!",
      isActive: 0,
      isDefault: 1,
    },
    {
      name: "Plantilla Detallada",
      content: "Hola {{nombre}}, adjunto encontrarás tu factura {{numero_factura}} por un monto de {{monto}}. Fecha de emisión: {{fecha}}. Cualquier duda, estamos a tu disposición.",
      isActive: 0,
      isDefault: 1,
    },
  ];
  
  for (const template of defaultTemplates) {
    await createMessageTemplate(template);
  }
}

// ==================== SCHEDULED BATCHES ====================

export async function createScheduledBatch(batch: InsertScheduledBatch) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  const result = await db.insert(scheduledBatches).values(batch);
  return result;
}

export async function getAllScheduledBatches() {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(scheduledBatches).orderBy(desc(scheduledBatches.scheduledDate));
}

export async function getScheduledBatchById(id: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(scheduledBatches).where(eq(scheduledBatches.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getPendingScheduledBatches() {
  const db = await getDb();
  if (!db) return [];

  const now = new Date();
  return await db
    .select()
    .from(scheduledBatches)
    .where(
      and(
        eq(scheduledBatches.status, 'pending'),
        lte(scheduledBatches.scheduledDate, now)
      )
    );
}

export async function updateScheduledBatchStatus(
  id: number,
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled',
  updates?: {
    executedAt?: Date;
    successCount?: number;
    failedCount?: number;
    errorMessage?: string;
  }
) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  const updateData: any = { status };
  if (updates) {
    if (updates.executedAt) updateData.executedAt = updates.executedAt;
    if (updates.successCount !== undefined) updateData.successCount = updates.successCount;
    if (updates.failedCount !== undefined) updateData.failedCount = updates.failedCount;
    if (updates.errorMessage) updateData.errorMessage = updates.errorMessage;
  }

  await db.update(scheduledBatches).set(updateData).where(eq(scheduledBatches.id, id));
}

export async function deleteScheduledBatch(id: number) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  await db.delete(scheduledBatches).where(eq(scheduledBatches.id, id));
}

// ==================== RETRY CONFIG ====================

export async function getRetryConfig(): Promise<RetryConfig | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(retryConfig).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function createOrUpdateRetryConfig(config: Partial<InsertRetryConfig>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  const existing = await getRetryConfig();

  if (existing) {
    await db.update(retryConfig).set(config).where(eq(retryConfig.id, existing.id));
  } else {
    await db.insert(retryConfig).values(config as InsertRetryConfig);
  }
}

export async function initializeRetryConfig(): Promise<void> {
  const existing = await getRetryConfig();
  if (!existing) {
    await createOrUpdateRetryConfig({
      maxRetries: 3,
      retryIntervalMinutes: 5,
      notifyOnFailure: 1,
      enabled: 1,
    });
  }
}

// ==================== RETRY DELIVERIES ====================

export async function getDeliveriesForRetry(): Promise<Delivery[]> {
  const db = await getDb();
  if (!db) return [];

  const now = new Date();
  return await db
    .select()
    .from(deliveries)
    .where(
      and(
        eq(deliveries.status, 'retrying'),
        lte(deliveries.nextRetryAt, now)
      )
    );
}

export async function scheduleRetry(
  deliveryId: number,
  intervalMinutes: number,
  maxRetries: number
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  const delivery = await db.select().from(deliveries).where(eq(deliveries.id, deliveryId)).limit(1);
  if (delivery.length === 0) return;

  const current = delivery[0];
  const newRetryCount = current.retryCount + 1;

  if (newRetryCount >= maxRetries) {
    // Agotar reintentos
    await db.update(deliveries).set({
      status: 'failed',
      retryCount: newRetryCount,
      lastRetryAt: new Date(),
    }).where(eq(deliveries.id, deliveryId));
  } else {
    // Programar siguiente reintento
    const nextRetry = new Date(Date.now() + intervalMinutes * 60 * 1000);
    await db.update(deliveries).set({
      status: 'retrying',
      retryCount: newRetryCount,
      nextRetryAt: nextRetry,
      lastRetryAt: new Date(),
      maxRetries: maxRetries,
    }).where(eq(deliveries.id, deliveryId));
  }
}

// ==================== ANALYTICS ====================

export async function getDeliveryStats(startDate?: Date, endDate?: Date) {
  const db = await getDb();
  if (!db) return null;

  let query = db.select().from(deliveries);

  // Filtrado por fechas se hace en memoria por simplicidad
  let allDeliveries = await query;
  
  if (startDate && endDate) {
    allDeliveries = allDeliveries.filter(d => 
      d.createdAt >= startDate && d.createdAt <= endDate
    );
  }



  const total = allDeliveries.length;
  const sent = allDeliveries.filter(d => d.status === 'sent').length;
  const failed = allDeliveries.filter(d => d.status === 'failed').length;
  const retrying = allDeliveries.filter(d => d.status === 'retrying').length;
  const pending = allDeliveries.filter(d => d.status === 'pending').length;

  const successRate = total > 0 ? (sent / total) * 100 : 0;
  const failureRate = total > 0 ? (failed / total) * 100 : 0;

  // Calcular reintentos
  const withRetries = allDeliveries.filter(d => d.retryCount > 0).length;
  const avgRetries = allDeliveries.reduce((sum, d) => sum + d.retryCount, 0) / (total || 1);

  return {
    total,
    sent,
    failed,
    retrying,
    pending,
    successRate: Math.round(successRate * 100) / 100,
    failureRate: Math.round(failureRate * 100) / 100,
    withRetries,
    avgRetries: Math.round(avgRetries * 100) / 100,
  };
}

export async function getDeliveryTrends(days: number = 7) {
  const db = await getDb();
  if (!db) return [];

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const allDeliveriesData = await db.select().from(deliveries);
  const deliveriesData = allDeliveriesData.filter(d => d.createdAt >= startDate);

  // Agrupar por día
  const grouped: Record<string, { date: string; sent: number; failed: number; total: number }> = {};

  deliveriesData.forEach(delivery => {
    const date = delivery.createdAt.toISOString().split('T')[0];
    if (!grouped[date]) {
      grouped[date] = { date, sent: 0, failed: 0, total: 0 };
    }
    grouped[date].total++;
    if (delivery.status === 'sent') grouped[date].sent++;
    if (delivery.status === 'failed') grouped[date].failed++;
  });

  return Object.values(grouped).sort((a, b) => a.date.localeCompare(b.date));
}

export async function getHourlyDistribution() {
  const db = await getDb();
  if (!db) return [];

  const allDeliveries = await db.select().from(deliveries);

  const hourly: Record<number, number> = {};
  for (let i = 0; i < 24; i++) hourly[i] = 0;

  allDeliveries.forEach(delivery => {
    const hour = delivery.createdAt.getHours();
    hourly[hour]++;
  });

  return Object.entries(hourly).map(([hour, count]) => ({
    hour: `${hour}:00`,
    count,
  }));
}

export async function getTopClients(limit: number = 10) {
  const db = await getDb();
  if (!db) return [];

  const allInvoices = await db.select().from(invoices);
  const allClients = await db.select().from(clients);

  const clientCounts: Record<number, number> = {};

  allInvoices.forEach(invoice => {
    if (invoice.clientId !== null) {
      clientCounts[invoice.clientId] = (clientCounts[invoice.clientId] || 0) + 1;
    }
  });

  const sorted = Object.entries(clientCounts)
    .map(([clientId, count]) => ({
      clientId: parseInt(clientId),
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);

  return sorted.map(item => {
    const client = allClients.find(c => c.id === item.clientId);
    return {
      clientName: client?.name || 'Desconocido',
      invoiceCount: item.count,
    };
  });
}

export async function getRetryPerformance() {
  const db = await getDb();
  if (!db) return null;

  const allDeliveries = await db.select().from(deliveries);

  const retriedDeliveries = allDeliveries.filter(d => d.retryCount > 0);
  const successAfterRetry = retriedDeliveries.filter(d => d.status === 'sent').length;
  const failedAfterRetry = retriedDeliveries.filter(d => d.status === 'failed').length;

  const retrySuccessRate = retriedDeliveries.length > 0
    ? (successAfterRetry / retriedDeliveries.length) * 100
    : 0;

  return {
    totalRetried: retriedDeliveries.length,
    successAfterRetry,
    failedAfterRetry,
    retrySuccessRate: Math.round(retrySuccessRate * 100) / 100,
  };
}

// ==================== CLIENT SEGMENTS ====================

export async function createClientSegment(segment: InsertClientSegment): Promise<ClientSegment> {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  const inserted = await db.insert(clientSegments).values(segment);
  const result = await db.select().from(clientSegments).where(eq(clientSegments.id, inserted[0].insertId));
  return result[0];
}

export async function getAllClientSegments(): Promise<ClientSegment[]> {
  const db = await getDb();
  if (!db) return [];

  return await db.select().from(clientSegments).orderBy(desc(clientSegments.createdAt));
}

export async function getClientSegmentById(id: number): Promise<ClientSegment | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(clientSegments).where(eq(clientSegments.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function updateClientSegment(id: number, segment: Partial<InsertClientSegment>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  await db.update(clientSegments).set(segment).where(eq(clientSegments.id, id));
}

export async function deleteClientSegment(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  await db.delete(clientSegments).where(eq(clientSegments.id, id));
}

export async function evaluateSegmentFilters(filters: any): Promise<Client[]> {
  const db = await getDb();
  if (!db) return [];

  const allClients = await db.select().from(clients);
  const allInvoices = await db.select().from(invoices);
  const allDeliveries = await db.select().from(deliveries);

  return allClients.filter(client => {
    // Filtro por nombre
    if (filters.nameContains) {
      if (!client.name?.toLowerCase().includes(filters.nameContains.toLowerCase())) {
        return false;
      }
    }

    // Filtro por email
    if (filters.emailContains) {
      if (!client.email?.toLowerCase().includes(filters.emailContains.toLowerCase())) {
        return false;
      }
    }

    // Filtro por dominio de email
    if (filters.emailDomain) {
      const domain = client.email?.split('@')[1];
      if (domain !== filters.emailDomain) {
        return false;
      }
    }

    // Filtro por número de facturas
    if (filters.minInvoices !== undefined || filters.maxInvoices !== undefined) {
      const clientInvoices = allInvoices.filter(inv => inv.clientId === client.id);
      const count = clientInvoices.length;

      if (filters.minInvoices !== undefined && count < filters.minInvoices) {
        return false;
      }
      if (filters.maxInvoices !== undefined && count > filters.maxInvoices) {
        return false;
      }
    }

    // Filtro por envíos exitosos
    if (filters.hasSuccessfulDeliveries !== undefined) {
      const clientDeliveries = allDeliveries.filter(d => d.clientId === client.id && d.status === 'sent');
      const hasSuccessful = clientDeliveries.length > 0;

      if (filters.hasSuccessfulDeliveries !== hasSuccessful) {
        return false;
      }
    }

    // Filtro por envíos fallidos
    if (filters.hasFailedDeliveries !== undefined) {
      const clientDeliveries = allDeliveries.filter(d => d.clientId === client.id && d.status === 'failed');
      const hasFailed = clientDeliveries.length > 0;

      if (filters.hasFailedDeliveries !== hasFailed) {
        return false;
      }
    }

    return true;
  });
}

export async function updateDeliveryAfterRetry(
  deliveryId: number,
  success: boolean,
  messageId?: string,
  errorMessage?: string
): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  if (success) {
    await db.update(deliveries).set({
      status: 'sent',
      whatsappMessageId: messageId,
      sentAt: new Date(),
    }).where(eq(deliveries.id, deliveryId));
  } else {
    await db.update(deliveries).set({
      errorMessage: errorMessage,
    }).where(eq(deliveries.id, deliveryId));
  }
}
