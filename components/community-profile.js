"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heading, Text, Button } from "@radix-ui/themes";
import { useTranslations } from "next-intl";
import { jsonRequest } from "../lib/client.mjs";
import { ErrorNotice, Loading } from "./ui";
import { Stars } from "./reviews";

export default function CommunityProfile() {
  const t = useTranslations();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    jsonRequest("/api/community/profile", { signal: controller.signal }).then(
      setData,
      (error) => {
        if (error.name !== "AbortError") setError(error);
      },
    );
    return () => controller.abort();
  }, [retry]);
  return (
    <>
      <section className="profile-section">
        <Heading as="h2" size="5">
          {t("favourites.title")}
        </Heading>
        {error && (
          <>
            <ErrorNotice message={error} />
            <Button
              variant="soft"
              onClick={() => setRetry((value) => value + 1)}
            >
              {t("common.tryAgain")}
            </Button>
          </>
        )}
        {!data && !error && <Loading />}
        {data?.favourites.length === 0 && (
          <Text as="p">{t("favourites.empty")}</Text>
        )}
        <ul className="contribution-list">
          {data?.favourites.map((beach) => (
            <li key={beach._id}>
              <Link href={`/beaches/${beach._id}`}>{beach.title}</Link>
              <Text as="p">{beach.location}</Text>
            </li>
          ))}
        </ul>
      </section>
      <section className="profile-section">
        <Heading as="h2" size="5">
          {t("reviews.mine")}
        </Heading>
        {data?.reviews.length === 0 && (
          <Text as="p">{t("reviews.mineEmpty")}</Text>
        )}
        <ul className="contribution-list">
          {data?.reviews.map((review) => (
            <li key={review._id}>
              <Link href={`/beaches/${review.beachId}`}>
                {t("reviews.viewBeach")}
              </Link>{" "}
              <Stars value={review.rating} />
              <p className="description">{review.comment}</p>
              {review.hidden && <Text as="p">{t("reviews.hidden")}</Text>}
            </li>
          ))}
        </ul>
      </section>
      {data?.moderator && (
        <section className="profile-section">
          <Button asChild>
            <Link href="/moderation">{t("moderation.title")}</Link>
          </Button>
        </section>
      )}
    </>
  );
}
