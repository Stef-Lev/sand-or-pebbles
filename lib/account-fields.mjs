import { RequestError } from "./validation.mjs";

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export function validateProfile(body) {
  const data = {};
  if (body.name !== undefined) {
    if (
      typeof body.name !== "string" ||
      body.name.trim().length < 2 ||
      body.name.trim().length > 60
    ) {
      throw new RequestError("errors.profileName");
    }
    data.name = body.name.trim();
  }
  if (body.bio !== undefined) {
    if (typeof body.bio !== "string" || body.bio.trim().length > 280) {
      throw new RequestError("errors.profileBio");
    }
    data.bio = body.bio.trim();
  }
  if (body.image !== undefined && body.image !== null) {
    if (typeof body.image !== "string" || body.image.length > 2048) {
      throw new RequestError("errors.profileImageURL");
    }
    data.image = body.image.trim();
    if (data.image) {
      let url;
      try {
        url = new URL(data.image);
      } catch {
        throw new RequestError("errors.profileImageURL");
      }
      if (!["http:", "https:"].includes(url.protocol)) {
        throw new RequestError("errors.profileImageProtocol");
      }
    }
  }
  return data;
}

export function safeReturnTo(value) {
  return typeof value === "string" &&
    (value === "/profile" ||
      /^\/beaches(?:\/new|\/[a-f\d]{24}(?:\/edit)?)?$/i.test(value))
    ? value
    : "/profile";
}

export function canManageBeach(beach, user) {
  return Boolean(user?.id && beach?.ownerId && beach.ownerId === user.id);
}
