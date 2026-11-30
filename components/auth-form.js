"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Text } from "@radix-ui/themes";
import { authClient, requireAuthSuccess } from "../lib/auth-client";
import {
  PASSWORD_MIN_LENGTH,
  validateProfile,
  safeReturnTo,
} from "../lib/account-fields.mjs";
import { ErrorNotice, FormPage } from "./ui";
import { PasswordInput, TextInput } from "./form-controls";
import { useTranslations } from "next-intl";
import { RequestError } from "../lib/validation.mjs";

export default function AuthForm({ mode, returnTo }) {
  const t = useTranslations();
  const registering = mode === "register";
  const router = useRouter();
  const [values, setValues] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const destination = safeReturnTo(returnTo);

  function change(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (registering && values.password !== values.confirmPassword) {
        throw new RequestError("errors.passwordMismatch");
      }
      const credentials = {
        email: values.email.trim().toLowerCase(),
        password: values.password,
      };
      requireAuthSuccess(
        registering
          ? await authClient.signUp.email({
              ...credentials,
              ...validateProfile({ name: values.name }),
            })
          : await authClient.signIn.email(credentials),
      );
      router.replace(destination);
      router.refresh();
    } catch (error) {
      setError(error);
      setSaving(false);
    }
  }

  return (
    <FormPage
      className="auth-page"
      eyebrow={t("auth.eyebrow")}
      title={t(registering ? "common.createAccount" : "auth.welcome")}
      intro={t(registering ? "auth.registerIntro" : "auth.loginIntro")}
    >
      <form onSubmit={submit} className="account-form">
        {error && <ErrorNotice message={error} />}
        <fieldset disabled={saving}>
          {registering && (
            <TextInput
              id="name"
              label={t("fields.name")}
              autoComplete="nickname"
              required
              minLength={2}
              maxLength={60}
              value={values.name}
              onChange={(event) => change("name", event.target.value)}
            />
          )}
          <TextInput
            id="email"
            label={t("fields.email")}
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={values.email}
            onChange={(event) => change("email", event.target.value)}
          />
          <PasswordInput
            id="password"
            label={t("fields.password")}
            autoComplete={registering ? "new-password" : "current-password"}
            minLength={PASSWORD_MIN_LENGTH}
            value={values.password}
            onChange={(event) => change("password", event.target.value)}
          />
          {registering && (
            <>
              <Text as="p" size="2" color="gray">
                {t("auth.passwordHelp", { min: PASSWORD_MIN_LENGTH })}
              </Text>
              <PasswordInput
                id="confirmPassword"
                label={t("fields.confirmPassword")}
                autoComplete="new-password"
                value={values.confirmPassword}
                onChange={(event) =>
                  change("confirmPassword", event.target.value)
                }
              />
            </>
          )}
        </fieldset>
        <div className="auth-actions">
          <Button type="submit" loading={saving}>
            {t(registering ? "common.createAccountSubmit" : "common.signIn")}
          </Button>
          {!registering && (
            <Link href="/forgot-password">{t("account.forgotLink")}</Link>
          )}
        </div>
      </form>
      <Text as="p" className="account-switch">
        {t(registering ? "auth.alreadyAccount" : "auth.newHere")}{" "}
        <Link
          href={`/${registering ? "login" : "register"}?next=${encodeURIComponent(destination)}`}
        >
          {t(registering ? "common.signIn" : "common.createAccount")}
        </Link>
      </Text>
    </FormPage>
  );
}
