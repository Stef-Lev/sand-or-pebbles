import assert from "node:assert/strict";
import { test } from "node:test";
import {
  messages,
  LOCALE_COOKIE,
  requestLocale,
  translate,
  errorMessage,
} from "../lib/i18n.mjs";
import { RequestError, validateBeach } from "../lib/validation.mjs";
import { withApiErrors } from "../lib/api.mjs";
import { getSurface, getWaterLabel } from "../lib/beach-data.mjs";

function flatten(value, prefix = "", result = {}) {
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof item === "string") result[path] = item;
    else flatten(item, path, result);
  }
  return result;
}

test("English and Greek catalogs have matching keys, parameters and rich-text tags", () => {
  const en = flatten(messages.en);
  const el = flatten(messages.el);
  assert.deepEqual(Object.keys(el).sort(), Object.keys(en).sort());
  for (const key of Object.keys(en)) {
    assert.ok(el[key].trim(), key);
    const tokens = (text) => (text.match(/\{\w+\}|<\/?\w+>/g) || []).sort();
    assert.deepEqual(tokens(el[key]), tokens(en[key]), key);
  }
});

test("the locale cookie selects Greek without changing URLs and unsupported values use English", () => {
  assert.equal(
    requestLocale(
      new Headers({ cookie: `other=x; ${LOCALE_COOKIE}=el; another=y` }),
    ),
    "el",
  );
  assert.equal(
    requestLocale(new Headers({ cookie: `${LOCALE_COOKIE}=gr` })),
    "en",
  );
  assert.equal(requestLocale(new Headers()), "en");
  assert.notEqual(getSurface(1, "el").label, getSurface(1, "en").label);
  assert.notEqual(getWaterLabel(5, "el"), getWaterLabel(5, "en"));
});

test("validation and account errors retranslate from semantic codes, including field names", async () => {
  let error;
  try {
    validateBeach({ title: "Test", location: "Crete", waterQuality: 6 });
  } catch (caught) {
    error = caught;
  }
  assert.equal(error.code, "errors.scale");
  assert.equal(
    errorMessage(error, "el"),
    translate("el", "errors.scale", { field: "waterQuality", max: 5 }),
  );
  assert.notEqual(errorMessage(error, "en"), errorMessage(error, "el"));
  assert.equal(
    errorMessage({ code: "INVALID_EMAIL_OR_PASSWORD" }, "el"),
    messages.el.authErrors.INVALID_EMAIL_OR_PASSWORD,
  );
  const handler = withApiErrors(async () => {
    throw new RequestError("errors.uploadSize", 413, { max: 4 });
  });
  const response = await handler(
    new Request("http://localhost/api/images", {
      headers: { cookie: `${LOCALE_COOKIE}=el` },
    }),
  );
  const body = await response.json();
  assert.equal(response.status, 413);
  assert.equal(body.code, "errors.uploadSize");
  assert.deepEqual(body.values, { max: 4 });
  assert.equal(body.message, translate("el", body.code, body.values));
  assert.equal(response.headers.get("cache-control"), "no-store");
});
