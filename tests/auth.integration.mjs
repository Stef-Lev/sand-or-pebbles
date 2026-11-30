import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import mongoose from "mongoose";
import {
  GET as authGET,
  POST as authPOST,
} from "../app/api/auth/[...all]/route.js";
import { GET as list, POST as createBeach } from "../app/api/beaches/route.js";
import { PUT, DELETE } from "../app/api/beaches/[id]/route.js";
import Beach from "../lib/models/beach.mjs";
import Image from "../lib/models/image.mjs";
import sharp from "sharp";
import { POST as uploadImage } from "../app/api/images/route.js";
import { GET as imageGET } from "../app/api/images/[id]/route.js";
import {
  GET as reviews,
  PUT as review,
} from "../app/api/beaches/[id]/reviews/route.js";
import { PUT as favourite } from "../app/api/beaches/[id]/favourite/route.js";
import { POST as report } from "../app/api/reports/route.js";
import { PATCH as moderate } from "../app/api/moderation/route.js";
import Review from "../lib/models/review.mjs";
import Favourite from "../lib/models/favourite.mjs";

const origin = "http://localhost:3000";
const run = randomBytes(8).toString("hex");
const email = `coast-${run}@example.test`;
const otherEmail = `other-${run}@example.test`;
const password = randomBytes(18).toString("hex");
const newPassword = randomBytes(18).toString("hex");

function request(path, method, body, cookie = "", source = origin) {
  return new Request(new URL(path, origin), {
    method,
    headers: { "Content-Type": "application/json", origin: source, cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function auth(
  path,
  method = "POST",
  body,
  cookie = "",
  extraHeaders = {},
) {
  const req = request(`/api/auth${path}`, method, body, cookie);
  for (const [name, value] of Object.entries(extraHeaders))
    req.headers.set(name, value);
  const response = await (method === "GET" ? authGET(req) : authPOST(req));
  return {
    status: response.status,
    data: await response.json(),
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
    headers: response.headers,
  };
}

test("real MongoDB authentication, profile management, ownership and session lifecycle", async (t) => {
  const uri = process.env.AUTH_TEST_MONGO_URL;
  if (
    !uri ||
    !/^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\/snp_auth_test_[a-z\d_]+$/i.test(
      uri,
    )
  ) {
    throw new Error(
      "Set AUTH_TEST_MONGO_URL to a disposable local database named snp_auth_test_*. No production database is allowed.",
    );
  }
  const testURI = `${uri}_${run}`;
  process.env.MONGO_URL = testURI;
  process.env.BETTER_AUTH_URL = origin;
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("hex");
  await mongoose.connect(testURI, { serverSelectionTimeoutMS: 5000 });
  const db = mongoose.connection.db;
  let cookie;
  let otherCookie;
  let secondCookie;
  let id;
  let legacyId;
  let uploadedBeachUrl;

  t.after(async () => {
    try {
      await db.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });

  await t.test(
    "registration stores a password hash and sets an HttpOnly cookie; duplicate emails fail",
    async () => {
      const registered = await auth("/sign-up/email", "POST", {
        name: "  Coast Explorer  ",
        email,
        password,
        emailVerified: true,
      });
      assert.equal(registered.status, 200, registered.data.message);
      cookie = registered.cookie;
      assert.ok(cookie);
      assert.match(registered.headers.get("set-cookie"), /httponly/i);
      assert.match(registered.headers.get("set-cookie"), /samesite=lax/i);
      assert.equal(registered.data.user.name, "Coast Explorer");
      assert.equal(registered.data.user.password, undefined);
      assert.equal(registered.data.user.emailVerified, false);
      const storedUser = await db.collection("user").findOne({ email });
      const storedAccount = await db
        .collection("account")
        .findOne({ userId: storedUser._id, providerId: "credential" });
      assert.equal(typeof storedAccount.password, "string");
      assert.notEqual(storedAccount.password, password);
      const duplicate = await auth("/sign-up/email", "POST", {
        name: "Duplicate",
        email: email.toUpperCase(),
        password,
      });
      assert.equal(duplicate.status, 422);
      assert.equal(await db.collection("user").countDocuments({ email }), 1);
      const other = await auth("/sign-up/email", "POST", {
        name: "Other Explorer",
        email: otherEmail,
        password,
      });
      assert.equal(other.status, 200, other.data.message);
      otherCookie = other.cookie;
    },
  );

  await t.test(
    "profile updates persist and invalid names or bios fail at the server",
    async () => {
      const updated = await auth(
        "/update-user",
        "POST",
        { name: "Updated Explorer", bio: "I explore Greek shores.", image: "" },
        cookie,
      );
      assert.equal(updated.status, 200, updated.data.message);
      const session = await auth("/get-session", "GET", undefined, cookie);
      assert.equal(session.data.user.name, "Updated Explorer");
      assert.equal(session.data.user.bio, "I explore Greek shores.");
      assert.equal(
        (await auth("/update-user", "POST", { name: " " }, cookie)).status,
        400,
      );
      assert.equal(
        (await auth("/update-user", "POST", { bio: "a".repeat(281) }, cookie))
          .status,
        400,
      );
    },
  );

  await t.test(
    "MongoDB image bytes round-trip and profile images are private",
    async () => {
      const photo = await sharp({
        create: { width: 12, height: 8, channels: 3, background: "#63adf2" },
      })
        .png()
        .toBuffer();
      for (const purpose of ["beach", "profile"]) {
        const form = new FormData();
        form.set("purpose", purpose);
        form.set(
          "file",
          new File([photo], "desktop-photo.png", { type: "image/png" }),
        );
        const uploaded = await uploadImage(
          new Request(`${origin}/api/images`, {
            method: "POST",
            headers: { cookie, origin },
            body: form,
          }),
        );
        assert.equal(uploaded.status, 201);
        const { data } = await uploaded.json();
        const stored = await Image.findById(data.id).select("+data");
        assert.ok(Buffer.isBuffer(stored.data));
        assert.equal(stored.purpose, purpose);
        const context = { params: Promise.resolve({ id: data.id }) };
        const response = await imageGET(
          request(data.url, "GET", undefined, cookie),
          context,
        );
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("content-type"), "image/webp");
        assert.equal(response.headers.get("x-content-type-options"), "nosniff");
        assert.deepEqual(
          Buffer.from(await response.arrayBuffer()),
          Buffer.from(stored.data),
        );
        assert.match(
          response.headers.get("cache-control"),
          purpose === "profile" ? /private, no-store/ : /no-store/,
        );
        assert.equal(
          (await imageGET(request(data.url, "GET"), context)).status,
          purpose === "profile" ? 401 : 200,
        );
        assert.equal(
          (
            await imageGET(
              request(data.url, "GET", undefined, otherCookie),
              context,
            )
          ).status,
          purpose === "profile" ? 403 : 200,
        );
        if (purpose === "profile") {
          assert.equal(
            (await auth("/update-user", "POST", { image: data.url }, cookie))
              .status,
            200,
          );
          assert.equal(
            (await auth("/get-session", "GET", undefined, cookie)).data.user
              .image,
            data.url,
          );
        } else uploadedBeachUrl = data.url;
      }
    },
  );

  await t.test(
    "ownership comes from the session, not the submitted body; other users and legacy records remain protected",
    async () => {
      const user = (await auth("/get-session", "GET", undefined, cookie)).data
        .user;
      const otherUser = (
        await auth("/get-session", "GET", undefined, otherCookie)
      ).data.user;
      const base = {
        title: "Auth integration beach",
        location: "Crete, Greece",
        sandQuality: 1,
        waterQuality: 5,
        imageUrl: uploadedBeachUrl,
        ownerId: otherUser.id,
      };
      const created = await createBeach(
        request("/api/beaches", "POST", base, cookie),
      );
      assert.equal(created.status, 201);
      const beach = (await created.json()).data;
      id = beach._id;
      assert.equal(beach.ownerId, user.id);
      const context = { params: Promise.resolve({ id }) };
      assert.equal(
        (
          await PUT(
            request(`/api/beaches/${id}`, "PUT", base, otherCookie),
            context,
          )
        ).status,
        403,
      );
      assert.equal(
        (
          await DELETE(
            request(`/api/beaches/${id}`, "DELETE", undefined, otherCookie),
            context,
          )
        ).status,
        403,
      );
      assert.equal(
        (
          await PUT(
            request(
              `/api/beaches/${id}`,
              "PUT",
              { ...base, waterQuality: 4 },
              cookie,
            ),
            context,
          )
        ).status,
        200,
      );
      assert.equal(
        (await createBeach(request("/api/beaches", "POST", base))).status,
        401,
      );
      assert.equal(
        (
          await createBeach(
            request(
              "/api/beaches",
              "POST",
              base,
              cookie,
              "https://other.example",
            ),
          )
        ).status,
        403,
      );
      const mine = await list(
        request("/api/beaches?mine=true", "GET", undefined, cookie),
      );
      assert.equal(
        (await mine.json()).data.some((item) => item._id === id),
        true,
      );
      const theirs = await list(
        request("/api/beaches?mine=true", "GET", undefined, otherCookie),
      );
      assert.equal(
        (await theirs.json()).data.some((item) => item._id === id),
        false,
      );
      const legacy = await Beach.create({
        title: "Unowned integration beach",
        location: "Naxos, Greece",
      });
      legacyId = legacy.id;
      const legacyContext = { params: Promise.resolve({ id: legacyId }) };
      assert.equal(
        (
          await PUT(
            request(`/api/beaches/${legacyId}`, "PUT", base, cookie),
            legacyContext,
          )
        ).status,
        403,
      );
      assert.equal(
        (
          await DELETE(
            request(`/api/beaches/${legacyId}`, "DELETE", undefined, cookie),
            legacyContext,
          )
        ).status,
        403,
      );
    },
  );

  await t.test(
    "real review upserts, independent averages, favourites and verified moderation",
    async () => {
      const context = { params: Promise.resolve({ id }) };
      const submit = (values, session) =>
        review(
          request(`/api/beaches/${id}/reviews`, "PUT", values, session),
          context,
        );
      assert.equal(
        (
          await submit(
            {
              rating: 5,
              comment: "First visit",
              waterQuality: 5,
              sandQuality: 1,
            },
            cookie,
          )
        ).status,
        200,
      );
      assert.equal(
        (
          await submit(
            {
              rating: 2,
              comment: "Other visit",
              waterQuality: 2,
              sandQuality: 5,
            },
            otherCookie,
          )
        ).status,
        200,
      );
      const result = (
        await (
          await reviews(
            request(`/api/beaches/${id}/reviews`, "GET", undefined, cookie),
            context,
          )
        ).json()
      ).data;
      assert.equal(result.summary.waterAverage, 3.5);
      assert.equal(result.summary.surfaceMode, null);
      assert.equal(result.summary.ratingAverage, 3.5);
      assert.equal(result.total, 2);
      assert.equal(
        (
          await submit(
            { rating: 4, comment: "Updated", sandQuality: 5 },
            cookie,
          )
        ).status,
        200,
      );
      assert.equal(await Review.countDocuments({ beachId: id }), 2);
      assert.equal(
        (
          await favourite(
            request(`/api/beaches/${id}/favourite`, "PUT", undefined, cookie),
            context,
          )
        ).status,
        200,
      );
      await favourite(
        request(`/api/beaches/${id}/favourite`, "PUT", undefined, cookie),
        context,
      );
      assert.equal(await Favourite.countDocuments({ beachId: id }), 1);
      const target = result.reviews.find(
        (item) => item.userId !== result.mine.userId,
      );
      const reported = await report(
        request(
          "/api/reports",
          "POST",
          { targetType: "review", targetId: target._id, reason: "inaccurate" },
          cookie,
        ),
      );
      assert.equal(reported.status, 201);
      const reportId = (await reported.json()).data._id;
      const previous = process.env.ADMIN_EMAILS;
      process.env.ADMIN_EMAILS = email;
      try {
        assert.equal(
          (
            await moderate(
              request(
                "/api/moderation",
                "PATCH",
                { id: reportId, action: "hide" },
                cookie,
              ),
            )
          ).status,
          403,
        );
        await db
          .collection("user")
          .updateOne({ email }, { $set: { emailVerified: true } });
        assert.equal(
          (
            await moderate(
              request(
                "/api/moderation",
                "PATCH",
                { id: reportId, action: "hide" },
                cookie,
              ),
            )
          ).status,
          200,
        );
        assert.equal(
          (
            await (
              await reviews(
                request(`/api/beaches/${id}/reviews`, "GET", undefined, cookie),
                context,
              )
            ).json()
          ).data.total,
          1,
        );
        assert.equal(
          (
            await moderate(
              request(
                "/api/moderation",
                "PATCH",
                { id: reportId, action: "restore" },
                cookie,
              ),
            )
          ).status,
          200,
        );
        const photoReport = await report(
          request(
            "/api/reports",
            "POST",
            { targetType: "beach", targetId: id, reason: "photo" },
            cookie,
          ),
        );
        const photoReportId = (await photoReport.json()).data._id;
        const imageContext = {
          params: Promise.resolve({
            id: new URL(uploadedBeachUrl).pathname.split("/").at(-1),
          }),
        };
        assert.equal(
          (
            await moderate(
              request(
                "/api/moderation",
                "PATCH",
                { id: photoReportId, action: "hide" },
                cookie,
              ),
            )
          ).status,
          200,
        );
        assert.equal(
          (await imageGET(request(uploadedBeachUrl, "GET"), imageContext))
            .status,
          404,
        );
        assert.equal(
          (
            await moderate(
              request(
                "/api/moderation",
                "PATCH",
                { id: photoReportId, action: "restore" },
                cookie,
              ),
            )
          ).status,
          200,
        );
        assert.equal(
          (await imageGET(request(uploadedBeachUrl, "GET"), imageContext))
            .status,
          200,
        );
      } finally {
        if (previous === undefined) delete process.env.ADMIN_EMAILS;
        else process.env.ADMIN_EMAILS = previous;
      }
    },
  );

  await t.test(
    "password changes check the current password and invalidate other sessions",
    async () => {
      const second = await auth("/sign-in/email", "POST", { email, password });
      assert.equal(second.status, 200, second.data.message);
      secondCookie = second.cookie;
      const wrong = await auth(
        "/change-password",
        "POST",
        {
          currentPassword: newPassword,
          newPassword,
          revokeOtherSessions: true,
        },
        cookie,
      );
      assert.equal(wrong.status, 400);
      const changed = await auth(
        "/change-password",
        "POST",
        { currentPassword: password, newPassword, revokeOtherSessions: true },
        cookie,
      );
      assert.equal(changed.status, 200, changed.data.message);
      cookie = changed.cookie || cookie;
      assert.equal(
        (await auth("/get-session", "GET", undefined, secondCookie)).data,
        null,
      );
      assert.equal(
        (await auth("/sign-in/email", "POST", { email, password })).status,
        401,
      );
      const signedIn = await auth("/sign-in/email", "POST", {
        email,
        password: newPassword,
      });
      assert.equal(signedIn.status, 200, signedIn.data.message);
      cookie = signedIn.cookie;
    },
  );

  await t.test(
    "logout revokes the session and forged or revoked cookies do not permit writes",
    async () => {
      const context = { params: Promise.resolve({ id }) };
      assert.equal(
        (
          await DELETE(
            request(`/api/beaches/${id}`, "DELETE", undefined, cookie),
            context,
          )
        ).status,
        200,
      );
      assert.equal(await Review.countDocuments({ beachId: id }), 0);
      assert.equal(await Favourite.countDocuments({ beachId: id }), 0);
      assert.equal((await auth("/sign-out", "POST", {}, cookie)).status, 200);
      assert.equal(
        (await auth("/get-session", "GET", undefined, cookie)).data,
        null,
      );
      const base = { title: "Rejected beach", location: "Crete" };
      assert.equal(
        (await createBeach(request("/api/beaches", "POST", base, cookie)))
          .status,
        401,
      );
      assert.equal(
        (
          await createBeach(
            request(
              "/api/beaches",
              "POST",
              base,
              "better-auth.session_token=forged",
            ),
          )
        ).status,
        401,
      );
    },
  );

  await t.test(
    "sign-in rate limits remain effective when untrusted IP headers change",
    async () => {
      let response;
      for (let i = 0; i < 12; i++) {
        response = await auth(
          "/sign-in/email",
          "POST",
          { email, password },
          "",
          { "x-forwarded-for": `198.51.100.${i}` },
        );
        if (response.status === 429) break;
      }
      assert.equal(response.status, 429);
    },
  );
});
