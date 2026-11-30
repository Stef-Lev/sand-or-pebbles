import { success, readBody, withApiErrors } from "../../../../../lib/api.mjs";
import { getSession, requireUser } from "../../../../../lib/auth.mjs";
import {
  requirePublicBeach,
  listReviews,
  saveReview,
  validateReview,
  summarizeReviews,
  deleteReview,
} from "../../../../../lib/community.mjs";
import { RequestError } from "../../../../../lib/validation.mjs";
import { rateLimitAction } from "../../../../../lib/rate-limit.mjs";

export const runtime = "nodejs";
const beachId = async (context) => (await context.params).id;

export const GET = withApiErrors(async (request, context) => {
  const id = await beachId(context);
  await requirePublicBeach(id);
  const session = await getSession(request);
  const reviews = await listReviews(id);
  const page = Number(new URL(request.url).searchParams.get("page") ?? "1");
  if (!Number.isInteger(page) || page < 1 || page > 10000)
    throw new RequestError("reviews.invalidPage");
  const visible = reviews.filter((review) => !review.hidden);
  return success({
    reviews: visible.slice((page - 1) * 20, page * 20),
    total: visible.length,
    mine: reviews.find((review) => review.userId === session?.user.id) ?? null,
    summary: summarizeReviews(reviews),
  });
});
export const PUT = withApiErrors(async (request, context) => {
  const user = await requireUser(request);
  const id = await beachId(context);
  await requirePublicBeach(id);
  const data = validateReview(await readBody(request));
  await rateLimitAction(user.id, "review", 30);
  return success(await saveReview(id, user, data));
});
export const DELETE = withApiErrors(async (request, context) => {
  const user = await requireUser(request);
  const id = await beachId(context);
  await requirePublicBeach(id);
  await deleteReview(id, user.id);
  return success({ deleted: true });
});
