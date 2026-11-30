"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { directionsUrl, hasCoordinates } from "../lib/catalog.mjs";

const LeafletMap = dynamic(() => import("./beach-map-leaflet"), { ssr: false });

export function DirectionsLink({ beach }) {
  const t = useTranslations("catalog");
  const href = directionsUrl(beach);
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {t("directions")}
    </a>
  ) : null;
}

export function BeachMap({ beaches = [] }) {
  const t = useTranslations("catalog");
  const [visible, setVisible] = useState(false);
  const mapped = beaches.filter(hasCoordinates);
  return (
    <section className="catalog-map-section" aria-label={t("map")}>
      <h2>{t("map")}</h2>
      <p>{t(mapped.length ? "mapNotice" : "mapEmpty")}</p>
      {mapped.length > 0 &&
        (visible ? (
          <LeafletMap beaches={mapped} />
        ) : (
          <button
            type="button"
            className="catalog-button"
            onClick={() => setVisible(true)}
          >
            {t("showMap")}
          </button>
        ))}
    </section>
  );
}

export default BeachMap;
