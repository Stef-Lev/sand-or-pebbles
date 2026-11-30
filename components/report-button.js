"use client";

import { useState } from "react";
import { Button, Dialog, Select, TextArea, Text } from "@radix-ui/themes";
import { useTranslations } from "next-intl";
import { jsonRequest } from "../lib/client.mjs";
import { reportReasons } from "../lib/community-fields.mjs";
import { ErrorNotice } from "./ui";

export default function ReportButton({ targetType, targetId }) {
  const t = useTranslations("moderation");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("inaccurate");
  const [details, setDetails] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSent(false);
    try {
      await jsonRequest("/api/reports", {
        method: "POST",
        body: JSON.stringify({ targetType, targetId, reason, details }),
      });
      setSent(true);
      setOpen(false);
    } catch (error) {
      setError(error);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger>
          <Button variant="ghost" size="1">
            {t("report")}
          </Button>
        </Dialog.Trigger>
        <Dialog.Content maxWidth="450px">
          <Dialog.Title>{t("reportTitle")}</Dialog.Title>
          <Dialog.Description>{t("reportHelp")}</Dialog.Description>
          <form className="report-form" onSubmit={submit}>
            {error && <ErrorNotice message={error} />}
            <fieldset disabled={saving}>
              <label>
                {t("reason")}
                <Select.Root value={reason} onValueChange={setReason}>
                  <Select.Trigger aria-label={t("reason")} />
                  <Select.Content>
                    {reportReasons.map((key) => (
                      <Select.Item value={key} key={key}>
                        {t(`reasons.${key}`)}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select.Root>
              </label>
              <label>
                {t("details")}
                <TextArea
                  rows={3}
                  maxLength={1000}
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                />
              </label>
            </fieldset>
            <Button type="submit" loading={saving}>
              {t("send")}
            </Button>
          </form>
        </Dialog.Content>
      </Dialog.Root>
      {sent && (
        <Text size="2" role="status">
          {t("sent")}
        </Text>
      )}
    </>
  );
}
