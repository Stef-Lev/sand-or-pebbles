import { RequestError } from "./validation.mjs";

export const reportReasons = [
  "spam",
  "inaccurate",
  "offensive",
  "duplicate",
  "photo",
];

export function validateReview(body) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new RequestError("reviews.invalid");
  const data = {};
  for (const [field, max, required] of [
    ["rating", 5, true],
    ["waterQuality", 5, false],
    ["sandQuality", 6, false],
  ]) {
    const value = body[field];
    if (!required && value == null) data[field] = null;
    else if (!Number.isInteger(value) || value < 1 || value > max)
      throw new RequestError("reviews.scale", 400, { max });
    else data[field] = value;
  }
  if (
    typeof body.comment !== "string" ||
    !body.comment.trim() ||
    body.comment.trim().length > 2000
  ) {
    throw new RequestError("reviews.commentLength");
  }
  data.comment = body.comment.trim();
  const date = body.visitDate ?? "";
  if (
    typeof date !== "string" ||
    (date &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date ||
        date > new Date().toISOString().slice(0, 10)))
  )
    throw new RequestError("reviews.visitDateInvalid");
  data.visitDate = date;
  return data;
}

export function summarizeReviews(reviews) {
  const visible = reviews.filter((review) => !review.hidden);
  const average = (field, max) => {
    const values = visible
      .map((r) => r[field])
      .filter((v) => Number.isInteger(v) && v >= 1 && v <= max);
    return {
      value: values.length
        ? values.reduce((sum, v) => sum + v, 0) / values.length
        : null,
      count: values.length,
    };
  };
  const stars = average("rating", 5);
  const water = average("waterQuality", 5);
  const sand = average("sandQuality", 6);
  const surfaceVotes = Array.from(
    { length: 6 },
    (_, i) => visible.filter((r) => r.sandQuality === i + 1).length,
  );
  const maximum = Math.max(...surfaceVotes);
  const modes = surfaceVotes.flatMap((count, i) =>
    count === maximum && maximum > 0 ? [i + 1] : [],
  );
  return {
    ratingAverage: stars.value,
    ratingCount: stars.count,
    waterAverage: water.value,
    waterCount: water.count,
    surfaceAverage: sand.value,
    surfaceCount: sand.count,
    surfaceMode: modes.length === 1 ? modes[0] : null,
    surfaceVotes,
  };
}
