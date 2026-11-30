import { readBody, success, withApiErrors } from "../../../lib/api.mjs";
import { requireUser } from "../../../lib/auth.mjs";
import {
  requireModerator,
  moderationQueue,
  resolveReport,
} from "../../../lib/community.mjs";

export const runtime = "nodejs";
export const GET = withApiErrors(async (request) => {
  requireModerator(await requireUser(request));
  return success(await moderationQueue());
});
export const PATCH = withApiErrors(async (request) => {
  const user = await requireUser(request);
  requireModerator(user);
  const body = await readBody(request);
  await resolveReport(body?.id, body?.action, user);
  return success({ resolved: true });
});
