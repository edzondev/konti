import {
  type AnySQLiteColumn,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { user } from "./auth.schema.js";
import { instant, now } from "./columns.js";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const owner = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

/** Lo que el usuario decide sobre su cuenta. Sin fila valen los valores por defecto. */
export const profile = sqliteTable("profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  accountantEmail: text("accountant_email"),
  plan: text("plan").$type<"free" | "paid">().default("free").notNull(),
});

/** Un comprobante capturado por el usuario. El original vive en R2. Lo calculable no se guarda. */
export const documents = sqliteTable(
  "documents",
  {
    id: id(),
    userId: owner(),
    // Se crea en "failed" y pasa a "ready" cuando termina la lectura. "pending" es de la versión
    // anterior y se lee como "failed"; cambiar aquí su valor por defecto recrearía la tabla.
    status: text("status").$type<"pending" | "ready" | "failed">().default("pending").notNull(),

    // Archivo en R2
    objectKey: text("object_key").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256").notNull(),

    // Datos leídos o corregidos por el usuario
    documentType: text("document_type")
      .$type<"boleta" | "factura" | "unknown">()
      .default("unknown")
      .notNull(),
    documentNumber: text("document_number"),
    issuerName: text("issuer_name"),
    issuerRuc: text("issuer_ruc"),
    buyerDoc: text("buyer_doc"), // DNI o RUC del cliente
    issueDate: text("issue_date"), // AAAA-MM-DD
    currency: text("currency").$type<"PEN" | "USD">(),
    totalCents: integer("total_cents"),
    igvCents: integer("igv_cents"),

    extractionSource: text("extraction_source").$type<"qr" | "ai" | "manual">(),
    wasUserCorrected: integer("was_user_corrected", { mode: "boolean" }).default(false).notNull(),
    duplicateOfId: text("duplicate_of_id").references((): AnySQLiteColumn => documents.id, {
      onDelete: "set null",
    }),

    createdAt: instant("created_at").$defaultFn(now).notNull(),
    updatedAt: instant("updated_at").$defaultFn(now).notNull(),

    // Columnas de la versión anterior. Se siguen escribiendo para poder volver a ella y se borran
    // en la siguiente publicación (ADR 0007).
    source: text("source").notNull(),
    issuerTaxId: text("issuer_tax_id"),
    clientTaxId: text("client_tax_id"),
    currencyCode: text("currency_code"),
    totalAmount: text("total_amount"),
    igvAmount: text("igv_amount"),
    confirmed: integer("confirmed", { mode: "boolean" }).default(false).notNull(),
  },
  (table) => [
    index("documents_user_date_idx").on(table.userId, table.issueDate),
    uniqueIndex("documents_user_sha256_uidx").on(table.userId, table.sha256),
    index("documents_user_number_idx").on(table.userId, table.issuerRuc, table.documentNumber),
    // Evita recorrer la tabla entera al borrar un comprobante que tiene copias.
    index("documents_duplicate_of_idx").on(table.duplicateOfId),
  ],
);

/** Consumo de cuentas borradas: cuenta para el tope global, sin identificar a nadie. */
export const ANONYMOUS = "anonimo";
/** Lecturas con IA por usuario y mes (America/Lima). Sin clave foránea por ANONYMOUS. */
export const aiUsage = sqliteTable(
  "ai_usage",
  {
    userId: text("user_id").notNull(),
    month: text("month").notNull(),
    reads: integer("reads").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.month] })],
);

/** Una fila por cada paquete compartido con el contador. */
export const monthlySends = sqliteTable("monthly_sends", {
  id: id(),
  userId: owner(),
  month: text("month").notNull(),
  sentAt: instant("sent_at").$defaultFn(now).notNull(),
});

/** Contador anterior. Su consumo pasó a ai_usage y se borra en la siguiente publicación. */
export const ocrUsage = sqliteTable("ocr_usage", {
  month: text("month").primaryKey(),
  pages: integer("pages").notNull(),
});
