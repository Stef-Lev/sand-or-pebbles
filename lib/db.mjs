import mongoose from "mongoose";
import { RequestError } from "./validation.mjs";

const cache = (globalThis.sandOrPebblesDb ??= { promise: null });

export async function connectDB() {
  if (!process.env.MONGO_URL) {
    throw new RequestError("errors.databaseMissing", 503);
  }
  if (mongoose.connection.readyState === 1) return mongoose;
  if (!cache.promise) {
    cache.promise = mongoose.connect(process.env.MONGO_URL, {
      serverSelectionTimeoutMS: 5000,
      bufferCommands: false,
    });
  }
  try {
    return await cache.promise;
  } catch (error) {
    cache.promise = null;
    throw error;
  }
}
