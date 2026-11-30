"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Text } from "@radix-ui/themes";
import { useTranslations } from "next-intl";
import { authClient, requireAuthSuccess } from "../lib/auth-client";
import { PASSWORD_MIN_LENGTH } from "../lib/account-fields.mjs";
import { RequestError } from "../lib/validation.mjs";
import { ErrorNotice, FormPage, SuccessNotice } from "./ui";
import { PasswordInput, TextInput } from "./form-controls";

export default function PasswordRecovery({ token, reset = false }) {
  const t = useTranslations();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (reset) {
        if (password !== confirmation)
          throw new RequestError("errors.passwordMismatch");
        requireAuthSuccess(
          await authClient.resetPassword({ token, newPassword: password }),
        );
        setPassword("");
        setConfirmation("");
      } else {
        requireAuthSuccess(
          await authClient.requestPasswordReset({
            email: email.trim().toLowerCase(),
          }),
        );
      }
      setDone(true);
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormPage
      title={t(reset ? "account.resetTitle" : "account.forgotTitle")}
      intro={t(reset ? "account.resetIntro" : "account.forgotIntro")}
    >
      {error && <ErrorNotice message={error} />}
      {reset && !token && !done && (
        <ErrorNotice message={t("account.invalidLink")} />
      )}
      {done ? (
        <SuccessNotice
          message={t(reset ? "account.resetDone" : "account.forgotDone")}
        />
      ) : (
        <form className="account-form" onSubmit={submit}>
          <fieldset disabled={busy || (reset && !token)}>
            {reset ? (
              <>
                <PasswordInput
                  id="reset-password"
                  label={t("fields.newPassword")}
                  autoComplete="new-password"
                  minLength={PASSWORD_MIN_LENGTH}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <PasswordInput
                  id="reset-confirm"
                  label={t("fields.confirmNewPassword")}
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                />
                <Text as="p" size="2">
                  {t("auth.passwordHelp", { min: PASSWORD_MIN_LENGTH })}
                </Text>
              </>
            ) : (
              <>
                <TextInput
                  id="recovery-email"
                  label={t("fields.email")}
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </>
            )}
          </fieldset>
          <Button type="submit" loading={busy} disabled={reset && !token}>
            {t(reset ? "account.resetButton" : "account.forgotButton")}
          </Button>
        </form>
      )}
      <Text as="p" className="account-switch">
        <Link href="/login">{t("common.signIn")}</Link>
      </Text>
    </FormPage>
  );
}
