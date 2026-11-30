import assert from "node:assert/strict";
import { test } from "node:test";
import {
  validateProfile,
  safeReturnTo,
  canManageBeach,
} from "../lib/account-fields.mjs";
import { RequestError } from "../lib/validation.mjs";
import { getAuth } from "../lib/auth.mjs";

test("profile validation trims text, enforces limits, and rejects unsafe image URLs", () => {
  assert.deepEqual(
    validateProfile({
      name: "  Coast explorer  ",
      bio: "  Hello  ",
      image: "",
    }),
    {
      name: "Coast explorer",
      bio: "Hello",
      image: "",
    },
  );
  assert.throws(() => validateProfile({ name: " " }), RequestError);
  assert.throws(() => validateProfile({ name: "a".repeat(61) }), RequestError);
  assert.throws(() => validateProfile({ bio: "a".repeat(281) }), RequestError);
  assert.throws(
    () => validateProfile({ image: "javascript:alert(1)" }),
    RequestError,
  );
  assert.deepEqual(
    validateProfile({ emailVerified: true, id: "other-user" }),
    {},
  );
});

test("sign-in destinations stay inside intended app pages", () => {
  for (const value of [
    "/beaches",
    "/beaches/new",
    "/profile",
    "/beaches/507f1f77bcf86cd799439011/edit",
  ]) {
    assert.equal(safeReturnTo(value), value);
  }
  for (const value of [
    "https://other.example",
    "//other.example",
    "/\\other.example",
    "/api/auth/sign-out",
    undefined,
    ["/beaches"],
  ]) {
    assert.equal(safeReturnTo(value), "/profile");
  }
});

test("owner checks require an actual user and never grant ownership of legacy records", () => {
  assert.equal(canManageBeach({ ownerId: "owner" }, { id: "owner" }), true);
  assert.equal(canManageBeach({ ownerId: "owner" }, { id: "other" }), false);
  assert.equal(canManageBeach({}, { id: "owner" }), false);
  assert.equal(canManageBeach({}, null), false);
});

test("missing secrets and invalid production origins fail closed before database access", async (t) => {
  const keys = ["BETTER_AUTH_URL", "BETTER_AUTH_SECRET", "NODE_ENV"];
  const previous = Object.fromEntries(
    keys.map((key) => [key, process.env[key]]),
  );
  const previousPromise = globalThis.sandOrPebblesAuth.promise;
  globalThis.sandOrPebblesAuth.promise = null;
  t.after(() => {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
    globalThis.sandOrPebblesAuth.promise = previousPromise;
  });
  process.env.NODE_ENV = "production";
  process.env.BETTER_AUTH_SECRET = "short";
  for (const url of [
    "not-a-url",
    "http://example.test",
    "https://example.test/path",
    "https://example.test?query=1",
    "https://example.test",
  ]) {
    process.env.BETTER_AUTH_URL = url;
    await assert.rejects(
      getAuth(),
      (error) =>
        error instanceof RequestError &&
        error.status === 503 &&
        error.message.includes("BETTER_AUTH"),
    );
  }
});
