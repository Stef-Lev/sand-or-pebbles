import { getAuth } from "../../../../lib/auth.mjs";
import { withApiErrors } from "../../../../lib/api.mjs";
import { errorMessage, requestLocale } from "../../../../lib/i18n.mjs";

export const runtime = "nodejs";

const handler = withApiErrors(async (request) => {
  const auth = await getAuth(requestLocale(request.headers));
  const response = await auth.handler(request);
  response.headers.set("Cache-Control", "no-store");
  if (
    response.status >= 400 &&
    response.headers.get("content-type")?.includes("application/json")
  ) {
    const payload = await response.json();
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    return Response.json(
      {
        ...payload,
        message: errorMessage(
          { ...payload, status: response.status },
          requestLocale(request.headers),
        ),
      },
      { status: response.status, headers },
    );
  }
  return response;
});

export const GET = handler;
export const POST = handler;
