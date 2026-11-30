"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@radix-ui/themes";
import { useTranslations } from "next-intl";
import { authClient, requireAuthSuccess } from "../lib/auth-client";
import { ErrorNotice, Loading } from "./ui";

export default function SignOut({ automatic = false }) {
  const t = useTranslations();
  const router = useRouter();
  const inFlight = useRef(false);
  const [pending, setPending] = useState(automatic);
  const [error, setError] = useState(null);
  const signOut = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      requireAuthSuccess(await authClient.signOut());
      router.replace("/");
      router.refresh();
    } catch (error) {
      setError(error);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }, [router]);

  useEffect(() => {
    if (automatic) void signOut();
  }, [automatic, signOut]);

  if (automatic && !error) return <Loading message={t("auth.signingOut")} />;
  return (
    <div className="sign-out">
      {error && <ErrorNotice message={error} />}
      <Button type="button" variant="soft" loading={pending} onClick={signOut}>
        {t(automatic ? "common.tryAgain" : "nav.signOut")}
      </Button>
    </div>
  );
}
