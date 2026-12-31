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

/** What the user decides about their account. Without a row, the defaults apply. */
export const profile = sqliteTable("profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  accountantEmail: text("accountant_email"),
  plan: text("plan").$type<"free" | "paid">().default("free").notNull(),
});

/** A receipt captured by the user. The original lives in R2. Nothing computable is stored. */
export const documents = sqliteTable(
  "documents",
  {
    id: id(),
    userId: owner(),
    // Created as "failed" and moved to "ready" once read. "pending" comes from the previous version
    // and is treated as "failed"; changing the default here would recreate the table.
    status: text("status").$type<"pending" | "ready" | "failed">().default("pending").notNull(),

    // File in R2
    objectKey: text("object_key").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256").notNull(),

    // Data that was read or corrected by the user
    documentType: text("document_type")
      .$type<"boleta" | "factura" | "unknown">()
      .default("unknown")
      .notNull(),
    documentNumber: text("document_number"),
    issuerName: text("issuer_name"),
    issuerRuc: text("issuer_ruc"),
    buyerDoc: text("buyer_doc"), // The buyer's DNI or RUC
    issueDate: text("issue_date"), // YYYY-MM-DD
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

    // Columns of the previous version. Still written so that we can roll back, and dropped
    // in the next release (ADR 0007).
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
    // Avoids a full table scan when deleting a receipt that has copies.
    index("documents_duplicate_of_idx").on(table.duplicateOfId),
  ],
);

/** Usage of deleted accounts: it counts toward the global limit without identifying anyone. */
export const ANONYMOUS = "anonymous";
/** AI reads per user and month (America/Lima). No foreign key because of ANONYMOUS. */
export const aiUsage = sqliteTable(
  "ai_usage",
  {
    userId: text("user_id").notNull(),
    month: text("month").notNull(),
    reads: integer("reads").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.month] })],
);

/** One row for every package shared with the accountant. */
export const monthlySends = sqliteTable("monthly_sends", {
  id: id(),
  userId: owner(),
  month: text("month").notNull(),
  sentAt: instant("sent_at").$defaultFn(now).notNull(),
});

/** Previous counter. Its usage moved to ai_usage and it is dropped in the next release. */
export const ocrUsage = sqliteTable("ocr_usage", {
  month: text("month").primaryKey(),
  pages: integer("pages").notNull(),
});
