import { readFileSync } from "node:fs";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { expect, it } from "vitest";

const statements = (name: string) =>
  readFileSync("drizzle/" + name + ".sql", "utf8").split("--> statement-breakpoint");

it("convierte los comprobantes de la 2.0.0", async () => {
  const miniflare = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: "export default { fetch: () => new Response() }",
      d1Databases: ["DB"],
    }),
  );
  try {
    const db = await miniflare.getD1Database("DB");
    const apply = async (name: string) => {
      for (const statement of statements(name)) await db.prepare(statement).run();
    };
    await apply("0000_inicial");
    await db.exec("INSERT INTO user VALUES ('ana', 'Ana', 'ana@x.pe', 1, NULL, 0, 0)");
    await db.exec("INSERT INTO ocr_usage VALUES ('2026-12', 7)");
    const insert = db.prepare(
      "INSERT INTO documents (id, user_id, object_key, mime_type, size_bytes, sha256, source, created_at, updated_at, issuer_tax_id, client_tax_id, currency_code, document_type, total_amount, igv_amount, extraction_source, confirmed, duplicate_of_id) VALUES (?1, 'ana', ?1, 'image/jpeg', 1, ?1, 'camera', 0, 0, '20100070970', ?2, 'PEN', ?3, ?4, ?5, ?6, ?7, ?8)",
    );
    const old = [
      ["a", null, "boleta", "1234.50", "0.07", "ocr", 1, null],
      ["b", null, "boleta", "10.00", "18.00", "qr", 0, "a"],
      ["c", "10412345679", "factura", "10.00", "18.00", "manual", 1, "a"],
      ["d", null, "unknown", null, null, null, 0, null],
    ];
    await db.batch(old.map((values) => insert.bind(...values)));
    await apply("0001_etapa_1");
    const { results } = await db
      .prepare(
        "SELECT id, issuer_ruc ruc, buyer_doc buyer, currency, total_cents total, igv_cents igv, extraction_source source, duplicate_of_id dup FROM documents ORDER BY id",
      )
      .all();
    const same = { ruc: "20100070970", currency: "PEN" };
    expect(results).toEqual([
      { ...same, id: "a", buyer: null, total: 123450, igv: 7, source: "ai", dup: null },
      { ...same, id: "b", buyer: null, total: 1000, igv: null, source: "qr", dup: "a" },
      {
        ...same,
        id: "c",
        buyer: "10412345679",
        total: 1000,
        igv: 1800,
        source: "manual",
        dup: null,
      },
      { ...same, id: "d", buyer: null, total: null, igv: null, source: null, dup: null },
    ]);
    expect((await db.prepare("SELECT * FROM ai_usage").all()).results).toEqual([
      { user_id: "anonimo", month: "2026-12", reads: 7 },
    ]);
  } finally {
    await miniflare.dispose();
  }
});
