import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { normalizeImage, readImageUpload } from "../lib/images.mjs";
import {
  MAX_IMAGE_BYTES,
  MAX_UPLOAD_BYTES,
  MAX_IMAGE_PIXELS,
} from "../lib/image-config.mjs";

function multipart(data, purpose = "beach", type = "image/png") {
  const form = new FormData();
  form.set("purpose", purpose);
  form.set("file", new File([data], "gallery-photo.png", { type }));
  return new Request("http://localhost/api/images", {
    method: "POST",
    body: form,
  });
}

const photo = () =>
  sharp({
    create: { width: 12, height: 8, channels: 3, background: "#63adf2" },
  });

test("gallery formats become still WebP images without enlarging small photos", async () => {
  for (const format of ["jpeg", "png", "webp"]) {
    const data = await photo().toFormat(format).toBuffer();
    const output = await normalizeImage(data);
    const metadata = await sharp(output).metadata();
    assert.equal(metadata.format, "webp");
    assert.equal(metadata.width, 12);
    assert.equal(metadata.height, 8);
  }
});

test("uploads apply EXIF orientation, fit within 1600 pixels and remove metadata", async () => {
  const data = await sharp({
    create: { width: 2200, height: 1100, channels: 3, background: "#e5be9e" },
  })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  assert.ok((await sharp(data).metadata()).exif);
  const metadata = await sharp(await normalizeImage(data)).metadata();
  assert.equal(metadata.width, 800);
  assert.equal(metadata.height, 1600);
  assert.equal(metadata.exif, undefined);
  assert.equal(metadata.orientation, undefined);
  const huge = await sharp({
    create: { width: 6400, height: 6400, channels: 3, background: "#63adf2" },
  })
    .png()
    .toBuffer();
  const original = await sharp(huge, { limitInputPixels: false }).metadata();
  assert.ok(original.width * original.height > MAX_IMAGE_PIXELS);
  await assert.rejects(normalizeImage(huge), {
    code: "errors.uploadUnreadable",
  });
});

test("multipart uploads enforce the exact 4 MiB file boundary and verify contents instead of trusting MIME", async () => {
  const png = await photo().png().toBuffer();
  const atLimit = Buffer.concat([
    png,
    Buffer.alloc(MAX_IMAGE_BYTES - png.length),
  ]);
  const accepted = await readImageUpload(multipart(atLimit));
  assert.equal(accepted.purpose, "beach");
  assert.equal((await sharp(accepted.data).metadata()).format, "webp");
  await assert.rejects(
    readImageUpload(multipart(Buffer.concat([atLimit, Buffer.from([0])]))),
    { code: "errors.uploadSize", status: 413 },
  );
  await assert.rejects(
    readImageUpload(
      multipart(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>")),
    ),
    { code: "errors.uploadFormat", status: 415 },
  );
  await assert.rejects(readImageUpload(multipart(png, "other")), {
    code: "errors.uploadPurpose",
  });
  await assert.rejects(
    readImageUpload(multipart(Buffer.from([255, 216, 255]))),
    { code: "errors.uploadUnreadable" },
  );
  const frames = Buffer.concat([
    await photo().raw().toBuffer(),
    await photo().negate().raw().toBuffer(),
  ]);
  const animated = await sharp(frames, {
    raw: { width: 12, height: 16, pageHeight: 8, channels: 3 },
  })
    .webp({ loop: 0, delay: [100, 100] })
    .toBuffer();
  assert.equal((await sharp(animated).metadata()).pages, 2);
  await assert.rejects(normalizeImage(animated), {
    code: "errors.uploadAnimated",
  });
});

test("the multipart body is bounded before parsing even when Content-Length is absent", async () => {
  let reads = 0;
  let cancelled = false;
  const stream = new ReadableStream({
    pull(controller) {
      reads++;
      controller.enqueue(new Uint8Array(128 * 1024));
    },
    cancel() {
      cancelled = true;
    },
  });
  const request = new Request("http://localhost/api/images", {
    method: "POST",
    body: stream,
    duplex: "half",
    headers: { "Content-Type": "multipart/form-data; boundary=test" },
  });
  await assert.rejects(readImageUpload(request), {
    code: "errors.uploadSize",
    status: 413,
  });
  assert.equal(cancelled, true);
  assert.ok(reads < 40);
  const oversized = multipart(Buffer.from("not read"));
  oversized.headers.set("Content-Length", String(MAX_UPLOAD_BYTES + 1));
  await assert.rejects(readImageUpload(oversized), {
    code: "errors.uploadSize",
    status: 413,
  });
});
