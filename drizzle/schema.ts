import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, bigint, tinyint } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Clientes importados desde archivo Excel
 */
export const clients = mysqlTable("clients", {
  id: int("id").autoincrement().primaryKey(),
  name: text("name").notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  email: varchar("email", { length: 320 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Client = typeof clients.$inferSelect;
export type InsertClient = typeof clients.$inferInsert;

/**
 * Facturas cargadas y almacenadas en S3
 */
export const invoices = mysqlTable("invoices", {
  id: int("id").autoincrement().primaryKey(),
  invoiceNumber: varchar("invoiceNumber", { length: 100 }).notNull().unique(),
  clientId: int("clientId").references(() => clients.id),
  fileName: text("fileName").notNull(),
  fileKey: text("fileKey").notNull(),
  fileUrl: text("fileUrl").notNull(),
  extractedData: text("extractedData"), // JSON con datos extraídos del PDF
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Invoice = typeof invoices.$inferSelect;
export type InsertInvoice = typeof invoices.$inferInsert;

/**
 * Envíos de facturas por WhatsApp
 */
export const deliveries = mysqlTable("deliveries", {
  id: int("id").autoincrement().primaryKey(),
  invoiceId: int("invoiceId").notNull().references(() => invoices.id),
  clientId: int("clientId").notNull().references(() => clients.id),
  status: mysqlEnum("status", ["pending", "sent", "failed", "retrying"]).default("pending").notNull(),
  phoneNumber: varchar("phoneNumber", { length: 20 }).notNull(),
  whatsappMessageId: text("whatsappMessageId"),
  errorMessage: text("errorMessage"),
  sentAt: timestamp("sentAt"),
  retryCount: int("retryCount").default(0).notNull(),
  maxRetries: int("maxRetries").default(3).notNull(),
  nextRetryAt: timestamp("nextRetryAt"),
  lastRetryAt: timestamp("lastRetryAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Delivery = typeof deliveries.$inferSelect;
export type InsertDelivery = typeof deliveries.$inferInsert;

/**
 * Logs de actividad del sistema para auditoría
 */
export const activityLogs = mysqlTable("activity_logs", {
  id: int("id").autoincrement().primaryKey(),
  action: varchar("action", { length: 100 }).notNull(),
  details: text("details"),
  status: mysqlEnum("status", ["success", "error", "info"]).notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export type ActivityLog = typeof activityLogs.$inferSelect;
export type InsertActivityLog = typeof activityLogs.$inferInsert;

/**
 * Procesos de envío masivo
 */
export const batchProcesses = mysqlTable("batch_processes", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  totalClients: int("totalClients").notNull(),
  totalInvoices: int("totalInvoices").notNull(),
  successfulDeliveries: int("successfulDeliveries").default(0).notNull(),
  failedDeliveries: int("failedDeliveries").default(0).notNull(),
  status: mysqlEnum("status", ["processing", "completed", "failed"]).default("processing").notNull(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
});

export type BatchProcess = typeof batchProcesses.$inferSelect;
export type InsertBatchProcess = typeof batchProcesses.$inferInsert;

/**
 * Plantillas de mensajes de WhatsApp personalizables
 */
export const messageTemplates = mysqlTable("message_templates", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  content: text("content").notNull(),
  isActive: tinyint("isActive").default(0).notNull(),
  isDefault: tinyint("isDefault").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type MessageTemplate = typeof messageTemplates.$inferSelect;
export type InsertMessageTemplate = typeof messageTemplates.$inferInsert;

/**
 * Tabla de lotes programados para envíos automáticos
 */
export const scheduledBatches = mysqlTable("scheduled_batches", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  scheduledDate: timestamp("scheduled_date").notNull(),
  status: mysqlEnum("status", ["pending", "processing", "completed", "failed", "cancelled"]).default("pending").notNull(),
  excelFileName: varchar("excel_file_name", { length: 255 }),
  pdfCount: int("pdf_count").default(0),
  useSimulation: tinyint("use_simulation").default(1).notNull(),
  whatsappConfig: text("whatsapp_config"), // JSON con configuración de WhatsApp
  executedAt: timestamp("executed_at"),
  successCount: int("success_count").default(0),
  failedCount: int("failed_count").default(0),
  errorMessage: text("error_message"),
  createdBy: int("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

export type ScheduledBatch = typeof scheduledBatches.$inferSelect;
export type InsertScheduledBatch = typeof scheduledBatches.$inferInsert;

/**
 * Tabla de configuración de reintentos
 */
export const retryConfig = mysqlTable("retry_config", {
  id: int("id").autoincrement().primaryKey(),
  maxRetries: int("maxRetries").default(3).notNull(),
  retryIntervalMinutes: int("retryIntervalMinutes").default(5).notNull(),
  notifyOnFailure: tinyint("notifyOnFailure").default(1).notNull(),
  enabled: tinyint("enabled").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type RetryConfig = typeof retryConfig.$inferSelect;
export type InsertRetryConfig = typeof retryConfig.$inferInsert;

/**
 * Tabla de segmentos de clientes
 */
export const clientSegments = mysqlTable("client_segments", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  filters: text("filters").notNull(), // JSON string con criterios de filtrado
  clientCount: int("clientCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ClientSegment = typeof clientSegments.$inferSelect;
export type InsertClientSegment = typeof clientSegments.$inferInsert;
