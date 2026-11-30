import { randomBytes } from "node:crypto";
import Beach from "./models/beach.mjs";
import Review from "./models/review.mjs";
import Favourite from "./models/favourite.mjs";
import Report from "./models/report.mjs";
import Image from "./models/image.mjs";
import { connectDB } from "./db.mjs";
import { getDemoState, isDemoMode, findDemoBeach } from "./demo.mjs";
import { RequestError, validateObjectId } from "./validation.mjs";
import { getAppOrigin } from "./auth.mjs";
import { clearUserRateLimits } from "./rate-limit.mjs";

import { reportReasons, summarizeReviews } from "./community-fields.mjs";
export { validateReview, summarizeReviews } from "./community-fields.mjs";

function demoCollection(name) {
  const state = getDemoState();
  state[name] ??= new Map();
  return state[name];
}

async function records(Model, name, filter = {}) {
  if (isDemoMode()) {
    return structuredClone(
      [...demoCollection(name).values()].filter((record) =>
        Object.entries(filter).every(
          ([key, value]) => String(record[key]) === String(value),
        ),
      ),
    );
  }
  await connectDB();
  return Model.find(filter).lean();
}

export async function attachCommunity(beaches) {
  if (!beaches.length) return [];
  const ids = beaches.map((b) => String(b._id));
  let reviews;
  if (isDemoMode()) reviews = await records(Review, "reviews");
  else {
    await connectDB();
    reviews = await Review.find({
      beachId: { $in: ids },
      hidden: { $ne: true },
    }).lean();
  }
  return beaches.map((beach) => ({
    ...beach,
    community: summarizeReviews(
      reviews.filter((r) => String(r.beachId) === String(beach._id)),
    ),
  }));
}

export async function requirePublicBeach(id) {
  validateObjectId(id);
  let beach;
  if (isDemoMode()) beach = findDemoBeach(id);
  else {
    await connectDB();
    beach = await Beach.findById(id).lean();
  }
  if (!beach || beach.hidden)
    throw new RequestError("errors.beachMissing", 404);
  return beach;
}

export async function listReviews(beachId) {
  return (await records(Review, "reviews", { beachId })).sort(
    (a, b) =>
      new Date(b.updatedAt) - new Date(a.updatedAt) ||
      String(b._id).localeCompare(String(a._id)),
  );
}

export async function saveReview(beachId, user, data) {
  if (isDemoMode()) {
    const collection = demoCollection("reviews");
    const previous = [...collection.values()].find(
      (r) => r.beachId === beachId && r.userId === user.id,
    );
    const now = new Date();
    const record = {
      _id: previous?._id ?? randomBytes(12).toString("hex"),
      beachId,
      userId: user.id,
      authorName: user.name,
      hidden: previous?.hidden ?? false,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
      ...data,
    };
    collection.set(record._id, record);
    return structuredClone(record);
  }
  await connectDB();
  await Review.init();
  return Review.findOneAndUpdate(
    { beachId, userId: user.id },
    {
      $set: { ...data, authorName: user.name },
      $setOnInsert: { hidden: false },
    },
    { upsert: true, returnDocument: "after", runValidators: true },
  ).lean();
}

export async function deleteReview(beachId, userId) {
  if (isDemoMode()) {
    const collection = demoCollection("reviews");
    const record = [...collection.values()].find(
      (r) => r.beachId === beachId && r.userId === userId,
    );
    if (!record) throw new RequestError("reviews.missing", 404);
    collection.delete(record._id);
    for (const [key, report] of demoCollection("reports")) {
      if (report.targetType === "review" && report.targetId === record._id)
        demoCollection("reports").delete(key);
    }
    return;
  }
  await connectDB();
  const review = await Review.findOneAndDelete({ beachId, userId });
  if (!review) throw new RequestError("reviews.missing", 404);
  await Report.deleteMany({ targetType: "review", targetId: review._id });
}

export async function isFavourite(beachId, userId) {
  return (
    (await records(Favourite, "favourites", { beachId, userId })).length > 0
  );
}

export async function setFavourite(beachId, userId, saved) {
  if (isDemoMode()) {
    const collection = demoCollection("favourites");
    const key = `${userId}:${beachId}`;
    if (saved) collection.set(key, { userId, beachId });
    else collection.delete(key);
    return;
  }
  await connectDB();
  if (saved) {
    await Favourite.init();
    await Favourite.updateOne(
      { beachId, userId },
      { $setOnInsert: { beachId, userId } },
      { upsert: true },
    );
  } else await Favourite.deleteOne({ beachId, userId });
}

export function isModerator(user) {
  if (!user) return false;
  if (
    isDemoMode() &&
    process.env.DEV_DEMO_ADMIN === "true" &&
    user.id === getDemoState().userId
  )
    return true;
  const emails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(
    user.emailVerified && emails.includes(user.email?.toLowerCase()),
  );
}

export function requireModerator(user) {
  if (!isModerator(user)) throw new RequestError("moderation.forbidden", 403);
}

export async function profileCommunity(user) {
  const favourites = await records(Favourite, "favourites", {
    userId: user.id,
  });
  let beaches;
  if (isDemoMode()) beaches = [...getDemoState().beaches.values()];
  else {
    await connectDB();
    beaches = await Beach.find({
      _id: { $in: favourites.map((f) => f.beachId) },
      hidden: { $ne: true },
    }).lean();
  }
  const ids = new Set(favourites.map((f) => String(f.beachId)));
  return {
    favourites: await attachCommunity(
      beaches.filter((b) => !b.hidden && ids.has(String(b._id))),
    ),
    reviews: await records(Review, "reviews", { userId: user.id }),
    moderator: isModerator(user),
  };
}

export async function createReport(body, user) {
  if (
    !body ||
    !["beach", "review"].includes(body.targetType) ||
    !reportReasons.includes(body.reason) ||
    typeof (body.details ?? "") !== "string" ||
    (body.details ?? "").length > 1000
  ) {
    throw new RequestError("moderation.invalidReport");
  }
  const targetId = validateObjectId(body.targetId, "moderation.invalidReport");
  if (body.targetType === "beach") await requirePublicBeach(targetId);
  else {
    const reviews = await records(Review, "reviews", { _id: targetId });
    if (!reviews.length || reviews[0].hidden)
      throw new RequestError("reviews.missing", 404);
    await requirePublicBeach(String(reviews[0].beachId));
  }
  const data = {
    targetId,
    targetType: body.targetType,
    userId: user.id,
    reason: body.reason,
    details: (body.details ?? "").trim(),
    status: "open",
  };
  if (isDemoMode()) {
    const collection = demoCollection("reports");
    const previous = [...collection.values()].find(
      (r) =>
        r.targetId === targetId &&
        r.targetType === body.targetType &&
        r.userId === user.id,
    );
    const record = {
      _id: previous?._id ?? randomBytes(12).toString("hex"),
      ...data,
      createdAt: new Date(),
    };
    collection.set(record._id, record);
    return record;
  }
  await connectDB();
  await Report.init();
  return Report.findOneAndUpdate(
    { targetId, targetType: body.targetType, userId: user.id },
    { $set: data },
    { upsert: true, returnDocument: "after", runValidators: true },
  ).lean();
}

export async function moderationQueue() {
  const reports = (await records(Report, "reports")).sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  );
  const queue = await Promise.all(
    reports.map(async (report) => {
      let target;
      if (isDemoMode())
        target =
          report.targetType === "beach"
            ? findDemoBeach(String(report.targetId))
            : demoCollection("reviews").get(String(report.targetId));
      else {
        const Model = report.targetType === "beach" ? Beach : Review;
        target = await Model.findById(report.targetId).lean();
      }
      return { ...report, target: target ?? null };
    }),
  );
  return queue.filter(
    (report) => report.status === "open" || report.target?.hidden,
  );
}

export async function resolveReport(id, action, user) {
  validateObjectId(id, "moderation.invalidReport");
  if (!["dismiss", "hide", "restore"].includes(action))
    throw new RequestError("moderation.invalidReport");
  const report = (await records(Report, "reports", { _id: id }))[0];
  if (!report) throw new RequestError("moderation.missing", 404);
  if (action !== "dismiss") {
    if (isDemoMode()) {
      const collection =
        report.targetType === "beach"
          ? getDemoState().beaches
          : demoCollection("reviews");
      const target = collection.get(String(report.targetId));
      if (!target) throw new RequestError("moderation.targetMissing", 404);
      collection.set(String(report.targetId), {
        ...target,
        hidden: action === "hide",
      });
      if (report.targetType === "beach")
        await moderateBeachImage(target, action === "hide");
    } else {
      const Model = report.targetType === "beach" ? Beach : Review;
      const target = await Model.findByIdAndUpdate(report.targetId, {
        $set: { hidden: action === "hide" },
      });
      if (!target) throw new RequestError("moderation.targetMissing", 404);
      if (report.targetType === "beach")
        await moderateBeachImage(target, action === "hide");
    }

    async function moderateBeachImage(beach, hidden) {
      if (!beach.imageUrl || !beach.ownerId) return;
      let url;
      try {
        url = new URL(beach.imageUrl);
      } catch {
        console.warn("Cannot moderate a malformed stored beach image URL");
        return;
      }
      const id = url.pathname.match(/^\/api\/images\/([a-f\d]{24})$/i)?.[1];
      if (!id || url.origin !== getAppOrigin()) return;
      if (isDemoMode()) {
        if (
          !hidden &&
          [...getDemoState().beaches.values()].some(
            (other) =>
              other._id !== beach._id &&
              other.hidden &&
              other.imageUrl === beach.imageUrl,
          )
        )
          return;
        const image = getDemoState().images.get(id);
        if (image?.ownerId === beach.ownerId && image.purpose === "beach")
          image.hidden = hidden;
      } else {
        if (
          !hidden &&
          (await Beach.exists({
            _id: { $ne: beach._id },
            hidden: true,
            imageUrl: beach.imageUrl,
          }))
        )
          return;
        await Image.updateOne(
          { _id: id, ownerId: beach.ownerId, purpose: "beach" },
          { $set: { hidden } },
        );
      }
    }
  }
  const update = {
    status: "resolved",
    resolvedBy: user.id,
    resolvedAt: new Date(),
  };
  if (isDemoMode()) demoCollection("reports").set(id, { ...report, ...update });
  else await Report.updateOne({ _id: id }, { $set: update });
}

export async function deleteBeachContent(beachId) {
  if (isDemoMode()) {
    const reviewIds = new Set();
    for (const [id, review] of demoCollection("reviews")) {
      if (review.beachId === beachId) {
        reviewIds.add(id);
        demoCollection("reviews").delete(id);
      }
    }
    for (const [id, favourite] of demoCollection("favourites"))
      if (favourite.beachId === beachId)
        demoCollection("favourites").delete(id);
    for (const [id, report] of demoCollection("reports")) {
      if (
        (report.targetType === "beach" &&
          String(report.targetId) === beachId) ||
        (report.targetType === "review" &&
          reviewIds.has(String(report.targetId)))
      )
        demoCollection("reports").delete(id);
    }
    return;
  }
  await connectDB();
  const reviews = await Review.find({ beachId }).lean();
  await Promise.all([
    Review.deleteMany({ beachId }),
    Favourite.deleteMany({ beachId }),
    Report.deleteMany({
      $or: [
        { targetType: "beach", targetId: beachId },
        { targetType: "review", targetId: { $in: reviews.map((r) => r._id) } },
      ],
    }),
  ]);
}

export async function exportUserContent(userId) {
  let beaches;
  if (isDemoMode())
    beaches = [...getDemoState().beaches.values()].filter(
      (b) => b.ownerId === userId,
    );
  else {
    await connectDB();
    beaches = await Beach.find({ ownerId: userId }).lean();
  }
  return {
    beaches,
    reviews: await records(Review, "reviews", { userId }),
    favourites: await records(Favourite, "favourites", { userId }),
    reports: await records(Report, "reports", { userId }),
  };
}

export async function deleteUserContent(userId) {
  const data = await exportUserContent(userId);
  for (const beach of data.beaches) await deleteBeachContent(String(beach._id));
  if (isDemoMode()) {
    for (const [id, beach] of getDemoState().beaches)
      if (beach.ownerId === userId) getDemoState().beaches.delete(id);
    for (const name of ["reviews", "favourites", "reports"]) {
      const reviewIds = new Set(
        data.reviews.map((review) => String(review._id)),
      );
      for (const [id, record] of demoCollection(name)) {
        if (
          record.userId === userId ||
          (name === "reports" &&
            record.targetType === "review" &&
            reviewIds.has(String(record.targetId)))
        ) {
          demoCollection(name).delete(id);
        }
      }
    }
    for (const [id, image] of getDemoState().images)
      if (image.ownerId === userId) getDemoState().images.delete(id);
  } else {
    await connectDB();
    await Promise.all([
      Beach.deleteMany({ ownerId: userId }),
      Review.deleteMany({ userId }),
      Favourite.deleteMany({ userId }),
      Report.deleteMany({ userId }),
      Report.deleteMany({
        targetType: "review",
        targetId: { $in: data.reviews.map((r) => r._id) },
      }),
      Image.deleteMany({ ownerId: userId }),
    ]);
  }
  await clearUserRateLimits(userId);
}
