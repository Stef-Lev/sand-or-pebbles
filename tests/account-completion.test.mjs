import assert from "node:assert/strict";
import { createServer } from "node:net";
import { test } from "node:test";
import {
  GET as authGET,
  POST as authPOST,
} from "../app/api/auth/[...all]/route.js";
import { GET as exportAccount } from "../app/api/account/export/route.js";
import { getAuth } from "../lib/auth.mjs";
import { createDemoBeach, getDemoState } from "../lib/demo.mjs";

const origin = "http://localhost:3000";
const password = "long-password-123";
const newPassword = "another-password-123";

function request(path, method = "POST", body, cookie = "") {
  return new Request(new URL(path, origin), {
    method,
    headers: { "content-type": "application/json", origin, cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function auth(path, body, cookie = "") {
  return authPOST(request(`/api/auth${path}`, "POST", body, cookie));
}

function mailServer(messages) {
  return createServer((socket) => {
    socket.setEncoding("utf8");
    socket.write("220 localhost ESMTP\r\n");
    let buffer = "";
    let data = null;
    socket.on("data", (chunk) => {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf("\r\n")) !== -1) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (data !== null) {
          if (line === ".") {
            messages.push(
              data.join("\n").replace(/=\n/g, "").replace(/=3D/g, "="),
            );
            data = null;
            socket.write("250 queued\r\n");
          } else data.push(line);
        } else if (/^EHLO/i.test(line)) socket.write("250 localhost\r\n");
        else if (/^DATA/i.test(line)) {
          data = [];
          socket.write("354 send message\r\n");
        } else if (/^QUIT/i.test(line)) socket.end("221 bye\r\n");
        else socket.write("250 ok\r\n");
      }
    });
  });
}

test("mail, recovery, export and password-confirmed native deletion", async (t) => {
  process.env.NODE_ENV = "development";
  process.env.DEV_DEMO_MODE = "true";
  process.env.BETTER_AUTH_URL = origin;
  for (const key of [
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_SECURE",
    "SMTP_USER",
    "SMTP_PASSWORD",
    "SMTP_FROM",
  ])
    delete process.env[key];
  const email = "account-completion@example.test";
  const signup = await auth("/sign-up/email", {
    name: "Account Test",
    email,
    password,
  });
  assert.equal(signup.status, 200);
  const cookie = signup.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const user = (await signup.json()).user;
  assert.equal(user.emailVerified, false);

  for (const [path, body] of [
    ["/request-password-reset", { email: "missing@example.test" }],
    ["/send-verification-email", { email }],
  ]) {
    const response = await auth(path, body, cookie);
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, "account.mailUnavailable");
  }

  const messages = [];
  const server = mailServer(messages);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  Object.assign(process.env, {
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String(server.address().port),
    SMTP_SECURE: "false",
    SMTP_FROM: "test@example.test",
  });

  let response = await auth(
    "/send-verification-email",
    { email, callbackURL: "/beaches" },
    cookie,
  );
  assert.equal(response.status, 200, await response.text());
  const verification = messages[0].match(
    /http:\/\/localhost:3000\/api\/auth\/verify-email\?[^\s]+/,
  )[0];
  assert.equal(
    new URL(verification).searchParams.get("callbackURL"),
    `${origin}/profile`,
  );
  response = await authGET(request(verification, "GET", undefined, cookie));
  assert.equal(response.status, 302);
  assert.equal(new URL(response.headers.get("location")).pathname, "/profile");
  response = await authGET(
    request("/api/auth/get-session", "GET", undefined, cookie),
  );
  assert.equal((await response.json()).user.emailVerified, true);

  response = await auth("/request-password-reset", {
    email: "missing@example.test",
  });
  assert.equal(response.status, 200);
  assert.equal(messages.length, 1);
  response = await auth("/request-password-reset", {
    email,
    redirectTo: "https://outside.example/reset",
  });
  assert.equal(response.status, 403);
  assert.equal(messages.length, 1);
  response = await auth("/request-password-reset", {
    email,
    redirectTo: "/beaches",
  });
  assert.equal(response.status, 200, await response.text());
  const reset = messages[1].match(
    /http:\/\/localhost:3000\/reset-password\?[^\s]+/,
  )[0];
  const token = new URL(reset).searchParams.get("token");
  assert.ok(token);
  response = await auth("/reset-password", { token, newPassword });
  assert.equal(response.status, 200, await response.text());
  response = await authGET(
    request("/api/auth/get-session", "GET", undefined, cookie),
  );
  assert.equal(await response.json(), null);
  assert.equal(
    (await auth("/reset-password", { token, newPassword })).status,
    400,
  );
  const smtpPort = process.env.SMTP_PORT;
  process.env.SMTP_PORT = "1";
  response = await auth("/request-password-reset", { email });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "account.mailUnavailable");
  process.env.SMTP_PORT = smtpPort;
  response = await auth("/sign-in/email", { email, password: newPassword });
  assert.equal(response.status, 200, await response.text());
  const newCookie = response.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");

  const state = getDemoState();
  const beach = createDemoBeach({ title: "Test", location: "Test" }, user.id);
  state.reviews = new Map([
    ["review", { _id: "review", userId: user.id, beachId: beach._id }],
  ]);
  state.favourites = new Map([
    ["favourite", { _id: "favourite", userId: user.id, beachId: beach._id }],
  ]);
  state.reports = new Map([
    [
      "report",
      {
        _id: "report",
        userId: user.id,
        targetType: "beach",
        targetId: beach._id,
      },
    ],
  ]);
  state.images.set("owned-image", { ownerId: user.id });
  const unauthorized = await exportAccount(
    request("/api/account/export", "GET"),
  );
  assert.equal(unauthorized.status, 401);
  const exported = await exportAccount(
    request("/api/account/export", "GET", undefined, newCookie),
  );
  assert.equal(exported.status, 200);
  assert.equal(exported.headers.get("cache-control"), "no-store");
  const json = await exported.json();
  assert.equal(json.user.email, email);
  assert.equal(JSON.stringify(json).includes(newPassword), false);
  assert.equal(json.user.password, undefined);
  assert.equal(
    json.beaches.some((item) => item._id === beach._id),
    true,
  );
  assert.equal(json.reviews.length, 1);
  assert.equal(json.favourites.length, 1);
  assert.equal(json.reports.length, 1);
  const before = state.authData.user.length;
  response = await auth("/delete-user", {}, newCookie);
  assert.equal(response.status, 400);
  const nativeAuth = await getAuth();
  await assert.rejects(
    nativeAuth.api.deleteUser({
      body: {},
      headers: new Headers({ cookie: newCookie, origin }),
    }),
  );
  response = await auth(
    "/delete-user",
    { password: "wrong-password" },
    newCookie,
  );
  assert.equal(response.status, 400);
  assert.equal(state.authData.user.length, before);
  assert.equal(state.beaches.has(beach._id), true);
  assert.equal(state.reviews.has("review"), true);
  assert.equal(state.images.has("owned-image"), true);
  response = await auth("/delete-user", { password: newPassword }, newCookie);
  assert.equal(response.status, 200, await response.text());
  assert.equal(state.authData.user.length, before - 1);
  assert.equal(state.beaches.has(beach._id), false);
  assert.equal(state.reviews.has("review"), false);
  assert.equal(state.favourites.has("favourite"), false);
  assert.equal(state.reports.has("report"), false);
  assert.equal(state.images.has("owned-image"), false);
});
