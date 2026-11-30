import { success, withApiErrors } from "../../../../../lib/api.mjs";
import { requireUser } from "../../../../../lib/auth.mjs";
import {
  requirePublicBeach,
  isFavourite,
  setFavourite,
} from "../../../../../lib/community.mjs";
import { rateLimitAction } from "../../../../../lib/rate-limit.mjs";

export const runtime = "nodejs";
async function identity(request, context) {
  const user = await requireUser(request);
  const { id } = await context.params;
  await requirePublicBeach(id);
  return { user, id };
}
export const GET = withApiErrors(async (request, context) => {
  const { user, id } = await identity(request, context);
  return success({ saved: await isFavourite(id, user.id) });
});
export const PUT = withApiErrors(async (request, context) => {
  const { user, id } = await identity(request, context);
  await rateLimitAction(user.id, "favourite", 120);
  await setFavourite(id, user.id, true);
  return success({ saved: true });
});
export const DELETE = withApiErrors(async (request, context) => {
  const { user, id } = await identity(request, context);
  await rateLimitAction(user.id, "favourite", 120);
  await setFavourite(id, user.id, false);
  return success({ saved: false });
});
