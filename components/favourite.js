"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@radix-ui/themes";
import { faHeart } from "@fortawesome/free-solid-svg-icons";
import { useTranslations } from "next-intl";
import { authClient } from "../lib/auth-client";
import { apiRequest } from "../lib/client.mjs";
import { ErrorNotice } from "./ui";
import Icon from "./icon";

export default function Favourite({ id }) {
  const t = useTranslations("favourites");
  const { data: session, isPending } = authClient.useSession();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    setBusy(true);
    setError(null);
    apiRequest(`/${id}/favourite`, { signal: controller.signal }).then(
      (result) => {
        setSaved(result.saved);
        setBusy(false);
      },
      (error) => {
        if (error.name !== "AbortError") {
          setError(error);
          setBusy(false);
        }
      },
    );
    return () => controller.abort();
  }, [id, session?.user.id, retry]);
  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const result = await apiRequest(`/${id}/favourite`, {
        method: saved ? "DELETE" : "PUT",
      });
      setSaved(result.saved);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  }
  if (isPending) return null;
  if (!session)
    return (
      <Button variant="soft" asChild>
        <Link href={`/login?next=${encodeURIComponent(`/beaches/${id}`)}`}>
          {t("signIn")}
        </Link>
      </Button>
    );
  return (
    <div className="favourite-control">
      {error && <ErrorNotice message={error} />}
      <Button
        variant="soft"
        loading={busy}
        aria-pressed={saved}
        onClick={error ? () => setRetry((value) => value + 1) : toggle}
      >
        <Icon icon={faHeart} />
        {t(error ? "retry" : saved ? "remove" : "save")}
      </Button>
    </div>
  );
}
