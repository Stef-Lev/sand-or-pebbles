import assert from "node:assert/strict";
import { test } from "node:test";
import mongoose from "mongoose";
import { getAuth } from "../lib/auth.mjs";
import { demoAccount, isDemoMode } from "../lib/demo.mjs";
import {
  GET as authGET,
  POST as authPOST,
} from "../app/api/auth/[...all]/route.js";
import { GET as list, POST as create } from "../app/api/beaches/route.js";
import { GET as detail, PUT, DELETE } from "../app/api/beaches/[id]/route.js";
import sharp from "sharp";
import { POST as uploadImage } from "../app/api/images/route.js";
import { GET as imageGET } from "../app/api/images/[id]/route.js";
import { LOCALE_COOKIE, messages } from "../lib/i18n.mjs";

const origin = "http://localhost:3000";

function request(path, method = "GET", body, cookie = "", source = origin) {
  return new Request(new URL(path, origin), {
    method,
    headers: { origin: source, cookie, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function auth(path, method = "POST", body, cookie = "") {
  const req = request(`/api/auth${path}`, method, body, cookie);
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

const context = (id) => ({ params: Promise.resolve({ id }) });

test("development demo uses real authentication and temporary beach data without MongoDB", async (t) => {
  const keys = [
    "DEV_DEMO_MODE",
    "NODE_ENV",
    "BETTER_AUTH_URL",
    "BETTER_AUTH_SECRET",
    "MONGO_URL",
  ];
  const previous = Object.fromEntries(
    keys.map((key) => [key, process.env[key]]),
  );
  const cache = globalThis.sandOrPebblesAuth;
  const previousCache = { promise: cache.promise, mode: cache.mode };
  const previousDemo = globalThis.sandOrPebblesDemo;
  const connect = t.mock.method(mongoose, "connect", () => {
    throw new Error("Demo mode must never connect to MongoDB");
  });
  t.after(() => {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
    Object.assign(cache, previousCache);
    if (previousDemo === undefined) delete globalThis.sandOrPebblesDemo;
    else globalThis.sandOrPebblesDemo = previousDemo;
  });

  process.env.NODE_ENV = "development";
  delete process.env.DEV_DEMO_MODE;
  assert.equal(isDemoMode(), false);
  process.env.DEV_DEMO_MODE = "true";
  delete process.env.BETTER_AUTH_URL;
  delete process.env.BETTER_AUTH_SECRET;
  process.env.MONGO_URL = "mongodb://127.0.0.1:1/never_used";
  let cookie;
  let ownerId;
  let owned;
  let unowned;

  await t.test(
    "seeds fictional beaches and a hashed-password account with isolated cookies",
    async () => {
      const beaches = await list(request("/api/beaches"));
      assert.equal(beaches.status, 200);
      const data = (await beaches.json()).data;
      assert.equal(data.length, 3);
      assert.ok(data.every((beach) => beach.location.includes("Fictional")));
      assert.equal(
        (await (await list(request("/api/beaches"))).json()).data.length,
        3,
      );
      unowned = data.find((beach) => !beach.ownerId);
      const signed = await auth("/sign-in/email", "POST", {
        email: demoAccount.email,
        password: demoAccount.password,
      });
      assert.equal(signed.status, 200, signed.data.message);
      cookie = signed.cookie;
      ownerId = signed.data.user.id;
      assert.match(cookie, /sand-or-pebbles-demo\.session_token=/);
      assert.match(signed.headers.get("set-cookie"), /httponly/i);
      assert.equal(signed.data.user.password, undefined);
      assert.notEqual(
        globalThis.sandOrPebblesDemo.authData.account[0].password,
        demoAccount.password,
      );
      const mine = await list(
        request("/api/beaches?mine=true", "GET", undefined, cookie),
      );
      const myData = (await mine.json()).data;
      assert.equal(myData.length, 2);
      assert.ok(myData.every((beach) => beach.ownerId === ownerId));
      owned = myData[0];
    },
  );

  await t.test(
    "profiles and beach CRUD preserve validation, ownership and origin checks",
    async () => {
      const profile = await auth(
        "/update-user",
        "POST",
        {
          name: "Demo Tester",
          bio: "Temporary profile.",
        },
        cookie,
      );
      assert.equal(profile.status, 200, profile.data.message);
      const session = await auth("/get-session", "GET", undefined, cookie);
      assert.equal(session.data.user.name, "Demo Tester");
      assert.equal(session.data.user.bio, "Temporary profile.");
      assert.equal(
        (await auth("/update-user", "POST", { name: " " }, cookie)).status,
        400,
      );
      const body = {
        title: "Temporary beach",
        location: "Demo Greece",
        sandQuality: 5,
        waterQuality: 3,
      };
      assert.equal(
        (await create(request("/api/beaches", "POST", body))).status,
        401,
      );
      assert.equal(
        (
          await create(
            request(
              "/api/beaches",
              "POST",
              body,
              cookie,
              "https://other.example",
            ),
          )
        ).status,
        403,
      );
      assert.equal(
        (
          await create(
            request(
              "/api/beaches",
              "POST",
              { ...body, sandQuality: 7 },
              cookie,
            ),
          )
        ).status,
        400,
      );
      assert.equal(
        (
          await DELETE(
            request("/api/beaches", "DELETE", undefined, cookie),
            context(unowned._id),
          )
        ).status,
        403,
      );
      const other = await auth("/sign-up/email", "POST", {
        name: "Other Demo",
        email: "other-demo@example.test",
        password: demoAccount.password,
      });
      assert.equal(other.status, 200, other.data.message);
      assert.equal(
        (
          await PUT(
            request("/api/beaches", "PUT", body, other.cookie),
            context(owned._id),
          )
        ).status,
        403,
      );
      const created = await create(
        request(
          "/api/beaches",
          "POST",
          { ...body, ownerId: "attacker" },
          cookie,
        ),
      );
      assert.equal(created.status, 201);
      const beach = (await created.json()).data;
      assert.equal(beach.ownerId, ownerId);
      assert.match(beach._id, /^[a-f\d]{24}$/);
      const updated = await PUT(
        request(
          "/api/beaches",
          "PUT",
          { ...body, title: "Updated beach" },
          cookie,
        ),
        context(beach._id),
      );
      assert.equal((await updated.json()).data.title, "Updated beach");
      assert.equal(
        (await detail(request("/api/beaches"), context(beach._id))).status,
        200,
      );
      assert.equal(
        (
          await DELETE(
            request("/api/beaches", "DELETE", undefined, cookie),
            context(beach._id),
          )
        ).status,
        200,
      );
      assert.equal(
        (await detail(request("/api/beaches"), context(beach._id))).status,
        404,
      );
    },
  );

  await t.test(
    "gallery uploads work without MongoDB and profile images remain owner-private",
    async () => {
      const photo = await sharp({
        create: { width: 12, height: 8, channels: 3, background: "#63adf2" },
      })
        .png()
        .toBuffer();
      const uploadRequest = (purpose, credential = cookie, source = origin) => {
        const form = new FormData();
        form.set("purpose", purpose);
        form.set(
          "file",
          new File([photo], "mobile-gallery.png", { type: "image/png" }),
        );
        return new Request(`${origin}/api/images`, {
          method: "POST",
          body: form,
          headers: { cookie: credential, origin: source },
        });
      };
      assert.equal((await uploadImage(uploadRequest("beach", ""))).status, 401);
      assert.equal(
        (
          await uploadImage(
            uploadRequest("beach", cookie, "https://other.example"),
          )
        ).status,
        403,
      );
      const other = await auth("/sign-up/email", "POST", {
        name: "Image Viewer",
        email: "image-viewer@example.test",
        password: demoAccount.password,
      });
      assert.equal(other.status, 200);
      for (const purpose of ["beach", "profile"]) {
        const response = await uploadImage(uploadRequest(purpose));
        assert.equal(response.status, 201);
        const { data } = await response.json();
        assert.equal(data.url, `${origin}/api/images/${data.id}`);
        const ownerResponse = await imageGET(
          request(data.url, "GET", undefined, cookie),
          context(data.id),
        );
        assert.equal(ownerResponse.status, 200);
        assert.equal(ownerResponse.headers.get("content-type"), "image/webp");
        assert.match(ownerResponse.headers.get("cache-control"), /no-store/);
        assert.equal(
          (
            await sharp(
              Buffer.from(await ownerResponse.arrayBuffer()),
            ).metadata()
          ).width,
          12,
        );
        const guest = await imageGET(request(data.url), context(data.id));
        assert.equal(guest.status, purpose === "profile" ? 401 : 200);
        const stranger = await imageGET(
          request(data.url, "GET", undefined, other.cookie),
          context(data.id),
        );
        assert.equal(stranger.status, purpose === "profile" ? 403 : 200);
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
        } else {
          const beach = await create(
            request(
              "/api/beaches",
              "POST",
              {
                title: "Photo beach",
                location: "Demo Greece",
                imageUrl: data.url,
              },
              cookie,
            ),
          );
          assert.equal(beach.status, 201);
          assert.equal((await beach.json()).data.imageUrl, data.url);
        }
      }
      const failedLogin = await auth(
        "/sign-in/email",
        "POST",
        {
          email: demoAccount.email,
          password: "Wrong-password-1234",
        },
        `${LOCALE_COOKIE}=el`,
      );
      assert.equal(
        failedLogin.data.message,
        messages.el.authErrors.INVALID_EMAIL_OR_PASSWORD,
      );
      const badId = "507f1f77bcf86cd799439033";
      globalThis.sandOrPebblesDemo.images.set(badId, {
        purpose: "beach",
        data: Buffer.alloc(0),
        ownerId,
      });
      assert.equal(
        (await imageGET(request(`/api/images/${badId}`), context(badId)))
          .status,
        500,
      );
      globalThis.sandOrPebblesDemo.images.delete(badId);
      assert.equal(connect.mock.callCount(), 0);
    },
  );

  await t.test(
    "password changes and logout work without weakening session checks",
    async () => {
      const changed = await auth(
        "/change-password",
        "POST",
        {
          currentPassword: demoAccount.password,
          newPassword: "Changed-demo-pass-1234",
          revokeOtherSessions: true,
        },
        cookie,
      );
      assert.equal(changed.status, 200, changed.data.message);
      assert.equal(
        (
          await auth("/sign-in/email", "POST", {
            email: demoAccount.email,
            password: demoAccount.password,
          })
        ).status,
        401,
      );
      const signed = await auth("/sign-in/email", "POST", {
        email: demoAccount.email,
        password: "Changed-demo-pass-1234",
      });
      assert.equal(signed.status, 200, signed.data.message);
      assert.equal(
        (await auth("/sign-out", "POST", {}, signed.cookie)).status,
        200,
      );
      assert.equal(
        (await auth("/get-session", "GET", undefined, signed.cookie)).data,
        null,
      );
      assert.equal(
        (
          await create(
            request(
              "/api/beaches",
              "POST",
              {},
              "sand-or-pebbles-demo.session_token=forged",
            ),
          )
        ).status,
        401,
      );
      assert.equal(
        (
          await create(
            request(
              "/api/beaches",
              "POST",
              {},
              "better-auth.session_token=unit-test",
            ),
          )
        ).status,
        401,
      );
    },
  );

  await t.test(
    "production rejects even a cached demo; disabling it restores database requirements",
    async () => {
      process.env.NODE_ENV = "production";
      await assert.rejects(
        import("../next.config.mjs"),
        /DEV_DEMO_MODE is only allowed in development/,
      );
      await assert.rejects(
        getAuth(),
        /DEV_DEMO_MODE is only allowed in development/,
      );
      assert.equal((await list(request("/api/beaches"))).status, 503);
      assert.equal((await auth("/get-session", "GET")).status, 503);
      process.env.NODE_ENV = "development";
      process.env.DEV_DEMO_MODE = "false";
      delete process.env.MONGO_URL;
      await assert.rejects(getAuth(), /BETTER_AUTH_URL/);
      assert.equal((await list(request("/api/beaches"))).status, 503);
      assert.equal(connect.mock.calls.length, 0);
    },
  );
});
