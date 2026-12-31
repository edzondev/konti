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
const bytes = new TextEncoder().encode("photo").buffer as ArrayBuffer;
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

it("saves the read even if it copies titles and thousands separators", async () => {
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
it("tells an unreadable photo from another kind of document", async () => {
  run.mockResolvedValueOnce(answer({ documentType: "", totalAmount: "" }));
  expect(await process()).toMatchObject({ failure: "unreadable", row: { status: "failed" } });
  run.mockResolvedValueOnce(answer({ documentType: "Otro", totalAmount: "12.00" }));
  expect(await process()).toMatchObject({ failure: "not_receipt", row: { status: "failed" } });
});
it("keeps the DNI it read and discards a misread one on a boleta", async () => {
  run.mockResolvedValueOnce(
    answer({ documentType: "boleta", totalAmount: "5", clientTaxId: "12345678" }),
  );
  expect((await process()).row).toMatchObject({ buyerDoc: "12345678" });
  run.mockResolvedValueOnce(answer({ documentType: "boleta", totalAmount: "5", clientTaxId: "-" }));
  expect((await process()).row).toMatchObject({ buyerDoc: null });
});
it("links the copy to the earlier receipt", async () => {
  const original = await addDocument({ documentNumber: "B003-00032" });
  run.mockResolvedValue(
    answer({ issuerTaxId: "20100070970", documentNumber: "B003-32", totalAmount: "42.00" }),
  );
  expect((await process()).row).toMatchObject({
    duplicateOfId: original.id,
    issuerName: "Comercio",
  });
});
it("leaves blank a total that is actually the subtotal", async () => {
  run.mockResolvedValueOnce(answer({ totalAmount: "93,98", igvAmount: "16,92" }));
  expect((await process()).row).toMatchObject({ totalCents: null, igvCents: 1692 });
  run.mockResolvedValueOnce(answer({ totalAmount: "110.90", igvAmount: "16.92" }));
  expect((await process()).row).toMatchObject({ totalCents: 11090 });
});
it("reads the text of PDFs", async () => {
  toMarkdown.mockResolvedValue({ format: "markdown", data: "BOLETA B001-7" });
  run.mockResolvedValue(answer({ documentNumber: "B001-7" }));
  expect((await process({ mimeType: "application/pdf" })).row).toMatchObject({
    documentNumber: "B001-7",
  });
  const [part] = run.mock.calls[0]![1].messages[0].content;
  expect(part).toEqual({ type: "text", text: "BOLETA B001-7" });
});
it("does not use up the limit on a service failure and allows a retry", async () => {
  run.mockResolvedValueOnce(new Response("Overloaded", { status: 503 }));
  expect(await process()).toMatchObject({ failure: "unavailable", row: { status: "failed" } });
  run.mockResolvedValueOnce(
    Response.json({ choices: [{ message: { content: '{"totalAmount": ' } }] }),
  );
  expect(await process()).toMatchObject({ failure: "unavailable" });
  toMarkdown.mockResolvedValue({ format: "error", error: "Invalid PDF" });
  expect(await process({ mimeType: "application/pdf" })).toMatchObject({ failure: "unavailable" });
  expect(console.error).toHaveBeenCalledWith(
    "AI read failed",
    expect.objectContaining({ error: "Error: AI 503: Overloaded" }),
  );
  expect(await usage()).toEqual([{ userId: "ana", month, reads: 0 }]);
});
it("respects each plan's limit even with several uploads at once", async () => {
  run.mockImplementation(async () => answer({ totalAmount: "5.00" }));
  const rows = await Promise.all([1, 2, 3, 4].map(() => process()));
  expect(rows.filter((r) => r.failure === "limit")).toHaveLength(2);
  expect(run).toHaveBeenCalledTimes(2);
  await db.insert(profile).values({ userId: "ana", plan: "paid" });
  expect((await process()).failure).toBeNull();
});
it("respects the global limit across all users", async () => {
  run.mockImplementation(async () => answer({ totalAmount: "5.00" }));
  await db.insert(aiUsage).values([
    { userId: "anonymous", month, reads: 4 },
    { userId: "anonymous", month: "2020-01", reads: 99 },
  ]);
  expect((await process()).failure).toBeNull();
  expect((await process({ userId: "beto" })).failure).toBe("limit");
});
it("does not overwrite a correction made before the read finished", async () => {
  run.mockImplementation(async () => {
    await db
      .update(documents)
      .set({ issuerName: "Corregido", status: "ready", updatedAt: new Date(Date.now() + 1000) })
      .where(eq(documents.userId, "ana"));
    return answer({ issuerName: "Leído", totalAmount: "5.00" });
  });
  expect((await process()).row).toMatchObject({ issuerName: "Corregido", totalCents: null });
});
