import { beforeEach, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { makeSignature } from "better-auth/crypto";
import { sign } from "hono/jwt";
import worker from "./index";
import { session, user } from "./schema";
import { d1, db, env, reset } from "./testing";

const secret = "test-secret-test-secret-test-secret!";
const authEnv = {
  ...env,
  DB: d1,
  BETTER_AUTH_URL: "http://konti.test",
  BETTER_AUTH_SECRET: secret,
  GOOGLE_WEB_CLIENT_ID: "google-client-id",
  GOOGLE_CLIENT_SECRET: "google-client-secret",
};
const dispatch = (path: string, init?: RequestInit) =>
  worker.fetch(new Request("http://konti.test" + path, init), authEnv);
async function sessionCookie(token: string) {
  return "better-auth.session_token=" + token + "." + (await makeSignature(token, secret));
}
async function signInSession() {
  const token = "session-token-ana";
  await db.insert(session).values({
    id: "sess-ana",
    token,
    userId: "ana",
    expiresAt: new Date(Date.now() + 86_400_000),
    updatedAt: new Date(),
  });
  return sessionCookie(token);
}

beforeEach(async () => {
  await reset();
  await db.delete(session);
});

it("answers get-session without a cookie with an empty session", async () => {
  const res = await dispatch("/api/auth/get-session");
  expect(res.status).toBe(200);
  expect(await res.json()).toBeNull();
});
it("signs in with the ID token of the native Google sheet, only if it is for Konti", async () => {
  const { privateKey, publicKey } = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const jwk = async (key: CryptoKey) => ({
    ...(await crypto.subtle.exportKey("jwk", key)),
    alg: "RS256",
    kid: "google-key",
  });
  const keys = [await jwk(publicKey)];
  vi.stubGlobal("fetch", async () => Response.json({ keys }));
  const signInFor = async (aud: string) => {
    const iat = Math.floor(Date.now() / 1000);
    const claims = {
      iss: "https://accounts.google.com",
      sub: "google-rosa",
      aud,
      iat,
      exp: iat + 60,
    };
    const profile = { email: "rosa@x.pe", email_verified: true, name: "Rosa" };
    const token = await sign({ ...claims, ...profile }, await jwk(privateKey), "RS256");
    return dispatch("/api/auth/sign-in/social", {
      method: "POST",
      headers: { "content-type": "application/json", "expo-origin": "appkonti://" },
      body: JSON.stringify({ provider: "google", idToken: { token } }),
    });
  };
  try {
    expect((await signInFor("another-app")).status).toBe(401);
    const res = await signInFor(authEnv.GOOGLE_WEB_CLIENT_ID);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ redirect: false, user: { email: "rosa@x.pe" } });
    expect(res.headers.get("set-cookie")).toContain("session_token");
  } finally {
    vi.unstubAllGlobals();
    await db.delete(user).where(eq(user.email, "rosa@x.pe"));
  }
});
// The app published before 2.1.0 signs in through the browser.
it("starts the Google flow for the mobile client", async () => {
  const res = await dispatch("/api/auth/sign-in/social", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "expo-origin": "appkonti://",
    },
    body: JSON.stringify({ provider: "google", callbackURL: "/" }),
  });
  expect(res.status).toBe(200);
  const body = (await res.json()) as { url?: string; redirect?: boolean };
  expect(body.url).toMatch(/^https:\/\/accounts\.google\.com\//);
  expect(body.redirect).toBe(true);
});
it("reads the session and allows listing receipts", async () => {
  const cookie = await signInSession();
  const current = await dispatch("/api/auth/get-session", { headers: { Cookie: cookie } });
  expect(current.status).toBe(200);
  expect(await current.json()).toMatchObject({ user: { id: "ana", email: "ana@x.pe" } });
  const docs = await dispatch("/documents?month=2026-01", { headers: { Cookie: cookie } });
  expect(docs.status).toBe(200);
  expect(await docs.json()).toEqual([]);
});
it("signs out", async () => {
  const cookie = await signInSession();
  const out = await dispatch("/api/auth/sign-out", {
    method: "POST",
    headers: { Cookie: cookie, "expo-origin": "appkonti://" },
  });
  expect(out.status).toBe(200);
  expect(await db.select().from(session).where(eq(session.userId, "ana"))).toEqual([]);
  const current = await dispatch("/api/auth/get-session", { headers: { Cookie: cookie } });
  expect(await current.json()).toBeNull();
  const docs = await dispatch("/documents?month=2026-01", { headers: { Cookie: cookie } });
  expect(docs.status).toBe(401);
});
it("still answers 401 to a protected route without credentials", async () => {
  const res = await dispatch("/documents?month=2026-01");
  expect(res.status).toBe(401);
  expect(await res.json()).toEqual({ error: "Vuelve a ingresar" });
});
it("does not authenticate visits to / or unknown routes", async () => {
  expect((await dispatch("/")).status).toBe(404);
  expect((await dispatch("/wp-login.php")).status).toBe(404);
  expect(await db.select().from(user)).toHaveLength(2);
});
