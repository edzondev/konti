import { Hono, type Context, type MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { and, desc, eq, sql } from "drizzle-orm";
import { fields, invalid, parseQr, type Field, type Receipt } from "@repo/receipt";
import { auth, connect, type Db, type Env } from "./db";
import { aiUsage, ANONYMOUS, documents as d, monthlySends, profile, user } from "./schema";
import { duplicate, read } from "./read";
import { columns, fromLegacy, isReady, receiptOf, view, withoutBadIgv, type Row } from "./receipt";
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
/** Comprobantes del mes: por emisión o, si falta la fecha, por captura en Lima. */
async function monthRows(c: Context<App>, month: string) {
  return c.var.db
    .select()
    .from(d)
    .where(
      and(
        eq(d.userId, c.var.uid),
        // Lima está siempre en UTC-5.
        sql`substr(coalesce(${d.issueDate}, date(${d.createdAt} / 1000, 'unixepoch', '-5 hours')), 1, 7) = ${month}`,
      ),
    )
    .orderBy(sql`${d.issueDate} desc nulls first`, desc(d.createdAt));
}
const isMonth = (value: unknown) =>
  typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
const validMonth: MiddlewareHandler<App> = async (c, next) => {
  if (!isMonth(c.req.query("month"))) return c.json({ error: "Mes inválido" }, 400);
  await next();
};
async function jsonBody(c: Context<App>) {
  const body: unknown = await c.req.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}
app.get("/documents", validMonth, async (c) =>
  c.json((await monthRows(c, c.req.query("month")!)).map(view)),
);
app.get("/exports", validMonth, async (c) => {
  const month = c.req.query("month")!;
  const ready = (await monthRows(c, month)).filter(isReady);
  if (!ready.length) return c.json({ error: "No hay comprobantes listos" }, 409);
  return archive(c.env.FILES, ready, month);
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
  const metadata: Record<string, string> = {};
  if (typeof qr === "string" && qr.length < 500 && parseQr(qr)) metadata.qr = qr;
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
  const result = await read(db, c.env, row, await file.arrayBuffer(), file.customMetadata?.qr);
  return c.json({ ...view(result.row), failure: result.failure });
});
/** Los campos enviados, o null si alguno tiene un tipo que no corresponde. */
function parseChanges(body: Record<string, unknown>): Partial<Receipt> | null {
  const changes: Record<string, string | number | null> = {};
  for (const k of fields) {
    const raw = body[k];
    if (raw === undefined) continue;
    const value = typeof raw === "string" ? raw.trim().slice(0, 200) || null : raw;
    const ok =
      k === "documentType"
        ? value === "boleta" || value === "factura" || value === "unknown"
        : k === "currency"
          ? value === "PEN" || value === "USD"
          : k === "totalCents" || k === "igvCents"
            ? value === null || (Number.isSafeInteger(value) && Number(value) >= 0)
            : value === null || typeof value === "string";
    if (!ok) return null;
    changes[k] =
      k === "documentNumber" && value
        ? String(value).toUpperCase().replace(/\s/g, "")
        : (value as string | number | null);
  }
  return changes as Partial<Receipt>;
}
app.patch("/documents/:id", async (c) => {
  const { db, uid } = c.var;
  const id = c.req.param("id");
  const row = await findOwned(c, id);
  if (!row) return c.notFound();
  const body = await jsonBody(c);
  const changes = body && parseChanges(fromLegacy(body, row));
  if (!changes) return c.json({ error: "Datos inválidos" }, 400);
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
});
app.delete("/documents/:id", async (c) => {
  const row = await findOwned(c, c.req.param("id"));
  if (!row) return c.notFound();
  await c.env.FILES.delete(row.objectKey);
  await c.var.db.delete(d).where(eq(d.id, row.id));
  return c.body(null, 204);
});
async function account(c: Context<App>) {
  const [row] = await c.var.db.select().from(profile).where(eq(profile.userId, c.var.uid));
  return { accountantEmail: row?.accountantEmail ?? null, plan: row?.plan ?? "free" };
}
app.get("/me", async (c) => c.json(await account(c)));
app.patch("/me", async (c) => {
  const email = (await jsonBody(c))?.accountantEmail;
  const accountantEmail = typeof email === "string" ? email.trim() : email;
  if (
    accountantEmail !== null &&
    (typeof accountantEmail !== "string" ||
      accountantEmail.length > 254 ||
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(accountantEmail))
  )
    return c.json({ error: "Revisa el correo" }, 400);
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
      .where(and(eq(monthlySends.userId, c.var.uid), eq(monthlySends.month, c.req.query("month")!)))
      .orderBy(desc(monthlySends.sentAt)),
  ),
);
app.post("/sends", async (c) => {
  const month = (await jsonBody(c))?.month;
  if (!isMonth(month)) return c.json({ error: "Mes inválido" }, 400);
  const [sent] = await c.var.db
    .insert(monthlySends)
    .values({ userId: c.var.uid, month: month as string })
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
