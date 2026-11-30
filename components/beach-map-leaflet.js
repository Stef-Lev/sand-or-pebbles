"use client";

import { useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import { useTranslations } from "next-intl";
import "leaflet/dist/leaflet.css";
import { directionsUrl } from "../lib/catalog.mjs";

function Viewport({ beaches }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(
      beaches.map((beach) => [beach.latitude, beach.longitude]),
      {
        padding: [35, 35],
        maxZoom: 14,
      },
    );
  }, [beaches, map]);
  return null;
}

export default function BeachMapLeaflet({ beaches }) {
  const t = useTranslations("catalog");
  return (
    <MapContainer
      className="catalog-map"
      center={[38.5, 24]}
      zoom={6}
      scrollWheelZoom={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Viewport beaches={beaches} />
      {beaches.map((beach) => (
        <CircleMarker
          key={beach._id}
          center={[beach.latitude, beach.longitude]}
          radius={8}
          pathOptions={{
            color: "#075e62",
            fillColor: "#21a6a3",
            fillOpacity: 0.9,
          }}
        >
          <Popup>
            <strong>{beach.title}</strong>
            <br />
            {beach.location}
            <br />
            <a href={`/beaches/${beach._id}`}>{t("viewBeach")}</a>
            <br />
            <a
              href={directionsUrl(beach)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("directions")}
            </a>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
