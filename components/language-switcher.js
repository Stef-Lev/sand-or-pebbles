"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Select } from "@radix-ui/themes";
import { faGlobe } from "@fortawesome/free-solid-svg-icons";
import { LOCALE_COOKIE, requestLocale } from "../lib/i18n.mjs";
import { RequestError } from "../lib/validation.mjs";
import Icon from "./icon";
import { ErrorNotice } from "./ui";

export default function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("locale");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(null);

  function change(value) {
    setError(null);
    let stored;
    try {
      document.cookie = `${LOCALE_COOKIE}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      stored = requestLocale(new Headers({ cookie: document.cookie }));
    } catch (error) {
      if (error.name !== "SecurityError") throw error;
      setError(new RequestError("errors.localeCookie"));
      return;
    }
    if (stored !== value) {
      setError(new RequestError("errors.localeCookie"));
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="language-switcher">
      <div className="language-control">
        <Icon icon={faGlobe} />
        <label htmlFor="app-language">{t("label")}</label>
        <Select.Root value={locale} onValueChange={change} disabled={pending}>
          <Select.Trigger id="app-language" />
          <Select.Content>
            <Select.Item value="en">{t("english")}</Select.Item>
            <Select.Item value="el">{t("greek")}</Select.Item>
          </Select.Content>
        </Select.Root>
      </div>
      {error && <ErrorNotice message={error} />}
    </div>
  );
}
