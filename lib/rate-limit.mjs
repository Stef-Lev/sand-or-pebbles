import mongoose from "mongoose";
import { connectDB } from "./db.mjs";
import { isDemoMode, getDemoState } from "./demo.mjs";
import { RequestError } from "./validation.mjs";

const schema = new mongoose.Schema({
  _id: String,
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true },
});
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
const Bucket =
  mongoose.models.ActionBucket || mongoose.model("ActionBucket", schema);

export async function rateLimitAction(
  userId,
  action,
  maximum,
  windowSeconds = 3600,
) {
  const now = Date.now();
  const window = windowSeconds * 1000;
  const expiresAt = new Date((Math.floor(now / window) + 1) * window);
  const id = `${userId}:${action}:${Math.floor(now / window)}`;
  let count;
  if (isDemoMode()) {
    const state = getDemoState();
    state.actions ??= new Map();
    for (const [key, bucket] of state.actions)
      if (bucket.expiresAt <= now) state.actions.delete(key);
    count = (state.actions.get(id)?.count ?? 0) + 1;
    state.actions.set(id, { count, expiresAt: expiresAt.getTime() });
  } else {
    await connectDB();
    await Bucket.init();
    const bucket = await Bucket.findOneAndUpdate(
      { _id: id },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      { upsert: true, returnDocument: "after" },
    ).lean();
    count = bucket.count;
  }

  if (count > maximum)
    throw new RequestError("moderation.throttled", 429, {
      retryAfter: Math.max(1, Math.ceil((expiresAt.getTime() - now) / 1000)),
    });
}

export async function clearUserRateLimits(userId) {
  if (isDemoMode()) {
    const actions = getDemoState().actions;
    if (actions)
      for (const key of actions.keys())
        if (key.startsWith(`${userId}:`)) actions.delete(key);
  } else {
    await connectDB();
    const escapedId = userId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await Bucket.deleteMany({ _id: { $regex: `^${escapedId}:` } });
  }
}
