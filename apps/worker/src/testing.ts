import { drizzle } from "drizzle-orm/d1";
import { migrate } from "drizzle-orm/d1/migrator";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { afterAll, vi } from "vitest";
import type { Env } from "./db";
import { aiUsage, documents, user } from "./schema";

/** D1 local con las migraciones reales, para probar las consultas tal como se ejecutan. */
const miniflare = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    script: "export default { fetch: () => new Response() }",
    d1Databases: ["DB"],
  }),
);
afterAll(() => miniflare.dispose());
export const d1 = await miniflare.getD1Database("DB");
export const db = drizzle(d1);
await migrate(db, { migrationsFolder: "drizzle" });

const files = new Map<string, { bytes: ArrayBuffer; qr?: string }>();
export const limit = vi.fn();
export const run = vi.fn();
export const toMarkdown = vi.fn();
export const env = {
  AI_READS_FREE: "2",
  AI_READS_PAID: "4",
  AI_READS_GLOBAL: "5",
  AI: { run, toMarkdown },
  UPLOADS: { limit },
  FILES: {
    async put(key: string, bytes: ArrayBuffer, options?: R2PutOptions) {
      files.set(key, { bytes, qr: options?.customMetadata?.qr });
    },
    async get(key: string) {
      const file = files.get(key);
      if (!file) return null;
      return Object.assign(new Response(file.bytes), { customMetadata: { qr: file.qr } });
    },
    async delete(keys: string | string[]) {
      for (const key of [keys].flat()) files.delete(key);
    },
  },
} as unknown as Env;
export { files };

export async function reset() {
  vi.resetAllMocks();
  limit.mockResolvedValue({ success: true });
  files.clear();
  await db.delete(user);
  await db.delete(aiUsage);
  await db
    .insert(user)
    .values(["ana", "beto"].map((id) => ({ id, name: id, email: id + "@x.pe" })));
}

type NewDocument = Partial<typeof documents.$inferInsert> & { qr?: string };
let counter = 0;
/** Boleta completa y leída, con su archivo guardado. */
export async function addDocument({ qr, ...values }: NewDocument = {}) {
  const key = `file-${++counter}.jpg`;
  await env.FILES.put(key, new TextEncoder().encode(key).buffer as ArrayBuffer, {
    customMetadata: qr ? { qr } : {},
  });
  const [row] = await db
    .insert(documents)
    .values({
      userId: "ana",
      status: "ready",
      objectKey: key,
      mimeType: "image/jpeg",
      sizeBytes: 10,
      sha256: key,
      source: "camera",
      documentType: "boleta",
      issuerName: "Comercio",
      issuerRuc: "20100070970",
      documentNumber: "B001-" + counter,
      issueDate: "2026-01-01",
      currency: "PEN",
      totalCents: 4500,
      igvCents: 0,
      ...values,
    })
    .returning();
  return row!;
}
