"use client";

import { useRef, useState } from "react";
import { Button, Text } from "@radix-ui/themes";
import { useTranslations } from "next-intl";
import { faUpload } from "@fortawesome/free-solid-svg-icons";
import { jsonRequest } from "../lib/client.mjs";
import {
  IMAGE_ACCEPT,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MB,
} from "../lib/image-config.mjs";
import { RequestError } from "../lib/validation.mjs";
import { ErrorNotice } from "./ui";
import Icon from "./icon";
import { TextInput } from "./form-controls";

export default function ImageInput({
  id,
  purpose,
  value,
  onChange,
  disabled,
  onBusyChange,
}) {
  const t = useTranslations();
  const picker = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [uploadedUrl, setUploadedUrl] = useState("");

  async function upload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    setUploadedUrl("");
    setUploading(true);
    onBusyChange(true);
    try {
      if (file.size > MAX_IMAGE_BYTES) {
        throw new RequestError("errors.uploadSize", 413, { max: MAX_IMAGE_MB });
      }
      const body = new FormData();
      body.set("purpose", purpose);
      body.set("file", file);
      const data = await jsonRequest("/api/images", { method: "POST", body });
      onChange(data.url);
      setUploadedUrl(data.url);
    } catch (error) {
      setError(error);
    } finally {
      setUploading(false);
      onBusyChange(false);
    }
  }

  return (
    <div className="image-input" aria-busy={uploading}>
      <TextInput
        id={id}
        label={t(purpose === "profile" ? "fields.image" : "fields.imageUrl")}
        name={purpose === "profile" ? "image" : "imageUrl"}
        type="url"
        value={value}
        disabled={disabled || uploading}
        maxLength={purpose === "profile" ? 2048 : undefined}
        placeholder={t("fields.urlPlaceholder")}
        aria-describedby={`${id}-help`}
        onChange={(event) => {
          setError(null);
          onChange(event.target.value);
        }}
      />
      <input
        ref={picker}
        type="file"
        accept={IMAGE_ACCEPT}
        hidden
        aria-label={t("images.upload")}
        disabled={disabled || uploading}
        onChange={upload}
      />
      <Button
        type="button"
        variant="soft"
        loading={uploading}
        disabled={disabled}
        onClick={() => picker.current.click()}
      >
        <Icon icon={faUpload} />
        {t("images.upload")}
      </Button>
      <Text as="p" size="2" color="gray" id={`${id}-help`}>
        {t("images.help", { max: MAX_IMAGE_MB })}
      </Text>
      <Text as="p" size="2" role="status">
        {uploading
          ? t("images.uploading")
          : uploadedUrl && value === uploadedUrl
            ? t("images.uploaded")
            : null}
      </Text>
      {error && <ErrorNotice message={error} />}
      {uploadedUrl && value === uploadedUrl && (
        <img
          className={`upload-preview ${purpose}`}
          src={uploadedUrl}
          alt={t("images.preview")}
          onError={() => setError(new RequestError("errors.imagePreview"))}
        />
      )}
    </div>
  );
}
