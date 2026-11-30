import Beach from "../../../lib/models/beach.mjs";
import { connectDB } from "../../../lib/db.mjs";
import { readBody, success, withApiErrors } from "../../../lib/api.mjs";
import { RequestError, validateBeach } from "../../../lib/validation.mjs";
import { catalogResponse, findDuplicateBeach } from "../../../lib/catalog.mjs";
import { attachCommunity } from "../../../lib/community.mjs";
import { getAuth, requireUser } from "../../../lib/auth.mjs";
import {
  createDemoBeach,
  isDemoMode,
  listDemoBeaches,
} from "../../../lib/demo.mjs";
import { requestLocale } from "../../../lib/i18n.mjs";

export const runtime = "nodejs";

export const GET = withApiErrors(async (request) => {
  const params = new URL(request.url).searchParams;
  const user =
    params.get("mine") === "true" ? await requireUser(request) : null;
  if (isDemoMode()) {
    await getAuth(requestLocale(request.headers));
    return success(
      catalogResponse(await attachCommunity(listDemoBeaches(user?.id)), params),
    );
  }
  await connectDB();
  const beaches = await Beach.find({
    hidden: { $ne: true },
    ...(user ? { ownerId: user.id } : {}),
  }).lean();
  return success(catalogResponse(await attachCommunity(beaches), params));
});

export const POST = withApiErrors(async (request) => {
  const user = await requireUser(request);
  const data = validateBeach(await readBody(request));
  if (isDemoMode()) {
    if (findDuplicateBeach(listDemoBeaches(), data)) {
      throw new RequestError("catalog.errors.duplicate", 409);
    }
    return success(createDemoBeach(data, user.id), 201);
  }
  await connectDB();
  try {
    const beach = await Beach.create({ ...data, ownerId: user.id });
    const result =
      typeof beach.toObject === "function" ? beach.toObject() : beach;
    delete result.catalogKey;
    return success(result, 201);
  } catch (error) {
    if (error.code === 11000)
      throw new RequestError("catalog.errors.duplicate", 409);
    throw error;
  }
});
