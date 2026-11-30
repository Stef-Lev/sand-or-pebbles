"use client";

import { authClient } from "../lib/auth-client";
import { ErrorNotice } from "./ui";
import { useTranslations } from "next-intl";

export default function AccountServiceNotice() {
  const t = useTranslations("errors");
  const { error } = authClient.useSession();
  if (!error) return null;

  return (
    <div className="account-service-notice">
      <ErrorNotice message={t("accountUnavailable")} />
    </div>
  );
}
