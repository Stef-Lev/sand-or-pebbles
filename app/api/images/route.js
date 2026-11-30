import { getAppOrigin, requireUser } from "../../../lib/auth.mjs";
import { success, withApiErrors } from "../../../lib/api.mjs";
import { readImageUpload, storeImage } from "../../../lib/images.mjs";
import { rateLimitAction } from "../../../lib/rate-limit.mjs";

export const runtime = "nodejs";

export const POST = withApiErrors(async (request) => {
  const user = await requireUser(request);
  await rateLimitAction(user.id, "upload", 20);
  const upload = await readImageUpload(request);
  const id = await storeImage(upload, user.id);
  return success({ id, url: `${getAppOrigin()}/api/images/${id}` }, 201);
});
