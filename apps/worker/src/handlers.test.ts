import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { strFromU8, unzipSync } from "fflate";
import worker from "./index";
import { aiUsage, documents, monthlySends, profile, user } from "./schema";
import { addDocument, db, env, files, limit, reset, run } from "./testing";

const { session } = vi.hoisted(() => ({ session: vi.fn() }));
vi.mock("./db", async () => {
  const testing = await import("./testing");
  return { connect: () => testing.db, auth: () => ({ api: { getSession: session } }) };
});
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000);
const as = (id: string) => session.mockResolvedValue({ user: { id } });
const cookie = { Cookie: "better-auth.session_token=test" };
const dispatch = (path: string, init?: RequestInit) =>
  worker.fetch(new Request("https://konti.test" + path, init), env);
const request = async (path: string, method = "GET", body?: BodyInit) =>
  dispatch(path, {
    method,
    body,
    headers: typeof body === "string" ? { ...cookie, "Content-Type": "application/json" } : cookie,
  });
const patch = (id: string, body: object) =>
  request("/documents/" + id, "PATCH", JSON.stringify(body));
const find = async (id: string) =>
  (await db.select().from(documents).where(eq(documents.id, id)))[0];
const QR = "20100070970|03|B003|32|0.00|42.00|2026-05-07|1|12345678";
function upload(content: string, type = "application/pdf", qr?: string) {
  const form = new FormData();
  if (qr) form.append("qr", qr);
  form.append("file", new File([content], "test", { type }));
  return request("/documents", "POST", form);
}
beforeEach(async () => {
  await reset();
  as("ana");
});

it("rechaza el acceso anónimo", async () => {
  expect((await dispatch("/documents?month=2026-01")).status).toBe(401);
  expect(session).not.toHaveBeenCalled();
  expect(await (await dispatch("/documents?month=2026-01")).json()).toEqual({
    error: "Vuelve a ingresar",
  });
});
it("rechaza una cookie de sesión inválida", async () => {
  session.mockResolvedValue(null);
  expect((await request("/documents?month=2026-01")).status).toBe(401);
  expect(session).toHaveBeenCalled();
});
it("acepta la cookie segura y Authorization como credenciales", async () => {
  expect(
    (
      await dispatch("/documents?month=2026-01", {
        headers: { Cookie: "__Secure-better-auth.session_token=test" },
      })
    ).status,
  ).toBe(200);
  expect(session).toHaveBeenCalled();
  session.mockClear();
  expect(
    (await dispatch("/documents?month=2026-01", { headers: { Authorization: "Bearer test" } }))
      .status,
  ).toBe(200);
  expect(session).toHaveBeenCalled();
});
it.each(["/", "/wp-login.php", "/favicon.ico", "/api/auth"])(
  "responde 404 a %s sin autenticar",
  async (path) => {
    const res = await dispatch(path);
    expect(res.status).toBe(404);
    expect(session).not.toHaveBeenCalled();
  },
);
it.each(["", "?month=2026-13", "?month=enero"])("rechaza el mes %s", async (query) => {
  expect((await request("/documents" + query)).status).toBe(400);
  expect((await request("/exports" + query)).status).toBe(400);
});
it("agrupa por emisión y, si falta la fecha, por el día de captura en Lima", async () => {
  const issued = await addDocument();
  const captured = await addDocument({
    issueDate: null,
    createdAt: new Date("2026-02-01T04:59:00Z"),
  });
  await addDocument({ issueDate: null, createdAt: new Date("2026-02-01T05:01:00Z") });
  await addDocument({ userId: "beto" });
  const res = await request("/documents?month=2026-01");
  const rows = (await res.json()) as { id: string }[];
  expect(rows.map((r) => r.id).sort()).toEqual([issued.id, captured.id].sort());
  expect(JSON.stringify(rows)).not.toContain(issued.objectKey);
});
it("muestra primero los que no tienen fecha y luego los más recientes", async () => {
  const at = { createdAt: new Date("2026-01-10T12:00:00Z") };
  const first = await addDocument({ ...at, issueDate: "2026-01-02" });
  const undated = await addDocument({ ...at, issueDate: null });
  const last = await addDocument({ ...at, issueDate: "2026-01-09" });
  const res = await request("/documents?month=2026-01");
  const rows = (await res.json()) as { id: string }[];
  expect(rows.map((r) => r.id)).toEqual([undated.id, last.id, first.id]);
});
it("lista solo los meses con comprobantes y cuenta los listos", async () => {
  await addDocument({ issueDate: "2025-01-15" });
  await addDocument({ issueDate: "2026-12-20" });
  await addDocument({ issueDate: "2026-12-21", totalCents: null });
  await addDocument({ issueDate: null, createdAt: new Date("2026-02-01T04:59:00Z") });
  await addDocument({ userId: "beto", issueDate: "2026-11-02" });
  expect(await (await request("/documents/months")).json()).toEqual([
    { month: "2026-12", ready: 1 },
    { month: "2026-01", ready: 0 },
    { month: "2025-01", ready: 1 },
  ]);
});
it("al borrar el original, la copia queda sin aviso de duplicado", async () => {
  const original = await addDocument();
  const copy = await addDocument({ duplicateOfId: original.id });
  expect((await request("/documents/" + original.id, "DELETE")).status).toBe(204);
  expect(await find(copy.id)).toMatchObject({ duplicateOfId: null });
});
it("oculta los comprobantes de otra persona", async () => {
  const { id } = await addDocument({ status: "failed" });
  as("beto");
  const statuses = await Promise.all([
    request("/documents/" + id),
    request(`/documents/${id}/image`),
    request(`/documents/${id}/retry`, "POST"),
    patch(id, { issuerName: "Robo" }),
    request("/documents/" + id, "DELETE"),
  ]);
  expect(statuses.map((r) => r.status)).toEqual([404, 404, 404, 404, 404]);
  expect(await find(id)).toMatchObject({ issuerName: "Comercio" });
});
it("responde 404 a un identificador mal formado", async () => {
  expect((await request("/documents/foo")).status).toBe(404);
  expect((await patch("foo", {})).status).toBe(404);
});

it("con QR devuelve el comprobante leído sin usar la IA", async () => {
  await addDocument({ userId: "beto", issuerName: "Ajeno" });
  const first = await upload("a", "image/jpeg", QR);
  expect(first.status).toBe(201);
  expect(await first.json()).toMatchObject({
    status: "ready",
    extractionSource: "qr",
    documentNumber: "B003-32",
    totalCents: 4200,
    buyerDoc: "12345678",
    issuerName: null,
    ready: true,
    failure: null,
  });
  await addDocument({ issuerName: "Bodega Lima" });
  const second = await upload("b", "image/jpeg", QR.replace("|32|", "|33|"));
  expect(await second.json()).toMatchObject({ issuerName: "Bodega Lima" });
  expect(run).not.toHaveBeenCalled();
});
it("al reintentar un comprobante con QR tampoco usa la IA", async () => {
  const { id } = await addDocument({ status: "failed", documentNumber: null, qr: QR });
  const res = await request(`/documents/${id}/retry`, "POST");
  expect(await res.json()).toMatchObject({ status: "ready", documentNumber: "B003-32" });
  expect(run).not.toHaveBeenCalled();
});
it("completa un comprobante sin leer con el QR que envía la app", async () => {
  const { id } = await addDocument({ status: "failed", documentNumber: null });
  const res = await request(`/documents/${id}/retry`, "POST", JSON.stringify({ qr: QR }));
  expect(await res.json()).toMatchObject({ status: "ready", documentNumber: "B003-32" });
  expect(run).not.toHaveBeenCalled();
});
it("descarta la copia si ya existe el mismo archivo", async () => {
  const { id } = (await (await upload("uno", "image/jpeg", QR)).json()) as { id: string };
  const res = await upload("uno", "image/jpeg", QR);
  expect(res.status).toBe(409);
  expect(await res.json()).toMatchObject({ existing: { id } });
  expect(files.size).toBe(1);
});
it("rechaza formatos no admitidos y subidas por encima del límite", async () => {
  expect((await upload("<html>", "text/html")).status).toBe(400);
  limit.mockResolvedValue({ success: false });
  expect((await upload("dos")).status).toBe(429);
  expect(files.size).toBe(0);
});
it("lista los pendientes de cualquier mes con lo que les falta", async () => {
  await addDocument();
  await addDocument({ userId: "beto", status: "failed" });
  const original = await addDocument();
  const at = (n: number) => ({ createdAt: minutesAgo(n) });
  const copy = await addDocument({ ...at(3), duplicateOfId: original.id });
  const failed = await addDocument({ ...at(2), status: "failed", issueDate: "2025-03-01" });
  const incomplete = await addDocument({ ...at(1), totalCents: null, issuerName: null });
  const rows = (await (await request("/documents/pending")).json()) as { id: string }[];
  expect(rows.map((r) => r.id)).toEqual([incomplete.id, failed.id, copy.id]);
  expect(rows[0]).toMatchObject({ missing: ["totalCents"], ready: false });
});
it("trata como fallido un comprobante que quedó en la cola anterior", async () => {
  const { id } = await addDocument({ status: "pending" });
  expect(await (await request("/documents/" + id)).json()).toMatchObject({ status: "failed" });
});

it("completa un dato ahora y otro después", async () => {
  const { id } = await addDocument({ issuerRuc: null, totalCents: null });
  const first = await patch(id, { totalCents: 1050 });
  expect(await first.json()).toMatchObject({
    totalCents: 1050,
    missing: ["issuerRuc"],
    ready: false,
  });
  const second = await patch(id, { issuerRuc: "20100070970" });
  expect(await second.json()).toMatchObject({ totalCents: 1050, missing: [], ready: true });
});
it("rechaza un cambio inválido sin tocar lo guardado", async () => {
  const { id } = await addDocument({ documentNumber: null });
  const res = await patch(id, { issuerRuc: "20100070971", totalCents: 100 });
  expect(res.status).toBe(422);
  expect(await res.json()).toMatchObject({ fields: ["issuerRuc"] });
  expect(await find(id)).toMatchObject({ issuerRuc: "20100070970", totalCents: 4500 });
  expect((await patch(id, { totalCents: null })).status).toBe(422);
  for (const body of [
    { totalCents: "10.00" },
    { totalCents: 1.5 },
    { issueDate: 5 },
    { currency: "EUR" },
  ])
    expect((await patch(id, body)).status).toBe(400);
});
it("al llenar a mano una lectura fallida queda listo", async () => {
  const { id } = await addDocument({
    status: "failed",
    extractionSource: null,
    documentType: "unknown",
    issuerRuc: null,
    documentNumber: null,
    issueDate: null,
    totalCents: null,
    igvCents: null,
  });
  const res = await patch(id, {
    documentType: "boleta",
    issuerRuc: "20100070970",
    documentNumber: "b001-9",
    issueDate: "2026-01-05",
    totalCents: 990,
    buyerDoc: "12345678",
  });
  expect(await res.json()).toMatchObject({
    ready: true,
    documentNumber: "B001-9",
    extractionSource: "manual",
  });
  expect(await find(id)).toMatchObject({ wasUserCorrected: false });
});
it("solo marca corregido lo que cambia respecto de la IA", async () => {
  const { id } = await addDocument({ extractionSource: "ai" });
  await patch(id, { totalCents: 4500 });
  expect(await find(id)).toMatchObject({ wasUserCorrected: false });
  await patch(id, { totalCents: 4600 });
  expect(await find(id)).toMatchObject({ wasUserCorrected: true });
  const qr = await addDocument({ extractionSource: "qr" });
  await patch(qr.id, { issuerName: "Otro" });
  expect(await find(qr.id)).toMatchObject({ wasUserCorrected: false });
});
it("vacía el IGV que supera el total en la boleta y lo pide en la factura", async () => {
  const boleta = await addDocument({ igvCents: 700 });
  expect(await (await patch(boleta.id, { totalCents: 600 })).json()).toMatchObject({
    igvCents: null,
    ready: true,
  });
  const factura = await addDocument({
    documentType: "factura",
    buyerDoc: "10412345679",
    igvCents: 700,
  });
  expect(await (await patch(factura.id, { totalCents: 600 })).json()).toMatchObject({
    igvCents: 700,
    missing: ["igvCents"],
  });
});
it("busca duplicados al llenar o cambiar el RUC o el número, y no al corregir otro dato", async () => {
  const original = await addDocument({ documentNumber: "B001-0900" });
  const other = await addDocument({ documentNumber: null });
  const res = await patch(other.id, { documentNumber: "b001-900" });
  expect(await res.json()).toMatchObject({ duplicateOfId: original.id, ready: false });
  const accepted = await patch(other.id, { allowDuplicate: true });
  expect(await accepted.json()).toMatchObject({ duplicateOfId: null, ready: true });
  expect(await (await patch(other.id, { totalCents: 100 })).json()).toMatchObject({ ready: true });
});
it("no marca al original como copia de su copia", async () => {
  const original = await addDocument({ documentNumber: "B001-8" });
  await addDocument({ documentNumber: "B001-8", duplicateOfId: original.id });
  const res = await patch(original.id, { documentNumber: "B001-08" });
  expect(await res.json()).toMatchObject({ duplicateOfId: null, ready: true });
});

describe("app 2.0.0", () => {
  /** Como su pantalla de revisión: devuelve el comprobante completo con lo que cambió. */
  async function save(id: string, change: object) {
    const row = (await (await request("/documents/" + id)).json()) as Record<string, unknown>;
    // La 2.0.0 no conoce los campos nuevos, pero los reenvía tal como llegaron.
    return patch(id, { ...row, confirmed: true, allowDuplicate: false, ...change });
  }
  it("recibe montos como texto y confirmed calculado", async () => {
    const { id } = await addDocument({ buyerDoc: "12345678", totalCents: 123407 });
    expect(await (await request("/documents/" + id)).json()).toMatchObject({
      status: "ready",
      confirmed: true,
      issuerTaxId: "20100070970",
      clientTaxId: null,
      currencyCode: "PEN",
      totalAmount: "1234.07",
      igvAmount: "0.00",
    });
  });
  it("guarda su corrección sin borrar el DNI que no conoce", async () => {
    const { id } = await addDocument({ buyerDoc: "12345678", currency: "USD" });
    expect((await save(id, { totalAmount: "10.5", clientTaxId: null })).status).toBe(200);
    expect(await find(id)).toMatchObject({
      totalCents: 1050,
      totalAmount: "10.50",
      buyerDoc: "12345678",
      currency: "USD",
    });
  });
  it("avisa del duplicado antes de guardar y lo acepta", async () => {
    await addDocument({ documentNumber: "B001-900" });
    const { id } = await addDocument({ documentNumber: "B001-1" });
    expect((await save(id, { documentNumber: "B001-900" })).status).toBe(409);
    expect(await find(id)).toMatchObject({ documentNumber: "B001-1" });
    const res = await save(id, { documentNumber: "B001-900", allowDuplicate: true });
    expect(await res.json()).toMatchObject({ confirmed: true });
  });
});

it("evita generar un paquete vacío", async () => {
  await addDocument({ status: "failed" });
  expect((await request("/exports?month=2026-01")).status).toBe(409);
});
it("entrega un ZIP con el Excel y los originales listos", async () => {
  const row = await addDocument({ issuerName: null });
  await addDocument({ issuerName: "Ignorar", totalCents: null });
  const res = await request("/exports?month=2026-01");
  const zip = unzipSync(new Uint8Array(await res.arrayBuffer()));
  expect(Object.keys(zip)).toHaveLength(2);
  const sheet = strFromU8(unzipSync(zip["2026-01.xlsx"]!)["xl/sharedStrings.xml"]!);
  expect(sheet).toContain(row.documentNumber);
  expect(sheet).not.toContain("Ignorar");
  const name = `2026-01-01_20100070970_${row.documentNumber}_${row.id}.jpg`;
  expect(strFromU8(zip[name]!)).toBe(row.objectKey);
});
it("si falta un original, el ZIP sigue siendo legible y lo indica", async () => {
  const lost = await addDocument();
  await addDocument();
  files.delete(lost.objectKey);
  const res = await request("/exports?month=2026-01");
  const zip = unzipSync(new Uint8Array(await res.arrayBuffer()));
  expect(Object.keys(zip)).toHaveLength(3);
  expect(strFromU8(zip["ORIGINALES-AUSENTES.txt"]!)).toContain(lost.id);
});
it("guarda el correo del contador por usuario", async () => {
  expect(await (await request("/me")).json()).toEqual({ accountantEmail: null, plan: "free" });
  const save = (accountantEmail: unknown) =>
    request("/me", "PATCH", JSON.stringify({ accountantEmail }));
  expect((await save("no es correo")).status).toBe(400);
  expect(await (await save(" conta@x.pe ")).json()).toEqual({
    accountantEmail: "conta@x.pe",
    plan: "free",
  });
  expect(await (await save(null)).json()).toMatchObject({ accountantEmail: null });
  as("beto");
  expect(await (await request("/me")).json()).toMatchObject({ accountantEmail: null });
});
it("registra cada envío del mes", async () => {
  const send = (month: string) => request("/sends", "POST", JSON.stringify({ month }));
  expect((await send("2026-13")).status).toBe(400);
  expect((await send("2026-01")).status).toBe(201);
  expect((await send("2026-01")).status).toBe(201);
  expect(await (await request("/sends?month=2026-01")).json()).toHaveLength(2);
  as("beto");
  expect(await (await request("/sends?month=2026-01")).json()).toEqual([]);
});
it("elimina la cuenta con sus archivos sin tocar los de otros", async () => {
  await addDocument();
  const other = await addDocument({ userId: "beto" });
  await db.insert(profile).values({ userId: "ana", accountantEmail: "conta@x.pe" });
  await db.insert(monthlySends).values({ userId: "ana", month: "2026-01" });
  await db.insert(aiUsage).values([
    { userId: "anonimo", month: "2026-01", reads: 3 },
    { userId: "ana", month: "2026-01", reads: 2 },
    { userId: "ana", month: "2026-02", reads: 1 },
    { userId: "beto", month: "2026-01", reads: 7 },
  ]);
  expect((await request("/me", "DELETE")).status).toBe(204);
  expect([...files.keys()]).toEqual([other.objectKey]);
  expect((await db.select().from(user)).map((u) => u.id)).toEqual(["beto"]);
  expect(await db.select().from(documents)).toHaveLength(1);
  expect(await db.select().from(profile)).toEqual([]);
  expect(await db.select().from(monthlySends)).toEqual([]);
  // Su consumo sigue contando para el tope global, sin su identificador.
  expect(await db.select().from(aiUsage).orderBy(aiUsage.userId, aiUsage.month)).toEqual([
    { userId: "anonimo", month: "2026-01", reads: 5 },
    { userId: "anonimo", month: "2026-02", reads: 1 },
    { userId: "beto", month: "2026-01", reads: 7 },
  ]);
});
