"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, Heading, Text, TextArea } from "@radix-ui/themes";
import { faStar } from "@fortawesome/free-solid-svg-icons";
import { useLocale, useTranslations } from "next-intl";
import { authClient } from "../lib/auth-client";
import { apiRequest } from "../lib/client.mjs";
import { getSurface } from "../lib/beach-data.mjs";
import { validateReview } from "../lib/community-fields.mjs";
import { ErrorNotice, Loading, WaterRating } from "./ui";
import Icon from "./icon";
import ReportButton from "./report-button";
import { TextInput } from "./form-controls";
import SurfaceSlider from "./surface-slider";

const blank = () => ({
  rating: null,
  comment: "",
  waterQuality: null,
  sandQuality: null,
  visitDate: "",
});

export function Stars({ value = 0 }) {
  const t = useTranslations("reviews");
  const locale = useLocale();
  const score = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
  }).format(value);
  return (
    <span
      className="star-display"
      role="img"
      aria-label={value > 0 ? t("starOption", { score }) : t("empty")}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <span className="star-symbol" key={star} aria-hidden="true">
          <Icon icon={faStar} />
          <span
            className="star-fill"
            style={{
              width: `${Math.max(0, Math.min(1, value - star + 1)) * 100}%`,
            }}
          >
            <Icon icon={faStar} />
          </span>
        </span>
      ))}
    </span>
  );
}

function StarInput({ value, onChange }) {
  const t = useTranslations("reviews");
  return (
    <fieldset className="star-rating">
      <legend>{t("overall")}</legend>
      <div className="star-rating-options">
        {[1, 2, 3, 4, 5].map((score) => (
          <label
            key={score}
            className={`star-choice${score <= (value ?? 0) ? " is-filled" : ""}`}
          >
            <input
              type="radio"
              name="overallRating"
              value={score}
              checked={value === score}
              onChange={() => onChange(score)}
              required
              aria-label={t("starOption", { score })}
            />
            <Icon icon={faStar} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ReviewForm({ mine, onSave, saving }) {
  const t = useTranslations();
  const locale = useLocale();
  const [values, setValues] = useState(() =>
    mine ? { ...blank(), ...mine } : blank(),
  );
  const [error, setError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const change = (field, value) =>
    setValues((previous) => ({ ...previous, [field]: value }));
  const surface = getSurface(values.sandQuality, locale);
  async function submit(event) {
    event.preventDefault();
    setError(null);
    try {
      await onSave(validateReview(values));
    } catch (error) {
      setError(error);
    }
  }
  async function remove() {
    setError(null);
    try {
      await onSave(null);
    } catch (error) {
      setError(error);
    }
  }
  return (
    <form className="beach-form review-form" onSubmit={submit}>
      <Heading as="h3" size="5">
        {t(mine ? "reviews.edit" : "reviews.write")}
      </Heading>
      {mine?.hidden && <Text as="p">{t("reviews.hidden")}</Text>}
      {error && <ErrorNotice message={error} />}
      <fieldset disabled={saving}>
        <StarInput
          value={values.rating}
          onChange={(value) => change("rating", value)}
        />
        <TextInput
          id="review-date"
          label={t("reviews.visitDate")}
          type="date"
          max={new Date().toISOString().slice(0, 10)}
          value={values.visitDate}
          onChange={(event) => change("visitDate", event.target.value)}
        />
        <label htmlFor="review-comment">{t("reviews.comment")}</label>
        <TextArea
          id="review-comment"
          required
          maxLength={2000}
          rows={4}
          value={values.comment}
          onChange={(event) => change("comment", event.target.value)}
        />
        <WaterRating
          value={values.waterQuality}
          onChange={(value) => change("waterQuality", value)}
          disabled={saving}
        />
        <p id="water-help">{t("reviews.waterHelp")}</p>
        <fieldset className="surface-field">
          <legend>{t("fields.sandQuality")}</legend>
          {surface ? (
            <>
              <SurfaceSlider
                value={values.sandQuality}
                onChange={(value) => change("sandQuality", value)}
                disabled={saving}
              />
              <Button
                type="button"
                variant="ghost"
                disabled={saving}
                onClick={() => change("sandQuality", null)}
              >
                {t("beaches.clearSurface")}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="soft"
              disabled={saving}
              onClick={() => change("sandQuality", 3)}
            >
              {t("beaches.recordSurface")}
            </Button>
          )}
        </fieldset>
        <p>{t("beaches.surfaceHelp")}</p>
      </fieldset>
      <div className="review-actions">
        <Button type="submit" loading={saving}>
          {t("reviews.save")}
        </Button>
        {mine && (
          <Button
            type="button"
            variant="soft"
            disabled={saving}
            onClick={() => setConfirmDelete(!confirmDelete)}
          >
            {t("reviews.delete")}
          </Button>
        )}
        {confirmDelete && (
          <Button
            type="button"
            color="bronze"
            loading={saving}
            onClick={remove}
          >
            {t("reviews.confirmDelete")}
          </Button>
        )}
      </div>
    </form>
  );
}

export default function BeachReviews({ id, onSummaryChange }) {
  const t = useTranslations();
  const locale = useLocale();
  const { data: session } = authClient.useSession();
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const load = useCallback(
    async (signal) => {
      const result = await apiRequest(`/${id}/reviews?page=${page}`, {
        signal,
      });
      setData(result);
      onSummaryChange(result.summary);
    },
    [id, page, onSummaryChange],
  );
  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    load(controller.signal).catch((error) => {
      if (error.name !== "AbortError") setError(error);
    });
    return () => controller.abort();
  }, [load, session?.user.id, refresh]);
  async function save(values) {
    setSaving(true);
    setSaved(false);
    try {
      await apiRequest(`/${id}/reviews`, {
        method: values ? "PUT" : "DELETE",
        ...(values ? { body: JSON.stringify(values) } : {}),
      });
      setPage(1);
      setRefresh((value) => value + 1);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }
  const number = (value) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
  return (
    <section className="community-section" aria-labelledby="reviews-title">
      <Heading as="h2" id="reviews-title" size="6">
        {t("reviews.title")}
      </Heading>
      {error && <ErrorNotice message={error} />}
      {!data && !error && <Loading message={t("reviews.loading")} />}
      {data && (
        <>
          <div className="review-summary">
            <Stars value={data.summary.ratingAverage ?? 0} />
            <Text weight="bold">
              {data.summary.ratingCount
                ? t("reviews.averageScore", {
                    score: number(data.summary.ratingAverage),
                    max: 5,
                  })
                : t("reviews.empty")}
            </Text>
            <Text>
              {t("reviews.reviewCount", { count: data.summary.ratingCount })}
            </Text>
          </div>
          {data.summary.surfaceCount > 0 && (
            <div className="surface-votes">
              <Heading as="h3" size="4">
                {t("reviews.surfaceVotes")}
              </Heading>
              <ul>
                {data.summary.surfaceVotes.map((count, index) => (
                  <li key={index}>
                    <span>{getSurface(index + 1, locale).label}</span>
                    <span>{count}</span>
                  </li>
                ))}
              </ul>
              <Text as="p" size="2">
                {t("reviews.surfaceAverage", {
                  score: number(data.summary.surfaceAverage),
                })}
              </Text>
            </div>
          )}
          <ul className="review-list">
            {data.reviews.map((review) => (
              <li key={review._id}>
                <div className="review-author">
                  <Text weight="bold">{review.authorName}</Text>
                  <Stars value={review.rating} />
                </div>
                {review.visitDate && (
                  <Text as="p" size="2">
                    {t("reviews.visited", {
                      date: new Intl.DateTimeFormat(locale).format(
                        new Date(`${review.visitDate}T12:00:00Z`),
                      ),
                    })}
                  </Text>
                )}
                <p className="description">{review.comment}</p>
                <div className="review-observations">
                  {review.waterQuality != null && (
                    <Text>
                      {t("reviews.waterObservation", {
                        score: review.waterQuality,
                      })}
                    </Text>
                  )}
                  {review.sandQuality != null && (
                    <Text>{getSurface(review.sandQuality, locale).label}</Text>
                  )}
                </div>
                {session && (
                  <ReportButton targetType="review" targetId={review._id} />
                )}
              </li>
            ))}
          </ul>
          {data.total > 20 && (
            <div className="review-actions">
              <Button
                variant="soft"
                disabled={page === 1}
                onClick={() => setPage((value) => value - 1)}
              >
                {t("reviews.previous")}
              </Button>
              <Text>
                {page} / {Math.ceil(data.total / 20)}
              </Text>
              <Button
                variant="soft"
                disabled={page * 20 >= data.total}
                onClick={() => setPage((value) => value + 1)}
              >
                {t("reviews.next")}
              </Button>
            </div>
          )}
          {saved && (
            <Text as="p" role="status">
              {t("reviews.saved")}
            </Text>
          )}
          {session ? (
            <ReviewForm
              key={`${session.user.id}:${data.mine?._id ?? "new"}`}
              mine={data.mine}
              onSave={save}
              saving={saving}
            />
          ) : (
            <Button asChild variant="soft">
              <Link
                href={`/login?next=${encodeURIComponent(`/beaches/${id}`)}`}
              >
                {t("reviews.signIn")}
              </Link>
            </Button>
          )}
        </>
      )}
    </section>
  );
}
