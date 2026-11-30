import { randomBytes } from "node:crypto";
import { RequestError } from "./validation.mjs";
import { translate } from "./i18n.mjs";

export const DEMO_COOKIE_PREFIX = "sand-or-pebbles-demo";
export const demoAccount = Object.freeze({
  name: translate("en", "demoFixtures.name"),
  email: "demo@example.test",
  password: "Demo-beach-1234",
});

export function isDemoMode() {
  if (process.env.DEV_DEMO_MODE !== "true") return false;
  if (process.env.NODE_ENV !== "development") {
    throw new RequestError("errors.demoProduction", 503);
  }
  return true;
}

export function getDemoState() {
  if (!isDemoMode()) {
    throw new RequestError("errors.demoDisabled", 503);
  }
  const state = (globalThis.sandOrPebblesDemo ??= {
    secret: randomBytes(32).toString("hex"),
    authData: {
      user: [],
      account: [],
      session: [],
      verification: [],
      rateLimit: [],
    },
    userId: null,
    beaches: new Map(),
    images: new Map(),
  });
  state.images ??= new Map();
  return state;
}

export function createDemoBeach(data, ownerId) {
  const now = new Date();
  const beach = {
    ...data,
    _id: randomBytes(12).toString("hex"),
    ...(ownerId ? { ownerId } : {}),
    createdAt: now,
    updatedAt: now,
  };
  getDemoState().beaches.set(beach._id, beach);
  return structuredClone(beach);
}

export function seedDemoBeaches(ownerId, origin, locale = "en") {
  createDemoBeach(
    {
      title: translate(locale, "demoFixtures.sandyTitle"),
      location: translate(locale, "demoFixtures.location"),
      description: translate(locale, "demoFixtures.sandyDescription"),
      imageUrl: new URL("/assets/sand-fine.png", origin).href,
      sandQuality: 1,
      waterQuality: 5,
    },
    ownerId,
  );
  createDemoBeach(
    {
      title: translate(locale, "demoFixtures.pebblesTitle"),
      location: translate(locale, "demoFixtures.location"),
      description: translate(locale, "demoFixtures.pebblesDescription"),
      imageUrl: new URL("/assets/sand-pebbles.png", origin).href,
      sandQuality: 5,
      waterQuality: 4,
    },
    ownerId,
  );
  createDemoBeach({
    title: translate(locale, "demoFixtures.unownedTitle"),
    location: translate(locale, "demoFixtures.location"),
    description: translate(locale, "demoFixtures.unownedDescription"),
    sandQuality: 4,
    waterQuality: null,
  });
}

export function listDemoBeaches(ownerId) {
  return structuredClone(
    [...getDemoState().beaches.values()].filter(
      (beach) => !ownerId || beach.ownerId === ownerId,
    ),
  );
}

export function findDemoBeach(id) {
  return structuredClone(getDemoState().beaches.get(id) ?? null);
}

export function updateDemoBeach(id, data, ownerId) {
  const state = getDemoState();
  const beach = state.beaches.get(id);
  if (!beach || beach.ownerId !== ownerId) return null;
  const updated = { ...beach, ...data, updatedAt: new Date() };
  state.beaches.set(id, updated);
  return structuredClone(updated);
}

export function deleteDemoBeach(id, ownerId) {
  const state = getDemoState();
  const beach = state.beaches.get(id);
  if (!beach || beach.ownerId !== ownerId) return null;
  state.beaches.delete(id);
  return structuredClone(beach);
}
