import { readBody, success, withApiErrors } from "../../../lib/api.mjs";
import { requireUser } from "../../../lib/auth.mjs";
import { createReport } from "../../../lib/community.mjs";
import { rateLimitAction } from "../../../lib/rate-limit.mjs";

export const runtime = "nodejs";
export const POST = withApiErrors(async (request) => {
  const user = await requireUser(request);
  await rateLimitAction(user.id, "report", 10);
  return success(await createReport(await readBody(request), user), 201);
});
