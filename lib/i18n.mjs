import en from "../messages/en.json" with { type: "json" };
import gr from "../messages/gr.json" with { type: "json" };

export const LOCALE_COOKIE = "sand-or-pebbles-locale";
export const locales = ["en", "el"];
export const messages = { en, el: gr };

export function resolveLocale(value) {
  return locales.includes(value) ? value : "en";
}

export function requestLocale(headers) {
  const value = headers
    ?.get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${LOCALE_COOKIE}=`))
    ?.slice(LOCALE_COOKIE.length + 1);
  return resolveLocale(value);
}

function lookup(locale, key) {
  return key
    .split(".")
    .reduce((value, part) => value?.[part], messages[resolveLocale(locale)]);
}

export function translate(locale, key, values = {}) {
  const text = lookup(locale, key);
  if (typeof text !== "string") throw new Error(`Missing translation: ${key}`);
  const params = { ...values };
  if (
    typeof params.field === "string" &&
    lookup(locale, `fields.${params.field}`)
  ) {
    params.field = lookup(locale, `fields.${params.field}`);
  }
  return text.replace(/\{(\w+)\}/g, (token, name) => {
    if (params[name] === undefined)
      throw new Error(`Missing translation value: ${key}.${name}`);
    return String(params[name]);
  });
}

const englishKeys = new Map();
function indexMessages(value, prefix = "") {
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof item === "string") englishKeys.set(item, path);
    else indexMessages(item, path);
  }
}
indexMessages(en);

export function errorMessage(error, locale) {
  const key = typeof error?.code === "string" ? error.code : null;
  if (key && typeof lookup(locale, key) === "string") {
    return translate(locale, key, error.values);
  }
  if (key && typeof lookup(locale, `authErrors.${key}`) === "string") {
    return translate(locale, `authErrors.${key}`);
  }
  if (error?.status === 429)
    return translate(locale, "authErrors.TOO_MANY_REQUESTS");
  if (error?.status >= 500) return translate(locale, "errors.generic");
  if (error?.name === "TypeError") return translate(locale, "errors.network");
  if (error?.name === "SyntaxError")
    return translate(locale, "errors.unexpectedResponse");
  const text = typeof error === "string" ? error : error?.message;
  const known = englishKeys.get(text);
  return known
    ? translate(locale, known)
    : text || translate(locale, "errors.generic");
}
