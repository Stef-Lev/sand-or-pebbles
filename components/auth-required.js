"use client";

import Link from "next/link";
import { Button, Text } from "@radix-ui/themes";
import { authClient } from "../lib/auth-client";
import { safeReturnTo } from "../lib/account-fields.mjs";
import { ErrorNotice, Loading } from "./ui";
import { useTranslations } from "next-intl";

export default function AuthRequired({ children, returnTo = "/profile" }) {
  const t = useTranslations();
  const { data, isPending, error } = authClient.useSession();
  if (isPending) return <Loading message={t("auth.checking")} />;
  if (error) return <ErrorNotice message={error} />;
  if (!data) {
    return (
      <div className="sign-in-prompt">
        <Text as="p">{t("auth.required")}</Text>
        <Button asChild>
          <Link
            href={`/login?next=${encodeURIComponent(safeReturnTo(returnTo))}`}
          >
            {t("common.signIn")}
          </Link>
        </Button>
      </div>
    );
  }
  return children;
}
