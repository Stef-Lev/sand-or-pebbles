import { RequestError } from "./validation.mjs";
import { errorMessage, requestLocale, translate } from "./i18n.mjs";

export const success = (data, status = 200) =>
  Response.json(
    { result: "success", data },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(status === 429 && error.values?.retryAfter
          ? { "Retry-After": String(error.values.retryAfter) }
          : {}),
      },
    },
  );

export async function readBody(request) {
  try {
    return await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new RequestError("errors.invalidJSON");
    }
    throw error;
  }
}

export function withApiErrors(handler) {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (error) {
      let status = 500;
      const locale = requestLocale(args[0]?.headers);
      let code = "errors.generic";
      let message = translate(locale, code);
      if (error instanceof RequestError) {
        status = error.status;
        code = error.code;
        message = errorMessage(error, locale);
      } else if (error.code === 11000) {
        status = 409;
        code = "catalog.errors.duplicate";
        message = translate(locale, code);
      } else if (error.name === "ValidationError") {
        status = 400;
        code = "errors.validation";
        message = translate(locale, code);
      } else if (
        [
          "MongooseServerSelectionError",
          "MongoNetworkError",
          "MongoServerSelectionError",
        ].includes(error.name)
      ) {
        status = 503;
        code = "errors.databaseUnavailable";
        message = translate(locale, code);
      }
      if (status >= 500) console.error("API request failed:", error.name);
      return Response.json(
        {
          result: "error",
          type: error.name,
          code,
          values: error.values,
          message,
          status,
        },
        { status, headers: { "Cache-Control": "no-store" } },
      );
    }
  };
}
