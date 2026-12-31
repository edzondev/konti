import { Hono, type Context, type MiddlewareHandler, type ValidationTargets } from "hono";
import { bodyLimit } from "hono/body-limit";
import { vValidator } from "@hono/valibot-validator";
import { and, desc, eq, sql } from "drizzle-orm";
import * as v from "valibot";
import { Email, fields, invalid, parseQr, type Field } from "@repo/receipt";
import { auth, connect, type Db, type Env } from "./db";
import { aiUsage, ANONYMOUS, documents as d, monthlySends, profile, user } from "./schema";
import { duplicate, read } from "./read";
import {
  Changes,
  columns,
  fromLegacy,
  isReady,
  receiptOf,
  view,
  withoutBadIgv,
  type Row,
} from "./receipt";
import { archive } from "./export";
type App = { Bindings: Env; Variables: { db: Db; uid: string } };
const app = new Hono<App>();
const owned = (uid: string, id: string) => and(eq(d.userId, uid), eq(d.id, id));
app.on(["GET", "POST"], "/api/auth/*", (c) => auth(c.env, connect(c.env)).handler(c.req.raw));
const requireSession: MiddlewareHandler<App> = async (c, next) => {
  const db = connect(c.env);
  const session = await auth(c.env, db).api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "Vuelve a ingresar" }, 401);
  c.set("db", db);
  c.set("uid", session.user.id);
  await next();
};
app.use("/documents", requireSession);
app.use("/documents/*", requireSession);
app.use("/exports", requireSession);
app.use("/sends", requireSession);
app.use("/me", requireSession);
/** Mes del comprobante: por emisión o, si falta la fecha, por captura. Lima está siempre en UTC-5. */
const monthOf = sql<string>`substr(coalesce(${d.issueDate}, date(${d.createdAt} / 1000, 'unixepoch', '-5 hours')), 1, 7)`;
async function monthRows(c: Context<App>, month: string) {
  return c.var.db
    .select()
    .from(d)
    .where(and(eq(d.userId, c.var.uid), eq(monthOf, month)))
    .orderBy(sql`${d.issueDate} desc nulls first`, desc(d.createdAt));
}
/** Valida la entrada con un esquema y responde el error con el formato de la API. */
const validate = <T extends v.GenericSchema, K extends keyof ValidationTargets>(
  target: K,
  schema: T,
  error: string,
) =>
  vValidator(target, schema, (result, c) => (result.success ? undefined : c.json({ error }, 400)));
const Month = v.object({ month: v.pipe(v.string(), v.regex(/^\d{4}-(0[1-9]|1[0-2])$/)) });
const validMonth = validate("query", Month, "Mes inválido");
app.get("/documents", validMonth, async (c) =>
  c.json((await monthRows(c, c.req.valid("query").month)).map(view)),
);
app.get("/exports", validMonth, async (c) => {
  const month = c.req.valid("query").month;
  const ready = (await monthRows(c, month)).filter(isReady);
  if (!ready.length) return c.json({ error: "No hay comprobantes listos" }, 409);
  return archive(c.env.FILES, ready, month);
});
/** Los meses con comprobantes, del más reciente al más antiguo, y cuántos están listos en cada uno. */
app.get("/documents/months", async (c) => {
  const rows = await c.var.db
    .select({ month: monthOf, row: d })
    .from(d)
    .where(eq(d.userId, c.var.uid))
    .orderBy(desc(monthOf));
  const months = new Map<string, number>();
  for (const { month, row } of rows)
    months.set(month, (months.get(month) ?? 0) + (isReady(row) ? 1 : 0));
  return c.json([...months].map(([month, ready]) => ({ month, ready })));
});
/** Todo lo que falta resolver, de cualquier mes: sin leer, incompleto o repetido. */
app.get("/documents/pending", async (c) => {
  // La regla de "listo" vive en packages/receipt, así que se filtra aquí y no en SQL.
  const rows = await c.var.db
    .select()
    .from(d)
    .where(eq(d.userId, c.var.uid))
    .orderBy(desc(d.createdAt));
  return c.json(rows.filter((row) => !isReady(row)).map(view));
});

/** Cada lectura puede costar una llamada a la IA. */
const limitReads: MiddlewareHandler<App> = async (c, next) => {
  const { success } = await c.env.UPLOADS.limit({ key: c.var.uid });
  if (!success) return c.json({ error: "Espera un minuto antes de guardar más" }, 429);
  await next();
};
/** Un QR de SUNAT que se puede interpretar. */
const Qr = v.pipe(
  v.string(),
  v.maxLength(500),
  v.check((value) => !!parseQr(value)),
);
const formats: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
app.post("/documents", limitReads, bodyLimit({ maxSize: 11 * 1024 * 1024 }), async (c) => {
  const { db, uid: userId } = c.var;
  const { file, qr } = await c.req.parseBody();
  if (
    !(file instanceof File) ||
    !Object.hasOwn(formats, file.type) ||
    !file.size ||
    file.size > 10 * 1024 * 1024
  )
    return c.json({ error: "Usa JPG, PNG, WebP o PDF de hasta 10 MB" }, 400);
  const bytes = await file.arrayBuffer();
  const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  const objectKey =
    "users/" + userId + "/documents/" + crypto.randomUUID() + "." + formats[file.type];
  const metadata: Record<string, string> = v.is(Qr, qr) ? { qr } : {};
  await c.env.FILES.put(objectKey, bytes, {
    httpMetadata: { contentType: file.type },
    customMetadata: metadata,
  });
  let row: Row | undefined;
  try {
    [row] = await db
      .insert(d)
      .values({
        userId,
        sha256,
        objectKey,
        mimeType: file.type,
        sizeBytes: file.size,
        status: "failed",
        source: "gallery",
      })
      .onConflictDoNothing()
      .returning();
  } finally {
    if (!row) await c.env.FILES.delete(objectKey);
  }
  if (!row) {
    const [existing] = await db
      .select()
      .from(d)
      .where(and(eq(d.userId, userId), eq(d.sha256, sha256)));
    return c.json({ error: "Ya lo tenías registrado", existing: existing && view(existing) }, 409);
  }
  const result = await read(db, c.env, row, bytes, metadata.qr);
  return c.json({ ...view(result.row), failure: result.failure }, 201);
});
app.use("/documents/:id/*", async (c, next) => {
  if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(c.req.param("id") ?? ""))
    return c.notFound();
  await next();
});
async function findOwned(c: Context<App>, id: string) {
  const [row] = await c.var.db.select().from(d).where(owned(c.var.uid, id));
  return row;
}
app.get("/documents/:id", async (c) => {
  const row = await findOwned(c, c.req.param("id"));
  return row ? c.json(view(row)) : c.notFound();
});
app.get("/documents/:id/image", async (c) => {
  const row = await findOwned(c, c.req.param("id"));
  const file = row && (await c.env.FILES.get(row.objectKey));
  if (!file) return c.notFound();
  return new Response(file.body, {
    headers: {
      "Content-Type": row.mimeType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
app.post("/documents/:id/retry", limitReads, async (c) => {
  const { db } = c.var;
  const row = await findOwned(c, c.req.param("id"));
  if (!row) return c.notFound();
  if (row.status === "ready") return c.json({ ...view(row), failure: null });
  const file = await c.env.FILES.get(row.objectKey);
  if (!file) return c.json({ error: "El archivo ya no está disponible" }, 410);
  // La app puede enviar el QR para completar un comprobante cuya foto no se pudo leer.
  const sent = v.safeParse(v.object({ qr: Qr }), await c.req.json().catch(() => null));
  const qr = sent.success ? sent.output.qr : file.customMetadata?.qr;
  const result = await read(db, c.env, row, await file.arrayBuffer(), qr);
  return c.json({ ...view(result.row), failure: result.failure });
});
app.patch(
  "/documents/:id",
  validate("json", v.record(v.string(), v.unknown()), "Datos inválidos"),
  async (c) => {
    const { db, uid } = c.var;
    const id = c.req.param("id");
    const row = await findOwned(c, id);
    if (!row) return c.notFound();
    const body = c.req.valid("json");
    const parsed = v.safeParse(Changes, fromLegacy(body, row));
    if (!parsed.success) return c.json({ error: "Datos inválidos" }, 400);
    const changes = parsed.output;
    const before = receiptOf(row);
    const data = withoutBadIgv({ ...before, ...changes });
    const changed = (k: Field) => k in changes && changes[k] !== before[k];
    // Solo se valida lo que cambia: se puede completar un dato ahora y otro después.
    const errors = invalid(data).filter(changed);
    if (errors.length) return c.json({ error: "Revisa los campos marcados", fields: errors }, 422);
    let { duplicateOfId } = row;
    if (body.allowDuplicate === true) duplicateOfId = null;
    else if (changed("issuerRuc") || changed("documentNumber"))
      duplicateOfId = await duplicate(db, row, data);
    // La app 2.0.0 confirma a mano y espera este aviso antes de guardar.
    if (body.confirmed === true && duplicateOfId)
      return c.json({ error: "Ya lo tenías registrado", duplicateOfId }, 409);
    const [saved] = await db
      .update(d)
      .set({
        ...columns(data),
        duplicateOfId,
        status: "ready",
        extractionSource: row.extractionSource ?? "manual",
        // Mide los errores de la IA, así que no cuenta lo leído por QR ni lo escrito a mano.
        wasUserCorrected:
          row.wasUserCorrected || (row.extractionSource === "ai" && fields.some(changed)),
        updatedAt: new Date(),
      })
      .where(owned(uid, id))
      .returning();
    return saved ? c.json(view(saved)) : c.notFound();
  },
);
app.delete("/documents/:id", async (c) => {
  const row = await findOwned(c, c.req.param("id"));
  if (!row) return c.notFound();
  await c.env.FILES.delete(row.objectKey);
  await c.var.db.delete(d).where(eq(d.id, row.id));
  return c.body(null, 204);
});
const Account = v.object({
  accountantEmail: v.nullable(Email),
});
async function account(c: Context<App>) {
  const [row] = await c.var.db.select().from(profile).where(eq(profile.userId, c.var.uid));
  return { accountantEmail: row?.accountantEmail ?? null, plan: row?.plan ?? "free" };
}
app.get("/me", async (c) => c.json(await account(c)));
app.patch("/me", validate("json", Account, "Revisa el correo"), async (c) => {
  const { accountantEmail } = c.req.valid("json");
  await c.var.db
    .insert(profile)
    .values({ userId: c.var.uid, accountantEmail })
    .onConflictDoUpdate({ target: profile.userId, set: { accountantEmail } });
  return c.json(await account(c));
});
/** Paquetes compartidos con el contador. No prueba que el correo haya salido. */
app.get("/sends", validMonth, async (c) =>
  c.json(
    await c.var.db
      .select({ sentAt: monthlySends.sentAt })
      .from(monthlySends)
      .where(
        and(eq(monthlySends.userId, c.var.uid), eq(monthlySends.month, c.req.valid("query").month)),
      )
      .orderBy(desc(monthlySends.sentAt)),
  ),
);
app.post("/sends", validate("json", Month, "Mes inválido"), async (c) => {
  const { month } = c.req.valid("json");
  const [sent] = await c.var.db
    .insert(monthlySends)
    .values({ userId: c.var.uid, month })
    .returning({ sentAt: monthlySends.sentAt });
  return c.json(sent, 201);
});
app.delete("/me", async (c) => {
  const { db, uid } = c.var;
  const rows = await db.select({ key: d.objectKey }).from(d).where(eq(d.userId, uid));
  for (let i = 0; i < rows.length; i += 1000)
    await c.env.FILES.delete(rows.slice(i, i + 1000).map((r) => r.key));
  // El consumo pasa a una fila sin dueño para que borrar cuentas no reinicie el tope global.
  await db.batch([
    db
      .insert(aiUsage)
      .select(
        db
          .select({
            userId: sql<string>`${ANONYMOUS}`.as("user_id"),
            month: aiUsage.month,
            reads: aiUsage.reads,
          })
          .from(aiUsage)
          .where(eq(aiUsage.userId, uid)),
      )
      .onConflictDoUpdate({
        target: [aiUsage.userId, aiUsage.month],
        set: { reads: sql`${aiUsage.reads} + excluded.reads` },
      }),
    db.delete(aiUsage).where(eq(aiUsage.userId, uid)),
    db.delete(user).where(eq(user.id, uid)),
  ]);
  return c.body(null, 204);
});
const SESSION_COOKIES = new Set(["better-auth.session_token", "better-auth-session_token"]);
function hasCredentials(headers: Headers) {
  if (headers.get("authorization")?.trim()) return true;
  const cookie = headers.get("cookie");
  if (!cookie) return false;
  for (const part of cookie.split(";")) {
    let name = part.trim();
    const cut = name.indexOf("=");
    if (cut !== -1) name = name.slice(0, cut);
    if (name.startsWith("__Secure-")) name = name.slice(9);
    else if (name.startsWith("__Host-")) name = name.slice(7);
    if (SESSION_COOKIES.has(name)) return true;
  }
  return false;
}
function routeKind(path: string) {
  if (path === "/") return "root";
  if (path.startsWith("/api/auth/")) return "auth";
  if (
    path === "/documents" ||
    path.startsWith("/documents/") ||
    path === "/exports" ||
    path === "/sends" ||
    path === "/me"
  )
    return "protected";
  return "unknown";
}
export default {
  fetch(request: Request, env: Env, ctx?: ExecutionContext) {
    const kind = routeKind(new URL(request.url).pathname);
    if (kind === "root" || kind === "unknown") return new Response(null, { status: 404 });
    if (kind === "protected" && !hasCredentials(request.headers))
      return Response.json({ error: "Vuelve a ingresar" }, { status: 401 });
    return app.fetch(request, env, ctx as ExecutionContext);
  },
};
