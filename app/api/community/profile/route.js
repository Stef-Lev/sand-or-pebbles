import { success, withApiErrors } from "../../../../lib/api.mjs";
import { requireUser } from "../../../../lib/auth.mjs";
import { profileCommunity } from "../../../../lib/community.mjs";

export const runtime = "nodejs";
export const GET = withApiErrors(async (request) =>
  success(await profileCommunity(await requireUser(request))),
);
