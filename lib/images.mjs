import { randomBytes } from "node:crypto";
import sharp from "sharp";
import Image from "./models/image.mjs";
import { connectDB } from "./db.mjs";
import { getDemoState, isDemoMode } from "./demo.mjs";
import { RequestError } from "./validation.mjs";
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
  MAX_UPLOAD_BYTES,
  MAX_IMAGE_PIXELS,
  MAX_IMAGE_EDGE,
} from "./image-config.mjs";

function tooLarge() {
  return new RequestError("errors.uploadSize", 413, { max: MAX_IMAGE_MB });
}

export async function readImageUpload(request) {
  const contentType = request.headers.get("content-type") || "";
  if (!/^multipart\/form-data\s*;/i.test(contentType)) {
    throw new RequestError("errors.uploadBody");
  }
  const length = request.headers.get("content-length");
  if (length && !/^\d+$/.test(length))
    throw new RequestError("errors.uploadBody");
  if (length && Number(length) > MAX_UPLOAD_BYTES) throw tooLarge();
  if (!request.body) throw new RequestError("errors.uploadFile");
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_UPLOAD_BYTES) {
        await reader.cancel();
        throw tooLarge();
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  let form;
  try {
    form = await new Request(request.url, {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: Buffer.concat(chunks, size),
    }).formData();
  } catch (error) {
    if (error instanceof TypeError) throw new RequestError("errors.uploadBody");
    throw error;
  }
  const purpose = form.get("purpose");
  if (
    form.getAll("purpose").length !== 1 ||
    !["beach", "profile"].includes(purpose)
  ) {
    throw new RequestError("errors.uploadPurpose");
  }
  const file = form.get("file");
  if (
    form.getAll("file").length !== 1 ||
    !(file instanceof File) ||
    !file.size
  ) {
    throw new RequestError("errors.uploadFile");
  }
  if (file.size > MAX_IMAGE_BYTES) throw tooLarge();
  return {
    purpose,
    data: await normalizeImage(Buffer.from(await file.arrayBuffer())),
  };
}

function isAnimatedPNG(data) {
  for (let offset = 8; offset + 12 <= data.length;) {
    const length = data.readUInt32BE(offset);
    if (data.toString("ascii", offset + 4, offset + 8) === "acTL") return true;
    offset += length + 12;
  }
  return false;
}

export async function normalizeImage(data) {
  if (data.length > MAX_IMAGE_BYTES) throw tooLarge();
  const jpeg = data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  const png = data
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const webp =
    data.toString("ascii", 0, 4) === "RIFF" &&
    data.toString("ascii", 8, 12) === "WEBP";
  if (!jpeg && !png && !webp)
    throw new RequestError("errors.uploadFormat", 415);
  if (png && isAnimatedPNG(data))
    throw new RequestError("errors.uploadAnimated");
  let pipeline;
  let metadata;
  try {
    pipeline = sharp(data, {
      limitInputPixels: MAX_IMAGE_PIXELS,
      failOn: "warning",
    });
    metadata = await pipeline.metadata();
  } catch (error) {
    console.error("Image decoding failed:", error.name);
    throw new RequestError("errors.uploadUnreadable");
  }
  if (!["jpeg", "png", "webp"].includes(metadata.format)) {
    throw new RequestError("errors.uploadFormat", 415);
  }
  if (metadata.pages > 1) throw new RequestError("errors.uploadAnimated");
  let result;
  try {
    result = await pipeline
      .rotate()
      .resize(MAX_IMAGE_EDGE, MAX_IMAGE_EDGE, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (error) {
    console.error("Image conversion failed:", error.name);
    throw new RequestError("errors.uploadUnreadable");
  }
  if (result.length > MAX_IMAGE_BYTES) throw tooLarge();
  return result;
}

export async function storeImage(upload, ownerId) {
  if (isDemoMode()) {
    const id = randomBytes(12).toString("hex");
    getDemoState().images.set(id, { ...upload, ownerId, _id: id });
    return id;
  }
  await connectDB();
  const image = await Image.create({ ...upload, ownerId });
  return image.id;
}

export async function findImage(id) {
  if (isDemoMode()) return getDemoState().images.get(id);
  await connectDB();
  return Image.findById(id).select("+data");
}
