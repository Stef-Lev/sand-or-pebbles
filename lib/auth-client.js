"use client";

import { createAuthClient } from "better-auth/react";
import { translate } from "./i18n.mjs";

export const authClient = createAuthClient();

export function requireAuthSuccess(result) {
  if (result.error) {
    const error = new Error(
      result.error.message || translate("en", "errors.generic"),
    );
    error.code = result.error.code;
    error.values = result.error.values;
    error.status = result.error.status;
    throw error;
  }
  return result.data;
}
