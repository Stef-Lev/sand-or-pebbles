import { translate } from "./i18n.mjs";

export const GREECE_BOUNDS = Object.freeze({
  latitude: [34.8, 41.8],
  longitude: [19.2, 29.7],
});

export const REGIONS = [
  "attica",
  "central-greece",
  "western-greece",
  "peloponnese",
  "epirus",
  "thessaly",
  "central-macedonia",
  "western-macedonia",
  "eastern-macedonia-thrace",
  "crete",
  "cyclades",
  "dodecanese",
  "ionian-islands",
  "north-aegean",
  "sporades",
  "euboea",
];

export const FACILITIES = [
  "parking",
  "toilets",
  "showers",
  "shade",
  "lifeguards",
  "wheelchair-access",
  "organized",
  "free",
  "walking-access",
  "sunbeds",
  "food-drinks",
];

export function getFacilityLabels(facilities = [], locale = "en") {
  return FACILITIES.filter(
    (facility) => Array.isArray(facilities) && facilities.includes(facility),
  ).map((facility) => translate(locale, `catalog.facilities.${facility}`));
}

export function normalizeCatalogText(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("el")
    .replace(/ς/g, "σ")
    .trim()
    .replace(/\s+/g, " ");
}

export function normalizedBeachKey(beach) {
  return JSON.stringify([
    normalizeCatalogText(beach.title),
    normalizeCatalogText(beach.location),
  ]);
}

export function findDuplicateBeach(beaches, beach, excludeId) {
  const key = normalizedBeachKey(beach);
  return beaches.find(
    (candidate) =>
      String(candidate._id) !== String(excludeId) &&
      normalizedBeachKey(candidate) === key,
  );
}

export function catalogWater(beach) {
  return beach.community?.waterAverage ?? beach.waterQuality ?? null;
}

export function catalogSurface(beach) {
  if (beach.community?.surfaceCount > 0)
    return beach.community.surfaceMode ?? null;
  return beach.community?.surfaceMode ?? beach.sandQuality ?? null;
}

export function hasCoordinates(beach) {
  return ["latitude", "longitude"].every(
    (field) =>
      typeof beach[field] === "number" &&
      Number.isFinite(beach[field]) &&
      beach[field] >= GREECE_BOUNDS[field][0] &&
      beach[field] <= GREECE_BOUNDS[field][1],
  );
}

export function directionsUrl(beach) {
  if (!hasCoordinates(beach)) return null;
  const url = new URL("https://www.openstreetmap.org/directions");
  url.searchParams.set("engine", "fossgis_osrm_car");
  url.searchParams.set("route", `;${beach.latitude},${beach.longitude}`);
  return url.href;
}

export function filterBeaches(beaches, params = new URLSearchParams()) {
  const query = normalizeCatalogText(params.get("q") || "");
  const region = params.get("region");
  const surface = Number(params.get("surface"));
  const water = Number(params.get("water"));
  const facilities = [
    ...params.getAll("facility"),
    ...params.getAll("facilities"),
  ]
    .flatMap((value) => value.split(","))
    .filter(Boolean);
  return beaches.filter((beach) => {
    if (beach.hidden) return false;
    const text = normalizeCatalogText(
      [beach.title, beach.location, beach.description, beach.region]
        .filter(Boolean)
        .join(" "),
    );
    return (
      (!query || text.includes(query)) &&
      (!region || beach.region === region) &&
      (!surface || catalogSurface(beach) === surface) &&
      (!water ||
        (catalogWater(beach) != null && catalogWater(beach) >= water)) &&
      facilities.every((facility) => beach.facilities?.includes(facility))
    );
  });
}

export function catalogResponse(beaches, params = new URLSearchParams()) {
  const filtered = filterBeaches(beaches, params);
  if (!params.has("page")) return filtered;
  const positiveInteger = (value, fallback, maximum) =>
    /^\d+$/.test(value || "") &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) > 0
      ? Math.min(Number(value), maximum)
      : fallback;
  const page = positiveInteger(params.get("page"), 1, 1_000_000);
  const pageSize = positiveInteger(params.get("pageSize"), 12, 100);
  return {
    beaches: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    page,
    pageSize,
  };
}
