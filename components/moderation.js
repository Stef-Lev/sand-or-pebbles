"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Heading, Text } from "@radix-ui/themes";
import { useTranslations } from "next-intl";
import { jsonRequest } from "../lib/client.mjs";
import { Loading, ErrorNotice } from "./ui";
import AuthRequired from "./auth-required";

function Queue() {
  const t = useTranslations("moderation");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    jsonRequest("/api/moderation", { signal: controller.signal }).then(
      setData,
      (error) => {
        if (error.name !== "AbortError") setError(error);
      },
    );
    return () => controller.abort();
  }, [refresh]);
  async function act(id, action) {
    setBusy(true);
    setError(null);
    try {
      await jsonRequest("/api/moderation", {
        method: "PATCH",
        body: JSON.stringify({ id, action }),
      });
      setRefresh((n) => n + 1);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="community-section">
      <Heading as="h1" size="7">
        {t("title")}
      </Heading>
      {error && <ErrorNotice message={error} />}
      {!data && !error && <Loading />}
      {data?.length === 0 && <Text as="p">{t("empty")}</Text>}
      <ul className="review-list">
        {data?.map((report) => (
          <li key={report._id}>
            <Heading as="h2" size="4">
              {t(`reasons.${report.reason}`)}
            </Heading>
            <Text as="p">{report.details}</Text>
            <Text as="p" size="2">
              {t(report.status === "open" ? "statusOpen" : "statusResolved")}
            </Text>
            {report.target ? (
              <>
                <Link
                  href={`/beaches/${report.targetType === "beach" ? report.targetId : report.target.beachId}`}
                >
                  {t("viewTarget")}
                </Link>
                <p className="description">
                  {report.targetType === "beach"
                    ? `${report.target.title}\n${report.target.description ?? ""}`
                    : report.target.comment}
                </p>
                <div className="review-actions">
                  <Button
                    disabled={busy}
                    color="bronze"
                    onClick={() =>
                      act(report._id, report.target.hidden ? "restore" : "hide")
                    }
                  >
                    {t(report.target.hidden ? "restore" : "hide")}
                  </Button>
                  <Button
                    disabled={busy}
                    variant="soft"
                    onClick={() => act(report._id, "dismiss")}
                  >
                    {t("dismiss")}
                  </Button>
                </div>
              </>
            ) : (
              <Button
                disabled={busy}
                onClick={() => act(report._id, "dismiss")}
              >
                {t("dismiss")}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
export default function Moderation() {
  return (
    <AuthRequired returnTo="/moderation">
      <Queue />
    </AuthRequired>
  );
}
