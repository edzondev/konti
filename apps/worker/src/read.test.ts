import { beforeEach, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { monthInLima } from "@repo/receipt";
import { read } from "./read";
import { aiUsage, documents, profile } from "./schema";
import { addDocument, db, env, reset, run, toMarkdown } from "./testing";

const unread = {
  status: "failed",
  issuerName: null,
  issuerRuc: null,
  documentNumber: null,
  documentType: "unknown",
  issueDate: null,
  totalCents: null,
  igvCents: null,
} as const;
const answer = (data: object) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(data) } }] });
const bytes = new TextEncoder().encode("foto").buffer as ArrayBuffer;
async function process(values: Parameters<typeof addDocument>[0] = {}) {
  return read(db, env, await addDocument({ ...unread, ...values }), bytes);
}
const usage = () => db.select().from(aiUsage);
const month = monthInLima();

beforeEach(async () => {
  await reset();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

it("guarda la lectura aunque copie títulos y separadores de miles", async () => {
  run.mockResolvedValue(
    answer({
      issuerName: "Café",
      documentType: "FACTURA ELECTRÓNICA",
      currencyCode: "US$",
      totalAmount: "1,234.50",
    }),
  );
  expect(await process()).toMatchObject({
    failure: null,
    row: {
      status: "ready",
      extractionSource: "ai",
      issuerName: "Café",
      documentType: "factura",
      currency: "USD",
      totalCents: 123450,
      totalAmount: "1234.50",
    },
  });
  expect(await usage()).toEqual([{ userId: "ana", month, reads: 1 }]);
});
it("distingue una foto ilegible de otro tipo de documento", async () => {
  run.mockResolvedValueOnce(answer({ documentType: "", totalAmount: "" }));
  expect(await process()).toMatchObject({ failure: "unreadable", row: { status: "failed" } });
  run.mockResolvedValueOnce(answer({ documentType: "Otro", totalAmount: "12.00" }));
  expect(await process()).toMatchObject({ failure: "not_receipt", row: { status: "failed" } });
});
it("conserva el DNI leído y descarta uno mal leído en la boleta", async () => {
  run.mockResolvedValueOnce(
    answer({ documentType: "boleta", totalAmount: "5", clientTaxId: "12345678" }),
  );
  expect((await process()).row).toMatchObject({ buyerDoc: "12345678" });
  run.mockResolvedValueOnce(answer({ documentType: "boleta", totalAmount: "5", clientTaxId: "-" }));
  expect((await process()).row).toMatchObject({ buyerDoc: null });
});
it("enlaza la copia con el comprobante anterior", async () => {
  const original = await addDocument({ documentNumber: "B003-00032" });
  run.mockResolvedValue(
    answer({ issuerTaxId: "20100070970", documentNumber: "B003-32", totalAmount: "42.00" }),
  );
  expect((await process()).row).toMatchObject({
    duplicateOfId: original.id,
    issuerName: "Comercio",
  });
});
it("deja en blanco un total que en realidad es el subtotal", async () => {
  run.mockResolvedValueOnce(answer({ totalAmount: "93,98", igvAmount: "16,92" }));
  expect((await process()).row).toMatchObject({ totalCents: null, igvCents: 1692 });
  run.mockResolvedValueOnce(answer({ totalAmount: "110.90", igvAmount: "16.92" }));
  expect((await process()).row).toMatchObject({ totalCents: 11090 });
});
it("lee el texto de los PDF", async () => {
  toMarkdown.mockResolvedValue({ format: "markdown", data: "BOLETA B001-7" });
  run.mockResolvedValue(answer({ documentNumber: "B001-7" }));
  expect((await process({ mimeType: "application/pdf" })).row).toMatchObject({
    documentNumber: "B001-7",
  });
  const [part] = run.mock.calls[0]![1].messages[0].content;
  expect(part).toEqual({ type: "text", text: "BOLETA B001-7" });
});
it("una falla del servicio no gasta el tope y deja reintentar", async () => {
  run.mockResolvedValueOnce(new Response("Sobrecargado", { status: 503 }));
  expect(await process()).toMatchObject({ failure: "unavailable", row: { status: "failed" } });
  run.mockResolvedValueOnce(
    Response.json({ choices: [{ message: { content: '{"totalAmount": ' } }] }),
  );
  expect(await process()).toMatchObject({ failure: "unavailable" });
  toMarkdown.mockResolvedValue({ format: "error", error: "Invalid PDF" });
  expect(await process({ mimeType: "application/pdf" })).toMatchObject({ failure: "unavailable" });
  expect(console.error).toHaveBeenCalledWith(
    "Lectura fallida",
    expect.objectContaining({ error: "Error: IA 503: Sobrecargado" }),
  );
  expect(await usage()).toEqual([{ userId: "ana", month, reads: 0 }]);
});
it("respeta el tope de cada plan aunque lleguen varias subidas a la vez", async () => {
  run.mockImplementation(async () => answer({ totalAmount: "5.00" }));
  const rows = await Promise.all([1, 2, 3, 4].map(() => process()));
  expect(rows.filter((r) => r.failure === "limit")).toHaveLength(2);
  expect(run).toHaveBeenCalledTimes(2);
  await db.insert(profile).values({ userId: "ana", plan: "paid" });
  expect((await process()).failure).toBeNull();
});
it("respeta el tope global entre todos los usuarios", async () => {
  run.mockImplementation(async () => answer({ totalAmount: "5.00" }));
  await db.insert(aiUsage).values([
    { userId: "anonimo", month, reads: 4 },
    { userId: "anonimo", month: "2020-01", reads: 99 },
  ]);
  expect((await process()).failure).toBeNull();
  expect((await process({ userId: "beto" })).failure).toBe("limit");
});
it("no pisa una corrección hecha antes de terminar la lectura", async () => {
  run.mockImplementation(async () => {
    await db
      .update(documents)
      .set({ issuerName: "Corregido", status: "ready", updatedAt: new Date(Date.now() + 1000) })
      .where(eq(documents.userId, "ana"));
    return answer({ issuerName: "Leído", totalAmount: "5.00" });
  });
  expect((await process()).row).toMatchObject({ issuerName: "Corregido", totalCents: null });
});
