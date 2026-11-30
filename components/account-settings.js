"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Heading, Text } from "@radix-ui/themes";
import { useTranslations } from "next-intl";
import { authClient, requireAuthSuccess } from "../lib/auth-client";
import { ErrorNotice, SuccessNotice } from "./ui";
import { PasswordInput } from "./form-controls";

export default function AccountSettings({ user }) {
  const t = useTranslations("account");
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);

  async function resend() {
    setBusy("resend");
    setError(null);
    setSent(false);
    try {
      requireAuthSuccess(
        await authClient.sendVerificationEmail({ email: user.email }),
      );
      setSent(true);
    } catch (error) {
      setError(error);
    } finally {
      setBusy("");
    }
  }

  async function remove(event) {
    event.preventDefault();
    if (!window.confirm(t("deleteConfirm"))) return;
    setBusy("delete");
    setError(null);
    try {
      requireAuthSuccess(await authClient.deleteUser({ password }));
      router.replace("/");
      router.refresh();
    } catch (error) {
      setError(error);
      setBusy("");
    }
  }

  return (
    <section className="account-form account-settings">
      <Heading as="h2" size="5">
        {t("settings")}
      </Heading>
      {error && <ErrorNotice message={error} />}
      {sent && <SuccessNotice message={t("verificationSent")} />}
      <Text as="p">{t(user.emailVerified ? "verified" : "unverified")}</Text>
      {!user.emailVerified && (
        <Button
          type="button"
          disabled={Boolean(busy)}
          onClick={resend}
          loading={busy === "resend"}
        >
          {t("resend")}
        </Button>
      )}
      <a href="/api/account/export" download>
        {t("export")}
      </a>
      <form className="account-form" onSubmit={remove}>
        <Heading as="h3" size="4">
          {t("deleteTitle")}
        </Heading>
        <Text as="p">{t("deleteWarning")}</Text>
        <PasswordInput
          id="delete-password"
          label={t("deletePassword")}
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button
          type="submit"
          color="red"
          disabled={Boolean(busy)}
          loading={busy === "delete"}
        >
          {t("deleteButton")}
        </Button>
      </form>
    </section>
  );
}
