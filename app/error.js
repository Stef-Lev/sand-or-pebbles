"use client";

import { Button } from "@radix-ui/themes";
import { ErrorNotice } from "../components/ui";
import { useTranslations } from "next-intl";

export default function ErrorPage({ reset }) {
  const t = useTranslations();
  return (
    <>
      <ErrorNotice message={t("errors.generic")} />
      <Button onClick={reset} mt="3">
        {t("common.tryAgain")}
      </Button>
    </>
  );
}
