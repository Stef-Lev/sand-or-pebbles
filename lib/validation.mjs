import { translate } from "./i18n.mjs";
import { FACILITIES, GREECE_BOUNDS, REGIONS } from "./catalog.mjs";

export class RequestError extends Error {
  constructor(code, status = 400, values = {}) {
    super(translate("en", code, values));
    this.name = "RequestError";
    this.code = code;
    this.values = values;
    this.status = status;
  }
}

export function validateBeach(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestError("errors.beachObject");
  }

  const data = {};
  for (const field of ["title", "location"]) {
    if (typeof body[field] !== "string" || !body[field].trim()) {
      throw new RequestError(
        field === "title" ? "errors.titleRequired" : "errors.locationRequired",
      );
    }
    data[field] = body[field].trim();
  }

  for (const field of ["description", "imageUrl"]) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "string") {
      throw new RequestError("errors.fieldText", 400, { field });
    }
    data[field] = body[field].trim();
  }
  if (data.description?.length > 280) {
    throw new RequestError("errors.descriptionLength");
  }
  if (data.imageUrl) {
    let url;
    try {
      url = new URL(data.imageUrl);
    } catch {
      throw new RequestError("errors.imageURL");
    }
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new RequestError("errors.imageProtocol");
    }
  }

  for (const [field, max] of [
    ["sandQuality", 6],
    ["waterQuality", 5],
  ]) {
    if (body[field] === undefined) continue;
    if (body[field] === null) {
      data[field] = null;
      continue;
    }
    if (
      !Number.isInteger(body[field]) ||
      body[field] < 1 ||
      body[field] > max
    ) {
      throw new RequestError("errors.scale", 400, { field, max });
    }
    data[field] = body[field];
  }
  if (body.region !== undefined) {
    if (
      body.region !== null &&
      body.region !== "" &&
      !REGIONS.includes(body.region)
    ) {
      throw new RequestError("catalog.errors.region");
    }
    data.region = body.region || null;
  }
  if (body.facilities !== undefined) {
    if (
      !Array.isArray(body.facilities) ||
      body.facilities.some((value) => !FACILITIES.includes(value))
    ) {
      throw new RequestError("catalog.errors.facilities");
    }
    data.facilities = [...new Set(body.facilities)];
  }
  if (body.latitude !== undefined || body.longitude !== undefined) {
    const empty = (value) => value === null || value === "";
    if (empty(body.latitude) && empty(body.longitude)) {
      data.latitude = null;
      data.longitude = null;
    } else {
      if (
        empty(body.latitude) ||
        empty(body.longitude) ||
        body.latitude === undefined ||
        body.longitude === undefined
      ) {
        throw new RequestError("catalog.errors.coordinatesPaired");
      }
      for (const field of ["latitude", "longitude"]) {
        if (
          typeof body[field] !== "number" ||
          !Number.isFinite(body[field]) ||
          body[field] < GREECE_BOUNDS[field][0] ||
          body[field] > GREECE_BOUNDS[field][1]
        ) {
          throw new RequestError("catalog.errors.coordinatesBounds");
        }
        data[field] = body[field];
      }
    }
  }
  return data;
}

export function validateObjectId(id, code = "errors.beachId") {
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) {
    throw new RequestError(code);
  }

  return id;
}

export const validateBeachId = validateObjectId;
