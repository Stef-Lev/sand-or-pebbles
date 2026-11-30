"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Flex, Text, TextArea, TextField } from "@radix-ui/themes";
import { apiRequest } from "../lib/client.mjs";
import { getSurface } from "../lib/beach-data.mjs";
import { RequestError, validateBeach } from "../lib/validation.mjs";
import { useBeaches } from "./use-beaches";
import { ErrorNotice, FormPage, Loading, WaterRating } from "./ui";
import { SelectInput, TextInput } from "./form-controls";
import SurfaceSlider from "./surface-slider";
import AuthRequired from "./auth-required";
import { authClient } from "../lib/auth-client";
import { canManageBeach } from "../lib/account-fields.mjs";
import { useLocale, useTranslations } from "next-intl";
import ImageInput from "./image-input";
import { REGIONS } from "../lib/catalog.mjs";
import { FacilityPicker } from "./beach-facilities";

function FormFields({ beach, id }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [values, setValues] = useState({
    title: beach?.title ?? "",
    location: beach?.location ?? "",
    imageUrl: beach?.imageUrl ?? "",
    description: beach?.description ?? "",
    sandQuality: beach ? (beach.sandQuality ?? null) : 3,
    waterQuality: beach?.waterQuality ?? null,
    region: beach?.region ?? "",
    latitude: beach?.latitude ?? "",
    longitude: beach?.longitude ?? "",
    facilities: beach?.facilities ?? [],
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const surface = getSurface(values.sandQuality, locale);
  const busy = saving || uploading;

  function change(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setSaving(true);
    try {
      const data = validateBeach(values);
      await apiRequest(id ? `/${id}` : "", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(data),
      });
      router.push("/beaches");
    } catch (error) {
      setError(error);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="beach-form">
      {error && <ErrorNotice message={error} />}
      <fieldset disabled={busy}>
        <TextInput
          id="title"
          label={`${t("fields.title")} *`}
          name="title"
          required
          value={values.title}
          onChange={(event) => change("title", event.target.value)}
        />
        <TextInput
          id="location"
          label={`${t("fields.location")} *`}
          name="location"
          required
          placeholder={t("fields.locationPlaceholder")}
          value={values.location}
          onChange={(event) => change("location", event.target.value)}
        />
        <SelectInput
          id="region"
          label={t("catalog.region")}
          name="region"
          disabled={busy}
          value={values.region}
          onChange={(value) => change("region", value)}
          emptyLabel={t("common.notRecorded")}
          options={REGIONS.map((region) => ({
            value: region,
            label: t(`catalog.regions.${region}`),
          }))}
        />
        <fieldset
          className="coordinate-fields"
          aria-describedby="coordinates-help"
        >
          <legend>{t("catalog.coordinates")}</legend>
          {["latitude", "longitude"].map((field) => (
            <label key={field} htmlFor={field}>
              {t(`catalog.${field}`)}
              <TextField.Root
                id={field}
                name={field}
                type="number"
                step="any"
                value={values[field]}
                onChange={(event) =>
                  change(
                    field,
                    event.target.value === "" ? "" : Number(event.target.value),
                  )
                }
              />
            </label>
          ))}
        </fieldset>
        <Text as="p" size="2" color="gray" id="coordinates-help">
          {t("catalog.coordinatesHelp")}
        </Text>
        <FacilityPicker
          value={values.facilities}
          onChange={(value) => change("facilities", value)}
          disabled={busy}
        />
        <Text as="p" size="2" color="gray">
          {t("catalog.facilitiesHelp")}
        </Text>
        <ImageInput
          id="imageUrl"
          purpose="beach"
          value={values.imageUrl}
          disabled={saving}
          onBusyChange={setUploading}
          onChange={(value) => change("imageUrl", value)}
        />

        <Text as="p" size="2" color="gray">
          {t("catalog.ownerRatingsHelp")}
        </Text>
        <WaterRating
          value={values.waterQuality}
          onChange={(value) => change("waterQuality", value)}
          disabled={busy}
        />
        <Text as="p" size="2" color="gray" id="water-help">
          {t("beaches.waterHelp")}
        </Text>

        <fieldset
          className="surface-field"
          disabled={busy}
          aria-describedby="surface-help"
        >
          <legend>{t("fields.sandQuality")}</legend>
          {surface ? (
            <SurfaceSlider
              value={values.sandQuality}
              onChange={(value) => change("sandQuality", value)}
              disabled={busy}
              name="sandQuality"
              describedBy="surface-help"
            />
          ) : (
            <Text as="p" role="status">
              {t("common.notRecorded")}
            </Text>
          )}
          <Flex mt="2">
            <Button
              type="button"
              size="1"
              variant="ghost"
              disabled={busy}
              onClick={() => change("sandQuality", surface ? null : 3)}
            >
              {t(surface ? "beaches.clearSurface" : "beaches.recordSurface")}
            </Button>
          </Flex>
        </fieldset>
        <Text as="p" size="2" color="gray" id="surface-help">
          {t("beaches.surfaceHelp")}
        </Text>

        <label htmlFor="description">{t("fields.description")}</label>
        <TextArea
          id="description"
          name="description"
          rows={5}
          maxLength={280}
          value={values.description}
          onChange={(event) => change("description", event.target.value)}
        />
        <Text as="p" size="2" color="gray">
          {t("common.characters", {
            count: values.description.length,
            max: 280,
          })}
        </Text>
      </fieldset>
      <Flex gap="3" wrap="wrap">
        <Button type="submit" loading={saving} disabled={uploading}>
          {t(id ? "beaches.update" : "common.addBeach")}
        </Button>
        <Button variant="soft" disabled={busy} asChild>
          <Link href={id ? `/beaches/${id}` : "/beaches"}>
            {t("common.cancel")}
          </Link>
        </Button>
      </Flex>
    </form>
  );
}

function EditForm({ id }) {
  const { data: session } = authClient.useSession();
  const { data, loading, error } = useBeaches(`/${id}`);
  if (loading) return <Loading />;
  if (error) return <ErrorNotice message={error} />;
  if (!canManageBeach(data, session?.user)) {
    return (
      <ErrorNotice message={new RequestError("errors.editOwnerOnly", 403)} />
    );
  }
  return <FormFields key={id} beach={data} id={id} />;
}

export default function BeachForm({ id }) {
  const t = useTranslations();
  return (
    <FormPage
      eyebrow={t("beaches.formEyebrow")}
      title={t(id ? "beaches.edit" : "common.addBeach")}
      intro={t(id ? "beaches.editIntro" : "beaches.addIntro")}
    >
      <AuthRequired returnTo={id ? `/beaches/${id}/edit` : "/beaches/new"}>
        {id ? <EditForm id={id} /> : <FormFields />}
      </AuthRequired>
    </FormPage>
  );
}
