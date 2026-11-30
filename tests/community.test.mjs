import assert from "node:assert/strict";
import { test } from "node:test";
import { validateReview, summarizeReviews } from "../lib/community-fields.mjs";
import { RequestError } from "../lib/validation.mjs";
import { getAuth } from "../lib/auth.mjs";
import { demoAccount, getDemoState } from "../lib/demo.mjs";
import { GET, PUT, DELETE } from "../app/api/beaches/[id]/reviews/route.js";
import { PUT as saveFavourite } from "../app/api/beaches/[id]/favourite/route.js";
import { POST as report } from "../app/api/reports/route.js";
import {
  PATCH as moderate,
  GET as queue,
} from "../app/api/moderation/route.js";
import {
  profileCommunity,
  deleteBeachContent,
  deleteUserContent,
  isModerator,
} from "../lib/community.mjs";
import { rateLimitAction } from "../lib/rate-limit.mjs";

test("reviews validate independent optional observations and real nonfuture visit dates", () => {
  const valid = {
    rating: 5,
    comment: " A lovely visit ",
    waterQuality: null,
    sandQuality: 1,
    visitDate: "2024-02-29",
  };
  assert.equal(validateReview(valid).comment, "A lovely visit");
  assert.equal(
    validateReview({ rating: 1, comment: "Fine" }).waterQuality,
    null,
  );
  for (const body of [
    { ...valid, rating: 0 },
    { ...valid, rating: 2.5 },
    { ...valid, waterQuality: "3" },
    { ...valid, sandQuality: 7 },
    { ...valid, comment: " " },
    { ...valid, comment: "a".repeat(2001) },
    { ...valid, visitDate: "2024-02-30" },
    { ...valid, visitDate: "9999-01-01" },
  ]) {
    assert.throws(() => validateReview(body), RequestError);
  }
  assert.equal(
    validateReview({ ...valid, hidden: true, userId: "other" }).hidden,
    undefined,
  );
});

test("averages exclude missing and hidden ratings; surface ties don't invent a texture", () => {
  const records = [
    { rating: 5, waterQuality: 5, sandQuality: 1 },
    { rating: 2, waterQuality: 2, sandQuality: 5 },
    { rating: 4, waterQuality: null, sandQuality: null },
    { rating: 1, waterQuality: 1, sandQuality: 6, hidden: true },
  ];
  const summary = summarizeReviews(records);
  assert.equal(summary.ratingAverage, 11 / 3);
  assert.equal(summary.waterAverage, 3.5);
  assert.equal(summary.waterCount, 2);
  assert.equal(summary.surfaceAverage, 3);
  assert.equal(summary.surfaceMode, null);
  assert.deepEqual(summary.surfaceVotes, [1, 0, 0, 0, 1, 0]);
  assert.equal(summarizeReviews([]).waterAverage, null);
});

test("demo community permissions, one-review upserts, favourites, moderation and cleanup", async (t) => {
  const keys = [
    "NODE_ENV",
    "DEV_DEMO_MODE",
    "BETTER_AUTH_URL",
    "DEV_DEMO_ADMIN",
    "ADMIN_EMAILS",
  ];
  const previous = Object.fromEntries(
    keys.map((key) => [key, process.env[key]]),
  );
  const cache = { ...globalThis.sandOrPebblesAuth };
  const state = globalThis.sandOrPebblesDemo;
  t.after(() => {
    for (const key of keys)
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    Object.assign(globalThis.sandOrPebblesAuth, cache);
    if (state) globalThis.sandOrPebblesDemo = state;
    else delete globalThis.sandOrPebblesDemo;
  });
  process.env.NODE_ENV = "development";
  process.env.DEV_DEMO_MODE = "true";
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  delete process.env.DEV_DEMO_ADMIN;
  delete globalThis.sandOrPebblesDemo;
  globalThis.sandOrPebblesAuth.promise = null;
  const auth = await getAuth();
  const signed = await auth.api.signInEmail({
    body: demoAccount,
    asResponse: true,
  });
  const cookie = signed.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const user = (await signed.json()).user;
  const otherResponse = await auth.api.signUpEmail({
    body: {
      name: "Other Explorer",
      email: "other@example.test",
      password: "Other-beach-1234",
    },
    asResponse: true,
  });
  const otherCookie = otherResponse.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const other = (await otherResponse.json()).user;
  const beach = [...getDemoState().beaches.values()][0];
  const context = { params: Promise.resolve({ id: beach._id }) };
  const req = (
    method,
    body,
    session = cookie,
    origin = "http://localhost:3000",
  ) =>
    new Request(`http://localhost:3000/api/beaches/${beach._id}/reviews`, {
      method,
      headers: { cookie: session, origin, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  assert.equal(
    (await PUT(req("PUT", { rating: 4, comment: "Fine" }, ""), context)).status,
    401,
  );
  assert.equal(
    (
      await PUT(
        req(
          "PUT",
          { rating: 4, comment: "Fine" },
          cookie,
          "https://other.test",
        ),
        context,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await PUT(
        req("PUT", {
          rating: 4,
          comment: "Fine",
          waterQuality: 5,
          sandQuality: 1,
        }),
        context,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await PUT(
        req(
          "PUT",
          { rating: 2, comment: "Pebbly", waterQuality: 2, sandQuality: 5 },
          otherCookie,
        ),
        context,
      )
    ).status,
    200,
  );
  let result = (await (await GET(req("GET"), context)).json()).data;
  assert.equal(result.total, 2);
  assert.equal(result.summary.waterAverage, 3.5);
  assert.equal(result.summary.surfaceMode, null);
  assert.equal(result.mine.userId, user.id);
  await PUT(
    req("PUT", { rating: 5, comment: "Updated", sandQuality: 5 }),
    context,
  );
  result = (await (await GET(req("GET"), context)).json()).data;
  assert.equal(result.total, 2);
  assert.equal(result.summary.waterCount, 1);
  assert.equal(result.summary.surfaceMode, 5);
  await saveFavourite(req("PUT"), context);
  await saveFavourite(req("PUT"), context);
  assert.equal((await profileCommunity(user)).favourites.length, 1);
  process.env.ADMIN_EMAILS = user.email;
  assert.equal(isModerator(user), false);
  assert.equal((await queue(req("GET"))).status, 403);
  const target = result.reviews.find((review) => review.userId === other.id);
  const reportResponse = await report(
    req("POST", {
      targetType: "review",
      targetId: target._id,
      reason: "inaccurate",
    }),
  );
  const reportId = (await reportResponse.json()).data._id;
  assert.equal(
    (await moderate(req("PATCH", { id: reportId, action: "hide" }))).status,
    403,
  );
  process.env.DEV_DEMO_ADMIN = "true";
  assert.equal(
    (await moderate(req("PATCH", { id: reportId, action: "hide" }))).status,
    200,
  );
  assert.equal((await (await GET(req("GET"), context)).json()).data.total, 1);
  assert.equal((await (await queue(req("GET"))).json()).data.length, 1);
  assert.equal(
    (await moderate(req("PATCH", { id: reportId, action: "restore" }))).status,
    200,
  );
  assert.equal((await (await GET(req("GET"), context)).json()).data.total, 2);
  await DELETE(req("DELETE"), context);
  assert.equal(
    (await (await GET(req("GET", undefined, otherCookie), context)).json()).data
      .total,
    1,
  );
  await deleteUserContent(other.id);
  assert.equal(getDemoState().reports.size, 0);
  assert.equal((await (await GET(req("GET"), context)).json()).data.total, 0);
  await deleteBeachContent(beach._id);
  assert.equal((await profileCommunity(user)).favourites.length, 0);
  for (let index = 0; index < 21; index++) {
    const id = (index + 1).toString(16).padStart(24, "0");
    getDemoState().reviews.set(id, {
      _id: id,
      beachId: beach._id,
      userId: `pagination-${index}`,
      authorName: "Pagination fixture",
      rating: 3,
      comment: "Pagination observation",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  const firstPage = (await (await GET(req("GET"), context)).json()).data;
  assert.equal(firstPage.total, 21);
  assert.equal(firstPage.reviews.length, 20);
  const secondRequest = new Request(`${req("GET").url}?page=2`, {
    headers: { cookie },
  });
  const secondPage = (await (await GET(secondRequest, context)).json()).data;
  assert.equal(secondPage.reviews.length, 1);
  assert.equal(secondPage.total, 21);
  await rateLimitAction(user.id, "test", 1);
  await assert.rejects(
    rateLimitAction(user.id, "test", 1),
    (error) => error.status === 429,
  );
});
