"use client";

import Link from "next/link";
import { Button, Card, Heading, Text } from "@radix-ui/themes";
import { useBeaches } from "./use-beaches";
import { BeachImage, ErrorNotice, Loading } from "./ui";
import { getSurface } from "../lib/beach-data.mjs";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { REGIONS, catalogSurface, catalogWater } from "../lib/catalog.mjs";
import { grainScale, waterKeys } from "../lib/beach-data.mjs";
import { BeachFacilities, FacilityPicker } from "./beach-facilities";
import { BeachMap } from "./beach-map";
import { SelectInput, TextInput } from "./form-controls";

export default function BeachList() {
  const t = useTranslations();
  const locale = useLocale();
  const [filters, setFilters] = useState({
    q: "",
    region: "",
    surface: "",
    water: "",
    facilities: [],
  });
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page), pageSize: "12" });
  for (const field of ["q", "region", "surface", "water"]) {
    if (filters[field]) params.set(field, filters[field]);
  }
  filters.facilities.forEach((facility) => params.append("facility", facility));
  const { data, loading, error } = useBeaches(`?${params}`);
  const beaches = Array.isArray(data) ? data : data?.beaches;
  const total = Array.isArray(data) ? data.length : data?.total;
  function changeFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }));
    setPage(1);
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <Text as="p" className="eyebrow">
            {t("beaches.eyebrow")}
          </Text>
          <Heading as="h1" size="8">
            {t("beaches.title")}
          </Heading>
          <Text as="p" className="hero-description">
            {t("beaches.intro")}
          </Text>
          <div className="hero-scales">
            <span>{t("beaches.waterScale")}</span>
            <span>{t("beaches.surfaceScale")}</span>
          </div>
        </div>
        <Button asChild className="hero-action">
          <Link href="/beaches/new">{t("common.addBeach")}</Link>
        </Button>
      </div>
      <section className="catalog-filters" aria-label={t("catalog.filters")}>
        <div className="catalog-filter-fields">
          <div className="catalog-filter-control">
            <TextInput
              id="catalog-search"
              label={t("catalog.search")}
              type="search"
              size="3"
              value={filters.q}
              onChange={(event) => changeFilter("q", event.target.value)}
            />
          </div>
          <div className="catalog-filter-control">
            <SelectInput
              id="catalog-region"
              label={t("catalog.region")}
              value={filters.region}
              onChange={(value) => changeFilter("region", value)}
              emptyLabel={t("catalog.allRegions")}
              options={REGIONS.map((region) => ({
                value: region,
                label: t(`catalog.regions.${region}`),
              }))}
            />
          </div>
          <div className="catalog-filter-control">
            <SelectInput
              id="catalog-surface"
              label={t("fields.sandQuality")}
              value={filters.surface}
              onChange={(value) => changeFilter("surface", value)}
              emptyLabel={t("catalog.allSurfaces")}
              options={grainScale.map((surface, index) => ({
                value: String(index + 1),
                label: t(`surface.${surface.key}`),
              }))}
            />
          </div>
          <div className="catalog-filter-control">
            <SelectInput
              id="catalog-water"
              label={t("catalog.waterFilter")}
              value={filters.water}
              onChange={(value) => changeFilter("water", value)}
              emptyLabel={t("catalog.anyWater")}
              options={waterKeys.map((water, index) => ({
                value: String(index + 1),
                label: t("catalog.waterMinimum", {
                  score: index + 1,
                  label: t(`water.${water}`),
                }),
              }))}
            />
          </div>
        </div>
        <FacilityPicker
          filter
          value={filters.facilities}
          onChange={(value) => changeFilter("facilities", value)}
        />
        <button
          type="button"
          className="catalog-button"
          onClick={() => {
            setFilters({
              q: "",
              region: "",
              surface: "",
              water: "",
              facilities: [],
            });
            setPage(1);
          }}
        >
          {t("catalog.reset")}
        </button>
        <p>{t("catalog.communityNotice")}</p>
      </section>
      {loading && <Loading />}
      {error && <ErrorNotice message={error} />}
      {beaches && <p role="status">{t("catalog.results", { count: total })}</p>}
      {beaches?.length === 0 && (
        <Text as="p" className="empty-state">
          {t("catalog.empty")}
        </Text>
      )}
      <div className="beach-grid">
        {beaches?.map((beach) => (
          <Card key={beach._id} asChild>
            <Link href={`/beaches/${beach._id}`} className="beach-card">
              <BeachImage beach={beach} />
              <div className="beach-card-content">
                <Heading as="h2" size="5">
                  {beach.title}
                </Heading>
                <Text as="p" color="gray">
                  {beach.location}
                </Text>
                {REGIONS.includes(beach.region) && (
                  <p>{t(`catalog.regions.${beach.region}`)}</p>
                )}
                <p className="card-description">
                  {beach.description?.length > 100
                    ? `${beach.description.slice(0, 100)}...`
                    : beach.description}
                </p>
                <div className="card-insights">
                  <span className="water-badge">
                    {t("beaches.waterBadge", {
                      rating:
                        catalogWater(beach) != null
                          ? t("common.score", {
                              score: Number(catalogWater(beach).toFixed(1)),
                              max: 5,
                            })
                          : t("common.notRated"),
                    })}
                  </span>
                  <span className="surface-badge">
                    {getSurface(catalogSurface(beach), locale)?.label ||
                      t(
                        beach.community?.surfaceCount > 0
                          ? "catalog.surfaceMixed"
                          : "beaches.surfaceMissing",
                      )}
                  </span>
                </div>
                {beach.community?.ratingCount > 0 && (
                  <p className="community-rating">
                    {t("catalog.rating", {
                      score: Number(
                        beach.community.ratingAverage?.toFixed(1) || 0,
                      ),
                      count: beach.community.ratingCount,
                    })}
                  </p>
                )}
                <BeachFacilities facilities={beach.facilities} />
              </div>
            </Link>
          </Card>
        ))}
      </div>
      {beaches && total > 12 && (
        <nav
          className="catalog-pagination"
          aria-label={t("catalog.pagination")}
        >
          <Button
            variant="soft"
            disabled={loading || page === 1}
            onClick={() => setPage((value) => value - 1)}
          >
            {t("catalog.previous")}
          </Button>
          <span>
            {t("catalog.page", { page, pages: Math.ceil(total / 12) })}
          </span>
          <Button
            variant="soft"
            disabled={loading || page * 12 >= total}
            onClick={() => setPage((value) => value + 1)}
          >
            {t("catalog.next")}
          </Button>
        </nav>
      )}
      {beaches && <BeachMap beaches={beaches} />}
      {beaches?.length > 0 && (
        <Button
          variant="soft"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          {t("beaches.backToTop")}
        </Button>
      )}
    </>
  );
}
