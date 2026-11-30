"use client";

import Link from "next/link";
import { Callout, Text, Button, Heading } from "@radix-ui/themes";
import { getSurface, getWaterLabel, waterKeys } from "../lib/beach-data.mjs";
import { useLocale, useTranslations } from "next-intl";
import { errorMessage } from "../lib/i18n.mjs";
import { faArrowLeft, faDroplet } from "@fortawesome/free-solid-svg-icons";
import Icon from "./icon";

export function FormPage({ title, intro, eyebrow, className = "", children }) {
  return (
    <div className={`form-page${className ? ` ${className}` : ""}`}>
      {eyebrow && (
        <Text as="p" className="eyebrow">
          {eyebrow}
        </Text>
      )}
      <Heading as="h1" size="8">
        {title}
      </Heading>
      <Text as="p" className="form-intro">
        {intro}
      </Text>
      {children}
    </div>
  );
}

export function SuccessNotice({ message }) {
  return (
    <Callout.Root role="status">
      <Callout.Text>{message}</Callout.Text>
    </Callout.Root>
  );
}

export function Loading({ message }) {
  const t = useTranslations();
  return (
    <div className="loading" role="status" aria-atomic="true">
      <svg
        className="wave-loader"
        viewBox="0 0 160 80"
        aria-hidden="true"
        focusable="false"
      >
        <path
          className="wave-loader-back"
          d="M-80 28 Q-60 10 -40 28 T0 28 T40 28 T80 28 T120 28 T160 28 T200 28 T240 28"
        />
        <path
          className="wave-loader-front"
          d="M-80 52 Q-60 34 -40 52 T0 52 T40 52 T80 52 T120 52 T160 52 T200 52 T240 52"
        />
      </svg>
      <Text>{message || t("beaches.loading")}</Text>
    </div>
  );
}

export function ErrorNotice({ message }) {
  const locale = useLocale();
  return (
    <Callout.Root color="bronze" role="alert">
      <Callout.Text>{errorMessage(message, locale)}</Callout.Text>
    </Callout.Root>
  );
}

export function BeachImage({ beach, className = "" }) {
  const t = useTranslations("beaches");
  return beach.imageUrl ? (
    <img
      className={`beach-image ${className}`}
      src={beach.imageUrl}
      alt={beach.title}
    />
  ) : (
    <div
      className={`beach-image image-placeholder ${className}`}
      role="img"
      aria-label={t("noPhoto")}
    >
      {t("noPhoto")}
    </div>
  );
}

export function BeachInsights({ beach }) {
  const locale = useLocale();
  const t = useTranslations();
  const community = beach.community;
  const surfaceScore = community?.surfaceCount
    ? community.surfaceMode
    : beach.sandQuality;
  const surface = getSurface(surfaceScore, locale);
  const waterScore = community?.waterCount
    ? community.waterAverage
    : beach.waterQuality;
  const water = getWaterLabel(beach.waterQuality, locale);
  const number = (value) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
  return (
    <div className="insights">
      <section>
        <h3>{t("fields.waterQuality")}</h3>
        <div className="insight-visual" aria-hidden="true">
          <div className="water-rating-display">
            {waterKeys.map((key, index) => (
              <WaterDrop
                key={key}
                fraction={
                  waterScore == null
                    ? 0
                    : Math.max(0, Math.min(1, waterScore - index))
                }
              />
            ))}
          </div>
        </div>
        <p>
          {community?.waterCount
            ? t("reviews.averageScore", { score: number(waterScore), max: 5 })
            : water
              ? t("common.scaleOption", {
                  score: beach.waterQuality,
                  max: 5,
                  label: water,
                })
              : t("common.notRated")}
        </p>
        <small>
          {community?.waterCount
            ? t("reviews.observations", { count: community.waterCount })
            : t("reviews.creatorObservation")}
        </small>
        <small>{t("beaches.waterDisclaimer")}</small>
      </section>
      <section>
        <h3>{t("fields.sandQuality")}</h3>
        <div className="insight-visual">
          {surface && (
            <img className="surface-image" src={surface.url} alt="" />
          )}
        </div>
        <p>
          {surface
            ? t("common.scaleOption", {
                score: surfaceScore,
                max: 6,
                label: surface.label,
              })
            : t(
                community?.surfaceCount
                  ? "reviews.noConsensus"
                  : "common.notRecorded",
              )}
        </p>
        <small>
          {community?.surfaceCount
            ? t("reviews.observations", { count: community.surfaceCount })
            : t("reviews.creatorObservation")}
        </small>
        <small>{t("beaches.surfaceDisclaimer")}</small>
      </section>
    </div>
  );
}

export function BackLink() {
  const t = useTranslations("common");
  return (
    <Button variant="soft" asChild>
      <Link href="/beaches">
        <Icon icon={faArrowLeft} />
        {t("backToBeaches")}
      </Link>
    </Button>
  );
}

function WaterDrop({ filled, fraction }) {
  const portion = fraction ?? (filled ? 1 : 0);
  return (
    <span className={`water-drop${portion >= 1 ? " is-filled" : ""}`}>
      <Icon icon={faDroplet} />
      {portion > 0 && portion < 1 && (
        <span
          className="water-drop-fill"
          style={{ width: `${portion * 100}%` }}
        >
          <Icon icon={faDroplet} />
        </span>
      )}
    </span>
  );
}

export function WaterRating({ value, onChange, disabled }) {
  const t = useTranslations();
  const locale = useLocale();
  const label = getWaterLabel(value, locale);

  return (
    <fieldset
      className="water-rating"
      disabled={disabled}
      aria-describedby="water-help"
    >
      <legend>{t("fields.waterQuality")}</legend>
      <div className="water-rating-drops">
        {waterKeys.map((key, index) => {
          const score = index + 1;
          const description = t("common.scaleOption", {
            score,
            max: 5,
            label: t(`water.${key}`),
          });
          return (
            <label
              key={key}
              className="water-rating-option"
              title={description}
            >
              <input
                type="radio"
                name="waterQuality"
                value={score}
                checked={value === score}
                onChange={() => onChange(score)}
                aria-label={description}
              />
              <WaterDrop filled={score <= (value ?? 0)} />
            </label>
          );
        })}
      </div>
      <div className="water-rating-summary">
        <Text as="p" size="2" role="status">
          {label
            ? t("common.scaleOption", { score: value, max: 5, label })
            : t("common.notRated")}
        </Text>
        <Button
          type="button"
          size="1"
          variant="ghost"
          disabled={disabled || value == null}
          onClick={() => onChange(null)}
        >
          {t("beaches.clearWaterRating")}
        </Button>
      </div>
    </fieldset>
  );
}
