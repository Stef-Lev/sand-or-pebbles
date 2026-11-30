import { translate } from "./i18n.mjs";

export async function jsonRequest(url, options = {}) {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(url, {
    ...options,
    headers,
  });
  const payload = await response.json();
  if (!response.ok || payload.result !== "success") {
    const error = new Error(
      payload.message ||
        translate("en", "errors.requestFailed", { status: response.status }),
    );
    error.code = payload.code || "errors.requestFailed";
    error.values = payload.values || { status: response.status };
    error.status = response.status;
    throw error;
  }
  return payload.data;
}
export function apiRequest(path, options) {
  return jsonRequest(`/api/beaches${path}`, options);
}
