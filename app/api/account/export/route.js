import { requireUser } from "../../../../lib/auth.mjs";
import { withApiErrors } from "../../../../lib/api.mjs";

export const runtime = "nodejs";

export const GET = withApiErrors(async (request) => {
  const user = await requireUser(request);
  const { exportUserContent } = await import("../../../../lib/community.mjs");
  const content = await exportUserContent(user.id);
  const { id, name, email, emailVerified, image, bio, createdAt, updatedAt } =
    user;
  return Response.json(
    {
      ...content,
      user: {
        id,
        name,
        email,
        emailVerified,
        image,
        bio,
        createdAt,
        updatedAt,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition":
          'attachment; filename="sand-or-pebbles-account.json"',
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
});
