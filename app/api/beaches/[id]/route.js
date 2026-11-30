import Beach from "../../../../lib/models/beach.mjs";
import { connectDB } from "../../../../lib/db.mjs";
import { readBody, success, withApiErrors } from "../../../../lib/api.mjs";
import {
  RequestError,
  validateBeach,
  validateBeachId,
} from "../../../../lib/validation.mjs";
import {
  getAuth,
  requireUser,
  requireBeachOwner,
} from "../../../../lib/auth.mjs";
import {
  deleteDemoBeach,
  findDemoBeach,
  isDemoMode,
  listDemoBeaches,
  updateDemoBeach,
} from "../../../../lib/demo.mjs";
import { requestLocale } from "../../../../lib/i18n.mjs";
import {
  attachCommunity,
  deleteBeachContent,
} from "../../../../lib/community.mjs";
import { findDuplicateBeach } from "../../../../lib/catalog.mjs";

export const runtime = "nodejs";

async function getId(context) {
  const { id } = await context.params;
  return validateBeachId(id);
}

function requireBeach(beach) {
  if (!beach) throw new RequestError("errors.beachMissing", 404);
  return beach;
}

export const GET = withApiErrors(async (request, context) => {
  const id = await getId(context);
  if (isDemoMode()) {
    await getAuth(requestLocale(request?.headers));
    const beach = requireBeach(findDemoBeach(id));
    if (beach.hidden) throw new RequestError("errors.beachMissing", 404);
    return success((await attachCommunity([beach]))[0]);
  }
  await connectDB();
  const beach = requireBeach(await Beach.findById(id).lean());
  if (beach.hidden) throw new RequestError("errors.beachMissing", 404);
  return success((await attachCommunity([beach]))[0]);
});

export const PUT = withApiErrors(async (request, context) => {
  const user = await requireUser(request);
  const id = await getId(context);
  const data = validateBeach(await readBody(request));
  if (isDemoMode()) {
    requireBeachOwner(requireBeach(findDemoBeach(id)), user);
    if (findDuplicateBeach(listDemoBeaches(), data, id)) {
      throw new RequestError("catalog.errors.duplicate", 409);
    }
    return success(requireBeach(updateDemoBeach(id, data, user.id)));
  }
  await connectDB();
  requireBeachOwner(requireBeach(await Beach.findById(id).lean()), user);
  return success(
    requireBeach(
      await Beach.findOneAndUpdate(
        { _id: id, ownerId: user.id },
        { $set: data },
        {
          returnDocument: "after",
          runValidators: true,
        },
      ).lean(),
    ),
  );
});

export const DELETE = withApiErrors(async (request, context) => {
  const user = await requireUser(request);
  const id = await getId(context);
  if (isDemoMode()) {
    requireBeachOwner(requireBeach(findDemoBeach(id)), user);
    requireBeach(deleteDemoBeach(id, user.id));
    await deleteBeachContent(id);
    return success("DELETED BEACH");
  }
  await connectDB();
  requireBeachOwner(requireBeach(await Beach.findById(id).lean()), user);
  requireBeach(await Beach.findOneAndDelete({ _id: id, ownerId: user.id }));
  await deleteBeachContent(id);
  return success("DELETED BEACH");
});
