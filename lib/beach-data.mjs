import { translate } from "./i18n.mjs";

export const grainScale = [
  { key: "powder", url: "/assets/sand-fine.png" },
  { key: "sand", url: "/assets/sand-medium.png" },
  { key: "granules", url: "/assets/sand-granules.png" },
  { key: "mixed", url: "/assets/sand-mixed.png" },
  { key: "pebbles", url: "/assets/sand-pebbles.png" },
  { key: "cobbles", url: "/assets/sand-cobbles.png" },
].map((item) => ({ ...item, label: translate("en", `surface.${item.key}`) }));

export const waterKeys = [
  "veryDirty",
  "dirty",
  "moderate",
  "clean",
  "veryClean",
];
export const waterScale = waterKeys.map((key) =>
  translate("en", `water.${key}`),
);

export function getSurface(value, locale = "en") {
  const item = Number.isInteger(value) ? grainScale[value - 1] : undefined;
  return item
    ? { ...item, label: translate(locale, `surface.${item.key}`) }
    : undefined;
}

export function getWaterLabel(value, locale = "en") {
  const key = Number.isInteger(value) ? waterKeys[value - 1] : undefined;
  return key ? translate(locale, `water.${key}`) : undefined;
}
