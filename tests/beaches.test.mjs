import assert from "node:assert/strict";
import { test } from "node:test";
import mongoose from "mongoose";
import Beach from "../lib/models/beach.mjs";
import Review from "../lib/models/review.mjs";
import Favourite from "../lib/models/favourite.mjs";
import Report from "../lib/models/report.mjs";
import { summarizeReviews } from "../lib/community-fields.mjs";
import {
  validateBeach,
  validateBeachId,
  RequestError,
} from "../lib/validation.mjs";
import { getSurface, getWaterLabel } from "../lib/beach-data.mjs";
import { GET as list, POST } from "../app/api/beaches/route.js";
import { GET, PUT, DELETE } from "../app/api/beaches/[id]/route.js";

const id = "507f1f77bcf86cd799439011";
const ownerId = "507f1f77bcf86cd799439022";
const base = { title: "Elafonisi", location: "Crete" };
const context = { params: Promise.resolve({ id }) };
const request = (method, body) =>
  new Request("http://localhost/api/beaches", {
    method,
    headers: {
      "Content-Type": "application/json",
      origin: "http://localhost",
      cookie: "better-auth.session_token=unit-test",
    },
    body: JSON.stringify(body),
  });

function mockSession(t, user = { id: ownerId }) {
  const previousPromise = globalThis.sandOrPebblesAuth.promise;
  const previousURL = process.env.BETTER_AUTH_URL;
  globalThis.sandOrPebblesAuth.promise = Promise.resolve({
    api: { getSession: async () => (user ? { user } : null) },
  });
  process.env.BETTER_AUTH_URL = "http://localhost";
  t.after(() => {
    globalThis.sandOrPebblesAuth.promise = previousPromise;
    if (previousURL === undefined) delete process.env.BETTER_AUTH_URL;
    else process.env.BETTER_AUTH_URL = previousURL;
  });
}

test("keeps legacy beach data and permits unrated observations without inventing scores", () => {
  assert.deepEqual(validateBeach(base), base);
  assert.deepEqual(
    validateBeach({ ...base, sandQuality: null, waterQuality: null }),
    {
      ...base,
      sandQuality: null,
      waterQuality: null,
    },
  );
  assert.equal(getSurface(undefined), undefined);
  assert.equal(getSurface(7), undefined);
  assert.equal(getWaterLabel(null), undefined);
});

test("accepts scale endpoints and rejects out-of-range, fractional, and nonnumeric ratings", () => {
  for (const [field, maximum] of [
    ["sandQuality", 6],
    ["waterQuality", 5],
  ]) {
    for (const value of [1, maximum]) {
      assert.equal(validateBeach({ ...base, [field]: value })[field], value);
    }
    for (const value of [0, maximum + 1, 2.5, "3", NaN]) {
      assert.throws(
        () => validateBeach({ ...base, [field]: value }),
        RequestError,
      );
    }
  }
});

test("validates form boundaries and removes unsupported database fields", () => {
  assert.equal(
    validateBeach({ ...base, description: "a".repeat(280) }).description.length,
    280,
  );
  assert.throws(
    () => validateBeach({ ...base, description: "a".repeat(281) }),
    RequestError,
  );
  assert.throws(() => validateBeach({ ...base, title: "  " }), RequestError);
  assert.throws(() => validateBeach({ ...base, location: 1 }), RequestError);
  for (const imageUrl of [
    "not a url",
    "javascript:alert(1)",
    "file:///photo.png",
  ]) {
    assert.throws(() => validateBeach({ ...base, imageUrl }), RequestError);
  }
  assert.equal(
    validateBeach({ ...base, imageUrl: "https://example.com/photo.png" })
      .imageUrl,
    "https://example.com/photo.png",
  );
  assert.deepEqual(
    validateBeach({ ...base, _id: id, $set: { title: "other" } }),
    base,
  );
  for (const body of [null, [], "beach"])
    assert.throws(() => validateBeach(body), RequestError);
  assert.equal(validateBeachId(id), id);
  assert.throws(() => validateBeachId("invalid"), RequestError);
});

test("API rejects invalid input and malformed JSON before contacting MongoDB", async (t) => {
  mockSession(t);
  const invalid = await POST(request("POST", { ...base, waterQuality: 6 }));
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).result, "error");
  const malformed = await POST(
    new Request("http://localhost/api/beaches", {
      method: "POST",
      body: "{",
      headers: {
        origin: "http://localhost",
        cookie: "better-auth.session_token=unit-test",
      },
    }),
  );
  assert.equal(malformed.status, 400);
  const badId = await GET(null, { params: Promise.resolve({ id: "invalid" }) });
  assert.equal(badId.status, 400);
});

test("API CRUD preserves response data, update validation, and missing-record errors", async (t) => {
  mockSession(t);
  const previousUrl = process.env.MONGO_URL;
  process.env.MONGO_URL = "mongodb://example.invalid/test";
  t.mock.method(mongoose, "connect", async () => mongoose);
  t.after(() => {
    if (previousUrl === undefined) delete process.env.MONGO_URL;
    else process.env.MONGO_URL = previousUrl;
    globalThis.sandOrPebblesDb.promise = null;
  });
  const beach = { _id: id, ...base, sandQuality: 1, waterQuality: 5, ownerId };
  const publicBeach = { ...beach, community: summarizeReviews([]) };
  t.mock.method(Review, "find", () => ({ lean: async () => [] }));
  for (const Model of [Review, Favourite, Report])
    t.mock.method(Model, "deleteMany", async () => ({ deletedCount: 0 }));
  t.mock.method(Beach, "find", () => ({ lean: async () => [beach] }));
  t.mock.method(Beach, "create", async (data) => ({ _id: id, ...data }));
  t.mock.method(Beach, "findById", () => ({ lean: async () => beach }));
  const update = t.mock.method(Beach, "findOneAndUpdate", (filter, data) => ({
    lean: async () => ({
      _id: filter._id,
      ...data.$set,
      ownerId: filter.ownerId,
    }),
  }));
  const remove = t.mock.method(Beach, "findOneAndDelete", async () => beach);

  assert.deepEqual(
    await (await list(new Request("http://localhost/api/beaches"))).json(),
    {
      result: "success",
      data: [publicBeach],
    },
  );
  const created = await POST(request("POST", beach));
  assert.equal(created.status, 201);
  assert.deepEqual((await created.json()).data, beach);
  assert.deepEqual((await (await GET(null, context)).json()).data, publicBeach);

  const changed = { ...base, sandQuality: 6, waterQuality: null };
  const updated = await PUT(request("PUT", changed), context);
  assert.deepEqual((await updated.json()).data, {
    _id: id,
    ...changed,
    ownerId,
  });
  assert.equal(update.mock.calls[0].arguments[2].runValidators, true);
  assert.deepEqual(update.mock.calls[0].arguments[0], { _id: id, ownerId });
  const deleted = await DELETE(request("DELETE"), context);
  assert.deepEqual(await deleted.json(), {
    result: "success",
    data: "DELETED BEACH",
  });

  remove.mock.mockImplementation(async () => null);
  const missing = await DELETE(request("DELETE"), context);
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).result, "error");
  update.mock.mockImplementation(() => ({ lean: async () => null }));
  assert.equal((await PUT(request("PUT", changed), context)).status, 404);
  t.mock.method(Beach, "findById", () => ({ lean: async () => null }));
  assert.equal((await GET(null, context)).status, 404);
});

test("unauthenticated users cannot create, edit, delete, or list private contributions", async () => {
  const unsigned = (method) =>
    new Request("http://localhost/api/beaches", { method });
  assert.equal((await POST(unsigned("POST"))).status, 401);
  assert.equal((await PUT(unsigned("PUT"), context)).status, 401);
  assert.equal((await DELETE(unsigned("DELETE"), context)).status, 401);
  assert.equal(
    (await list(new Request("http://localhost/api/beaches?mine=true"))).status,
    401,
  );
});

test("other users and legacy unowned beaches are protected from mutation", async (t) => {
  mockSession(t);
  const previousUrl = process.env.MONGO_URL;
  process.env.MONGO_URL = "mongodb://example.invalid/test";
  t.mock.method(mongoose, "connect", async () => mongoose);
  t.after(() => {
    if (previousUrl === undefined) delete process.env.MONGO_URL;
    else process.env.MONGO_URL = previousUrl;
    globalThis.sandOrPebblesDb.promise = null;
  });
  let beach = { _id: id, ...base, ownerId: "someone-else" };
  t.mock.method(Beach, "findById", () => ({ lean: async () => beach }));
  const update = t.mock.method(Beach, "findOneAndUpdate", () => {
    throw new Error("Must not mutate");
  });
  const remove = t.mock.method(Beach, "findOneAndDelete", () => {
    throw new Error("Must not mutate");
  });
  for (const owner of ["someone-else", undefined]) {
    beach = { _id: id, ...base, ownerId: owner };
    assert.equal((await PUT(request("PUT", base), context)).status, 403);
    assert.equal((await DELETE(request("DELETE"), context)).status, 403);
  }
  assert.equal(update.mock.callCount(), 0);
  assert.equal(remove.mock.callCount(), 0);
});

test("cookie-authenticated writes reject requests from other origins", async (t) => {
  mockSession(t);
  const foreign = new Request("http://localhost/api/beaches", {
    method: "POST",
    headers: {
      origin: "https://other.example",
      cookie: "better-auth.session_token=unit-test",
    },
    body: JSON.stringify(base),
  });
  assert.equal((await POST(foreign)).status, 403);
});
