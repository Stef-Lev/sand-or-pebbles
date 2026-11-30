import mongoose from "mongoose";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { memoryAdapter } from "better-auth/adapters/memory";
import { getSessionCookie } from "better-auth/cookies";
import { connectDB } from "./db.mjs";
import { RequestError } from "./validation.mjs";
import { requestLocale, translate } from "./i18n.mjs";
import { requireMailConfig, sendAccountMail } from "./mail.mjs";
import {
  DEMO_COOKIE_PREFIX,
  demoAccount,
  getDemoState,
  isDemoMode,
  seedDemoBeaches,
} from "./demo.mjs";
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  validateProfile,
  canManageBeach,
} from "./account-fields.mjs";

const cache = (globalThis.sandOrPebblesAuth ??= { promise: null });
cache.mode ??= "mongo";

function authURL() {
  const demo = isDemoMode();
  let url;
  try {
    url = new URL(
      process.env.BETTER_AUTH_URL ||
        (demo ? "http://localhost:3000" : undefined),
    );
  } catch {
    throw new RequestError("errors.authURLMissing", 503);
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    (process.env.NODE_ENV === "production" &&
      url.protocol !== "https:" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  ) {
    throw new RequestError("errors.authURLInvalid", 503);
  }
  if (demo && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new RequestError("errors.demoOrigin", 503);
  }
  return url;
}

function userFields(data) {
  try {
    return { data: { ...data, ...validateProfile(data) } };
  } catch (error) {
    if (error instanceof RequestError) {
      throw new APIError("BAD_REQUEST", {
        message: error.message,
        code: error.code,
      });
    }
    throw error;
  }
}

export function getAppOrigin() {
  return authURL().origin;
}

export async function getAuth(locale = "en") {
  const demo = isDemoMode();
  const mode = demo ? "demo" : "mongo";
  if (cache.mode !== mode) {
    cache.promise = null;
    cache.mode = mode;
  }
  if (!cache.promise) {
    cache.promise = (async () => {
      const url = authURL();
      const state = demo ? getDemoState() : null;
      const secret = state?.secret ?? process.env.BETTER_AUTH_SECRET;
      if (!secret || secret.length < 32) {
        throw new RequestError("errors.authSecret", 503);
      }
      let database;
      if (state) {
        database = memoryAdapter(state.authData);
      } else {
        await connectDB();
        const db = mongoose.connection.db;
        await Promise.all([
          db
            .collection("user")
            .createIndex(
              { email: 1 },
              { unique: true, name: "user_email_uidx" },
            ),
          db
            .collection("session")
            .createIndex(
              { token: 1 },
              { unique: true, name: "session_token_uidx" },
            ),
          db
            .collection("session")
            .createIndex(
              { expiresAt: 1 },
              { expireAfterSeconds: 0, name: "session_expiresAt_ttl" },
            ),
        ]);
        const topology = await db.admin().command({ hello: 1 });
        const client =
          topology.setName || topology.msg === "isdbgrid"
            ? mongoose.connection.getClient()
            : undefined;
        database = mongodbAdapter(db, { client });
      }
      const auth = betterAuth({
        appName: translate("en", "site.brand"),
        baseURL: url.origin,
        secret,
        database,
        logger: { disabled: true },
        emailAndPassword: {
          enabled: true,
          minPasswordLength: PASSWORD_MIN_LENGTH,
          maxPasswordLength: PASSWORD_MAX_LENGTH,
          revokeSessionsOnPasswordReset: true,
          sendResetPassword: async ({ user, token }, request) => {
            const link = new URL("/reset-password", url.origin);
            link.searchParams.set("token", token);
            await sendAccountMail("reset", user.email, link.href, request);
          },
        },
        emailVerification: {
          sendVerificationEmail: async ({ user, token }, request) => {
            const link = new URL("/api/auth/verify-email", url.origin);
            link.searchParams.set("token", token);
            link.searchParams.set("callbackURL", `${url.origin}/profile`);
            await sendAccountMail("verify", user.email, link.href, request);
          },
        },
        user: {
          deleteUser: {
            enabled: true,
            beforeDelete: async (user) => {
              const { deleteUserContent } = await import("./community.mjs");
              await deleteUserContent(user.id);
            },
          },
          additionalFields: {
            bio: { type: "string", required: false, defaultValue: "" },
          },
        },
        session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
        advanced: {
          cookiePrefix: demo ? DEMO_COOKIE_PREFIX : undefined,
          useSecureCookies: url.protocol === "https:",
          ipAddress: { ipAddressHeaders: [] },
        },
        rateLimit: {
          enabled: true,
          storage: "database",
          window: 60,
          max: 100,
          customRules: {
            "/sign-in/email": { window: 60, max: 10 },
            "/sign-up/email": { window: 60, max: 5 },
            "/change-password": { window: 60, max: 5 },
            "/request-password-reset": { window: 60, max: 5 },
            "/send-verification-email": { window: 60, max: 5 },
            "/delete-user": { window: 60, max: 5 },
          },
        },
        hooks: {
          before: createAuthMiddleware(async (ctx) => {
            if (ctx.path === "/delete-user" && !ctx.body?.password) {
              throw new APIError("BAD_REQUEST", {
                code: "account.passwordRequired",
                message: "Password is required.",
              });
            }
            if (ctx.path === "/delete-user/callback") {
              throw new APIError("NOT_FOUND");
            }
            if (
              ["/request-password-reset", "/send-verification-email"].includes(
                ctx.path,
              )
            ) {
              requireMailConfig();
              // Better Auth normally swallows background-task failures; mail
              // actions must report delivery errors to the caller.
              ctx.context.runInBackgroundOrAwait = async (promise) =>
                await promise;
            }
          }),
        },
        databaseHooks: {
          user: {
            create: { before: userFields },
            update: { before: userFields },
          },
        },
      });
      await auth.$context;
      if (state && !state.userId) {
        const { user } = await auth.api.signUpEmail({
          body: {
            ...demoAccount,
            name: translate(locale, "demoFixtures.name"),
            bio: translate(locale, "demoFixtures.bio"),
          },
        });
        state.userId = user.id;
        seedDemoBeaches(user.id, url.origin, locale);
      }
      return auth;
    })();
  }
  try {
    return await cache.promise;
  } catch (error) {
    cache.promise = null;
    throw error;
  }
}

export async function getSession(request) {
  const demo = isDemoMode();
  if (
    !getSessionCookie(
      request,
      demo ? { cookiePrefix: DEMO_COOKIE_PREFIX } : undefined,
    )
  )
    return null;
  const auth = await getAuth(requestLocale(request.headers));
  return auth.api.getSession({ headers: request.headers });
}

export async function requireUser(request) {
  const session = await getSession(request);
  if (!session) throw new RequestError("errors.signInRequired", 401);
  if (
    !["GET", "HEAD"].includes(request.method) &&
    request.headers.get("origin") !== authURL().origin
  ) {
    throw new RequestError("errors.origin", 403);
  }
  return session.user;
}

export function requireBeachOwner(beach, user) {
  if (!canManageBeach(beach, user)) {
    throw new RequestError("errors.ownerOnly", 403);
  }
}
