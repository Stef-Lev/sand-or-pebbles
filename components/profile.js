"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Avatar,
  Button,
  Callout,
  Heading,
  Text,
  TextArea,
} from "@radix-ui/themes";
import { authClient, requireAuthSuccess } from "../lib/auth-client";
import {
  PASSWORD_MIN_LENGTH,
  validateProfile,
} from "../lib/account-fields.mjs";
import AuthRequired from "./auth-required";
import { ErrorNotice, Loading, SuccessNotice } from "./ui";
import { PasswordInput, TextInput } from "./form-controls";
import { useBeaches } from "./use-beaches";
import { useTranslations } from "next-intl";
import { RequestError } from "../lib/validation.mjs";
import ImageInput from "./image-input";
import SignOut from "./sign-out";
import CommunityProfile from "./community-profile";
import AccountSettings from "./account-settings";

function ProfileFields({ user }) {
  const t = useTranslations();
  const [values, setValues] = useState({
    name: user.name,
    image: user.image ?? "",
    bio: user.bio ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function change(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setSuccess("");
  }

  async function submit(event) {
    event.preventDefault();
    if (saving || uploading) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const data = validateProfile(values);
      requireAuthSuccess(await authClient.updateUser(data));
      setValues(data);
      setSuccess("profile.updated");
    } catch (error) {
      setError(error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="account-form" onSubmit={submit}>
      <Heading as="h2" size="5">
        {t("profile.details")}
      </Heading>
      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={t(success)} />}
      <fieldset disabled={saving || uploading}>
        <TextInput
          id="profile-name"
          label={t("fields.name")}
          autoComplete="nickname"
          required
          minLength={2}
          maxLength={60}
          value={values.name}
          onChange={(event) => change("name", event.target.value)}
        />
        <ImageInput
          id="profile-image"
          purpose="profile"
          value={values.image}
          disabled={saving}
          onBusyChange={setUploading}
          onChange={(value) => change("image", value)}
        />
        <label htmlFor="profile-bio">{t("fields.bio")}</label>
        <TextArea
          id="profile-bio"
          rows={4}
          maxLength={280}
          value={values.bio}
          onChange={(event) => change("bio", event.target.value)}
        />
        <Text as="p" size="2" color="gray">
          {t("common.characters", { count: values.bio.length, max: 280 })}
        </Text>
      </fieldset>
      <Button type="submit" loading={saving} disabled={uploading}>
        {t("profile.save")}
      </Button>
    </form>
  );
}

function PasswordForm() {
  const t = useTranslations();
  const [values, setValues] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function change(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setSuccess("");
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      if (values.newPassword !== values.confirmPassword)
        throw new RequestError("errors.passwordMismatch");
      requireAuthSuccess(
        await authClient.changePassword({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
          revokeOtherSessions: true,
        }),
      );
      setValues({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setSuccess("profile.passwordChanged");
    } catch (error) {
      setError(error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="account-form" onSubmit={submit}>
      <Heading as="h2" size="5">
        {t("profile.changePassword")}
      </Heading>
      {error && <ErrorNotice message={error} />}
      {success && <SuccessNotice message={t(success)} />}
      <fieldset disabled={saving}>
        <PasswordInput
          id="current-password"
          label={t("fields.currentPassword")}
          autoComplete="current-password"
          value={values.currentPassword}
          onChange={(event) => change("currentPassword", event.target.value)}
        />
        <PasswordInput
          id="new-password"
          label={t("fields.newPassword")}
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          value={values.newPassword}
          onChange={(event) => change("newPassword", event.target.value)}
        />
        <PasswordInput
          id="confirm-new-password"
          label={t("fields.confirmNewPassword")}
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={(event) => change("confirmPassword", event.target.value)}
        />
        <Text as="p" size="2" color="gray">
          {t("profile.passwordHelp", { min: PASSWORD_MIN_LENGTH })}
        </Text>
      </fieldset>
      <Button type="submit" loading={saving}>
        {t("profile.changePassword")}
      </Button>
    </form>
  );
}

function MyBeaches() {
  const t = useTranslations();
  const { data, loading, error } = useBeaches("?mine=true");
  return (
    <section className="profile-section">
      <Heading as="h2" size="5">
        {t("profile.myBeaches")}
      </Heading>
      {loading && <Loading />}
      {error && <ErrorNotice message={error} />}
      {data?.length === 0 && <Text as="p">{t("profile.empty")}</Text>}
      <ul className="contribution-list">
        {data?.map((beach) => (
          <li key={beach._id}>
            <Link href={`/beaches/${beach._id}`}>{beach.title}</Link>
            <Text as="p" size="2" color="gray">
              {beach.location}
            </Text>
          </li>
        ))}
      </ul>
      <Button asChild variant="soft">
        <Link href="/beaches/new">{t("common.addABeach")}</Link>
      </Button>
    </section>
  );
}

function ProfileContent() {
  const t = useTranslations();
  const { data: session } = authClient.useSession();
  if (!session) return null;
  const { user } = session;
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <>
      <div className="profile-header">
        <Avatar
          size="6"
          radius="full"
          src={user.image || undefined}
          fallback={initials}
          alt={t("profile.photoAlt")}
        />
        <div>
          <Text as="p" className="eyebrow">
            {t("auth.eyebrow")}
          </Text>
          <Heading as="h1" size="8">
            {t("common.profile")}
          </Heading>
          <Text as="p" size="5">
            {user.name}
          </Text>
          <Text as="p" size="2" color="gray">
            {user.email}
          </Text>
        </div>
      </div>
      {!user.emailVerified && (
        <Callout.Root>
          <Callout.Text>{t("profile.unverified")}</Callout.Text>
        </Callout.Root>
      )}
      <section className="profile-section">
        <ProfileFields user={user} />
      </section>
      <section className="profile-section">
        <PasswordForm />
      </section>
      <MyBeaches />
      <CommunityProfile />
      <section className="profile-section">
        <AccountSettings user={user} />
      </section>
      <div className="profile-section">
        <SignOut />
      </div>
    </>
  );
}

export default function Profile() {
  return (
    <div className="profile-page">
      <AuthRequired>
        <ProfileContent />
      </AuthRequired>
    </div>
  );
}
