import { requireUser } from "../../../../lib/auth.mjs";
import { withApiErrors } from "../../../../lib/api.mjs";
import { findImage } from "../../../../lib/images.mjs";
import { RequestError, validateObjectId } from "../../../../lib/validation.mjs";

export const runtime = "nodejs";

export const GET = withApiErrors(async (request, context) => {
  const { id } = await context.params;
  validateObjectId(id, "errors.imageId");
  const image = await findImage(id);
  if (!image || image.hidden)
    throw new RequestError("errors.imageMissing", 404);
  if (
    !["beach", "profile"].includes(image.purpose) ||
    !Buffer.isBuffer(image.data) ||
    !image.data.length
  ) {
    throw new RequestError("errors.imageStorage", 500);
  }
  const privateImage = image.purpose === "profile";
  if (privateImage) {
    const user = await requireUser(request);
    if (image.ownerId !== user.id)
      throw new RequestError("errors.privateImage", 403);
  }
  return new Response(image.data, {
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
      "Cache-Control": privateImage ? "private, no-store" : "no-store",
      ...(privateImage ? { Vary: "Cookie" } : {}),
    },
  });
});
