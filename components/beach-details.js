"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertDialog, Button, Flex, Heading, Text } from "@radix-ui/themes";
import { useBeaches } from "./use-beaches";
import { apiRequest } from "../lib/client.mjs";
import {
  BackLink,
  BeachImage,
  BeachInsights,
  ErrorNotice,
  Loading,
} from "./ui";
import { authClient } from "../lib/auth-client";
import { canManageBeach } from "../lib/account-fields.mjs";
import { useTranslations } from "next-intl";
import BeachReviews from "./reviews";
import Favourite from "./favourite";
import ReportButton from "./report-button";
import BeachMap, { DirectionsLink } from "./beach-map";
import BeachFacilities from "./beach-facilities";

export default function BeachDetails({ id }) {
  const t = useTranslations();
  const { data: session } = authClient.useSession();
  const { data: beach, loading, error } = useBeaches(`/${id}`);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [community, setCommunity] = useState(null);
  const router = useRouter();

  async function deleteBeach() {
    setDeleting(true);
    setDeleteError("");
    try {
      await apiRequest(`/${id}`, { method: "DELETE" });
      router.push("/beaches");
    } catch (error) {
      setDeleteError(error);
      setDeleting(false);
    }
  }

  return (
    <div className="detail-page">
      <BackLink />
      {loading && <Loading />}
      {error && <ErrorNotice message={error} />}
      {beach && (
        <>
          <Heading as="h1" size="8">
            {beach.title}
          </Heading>
          <Text as="p" size="5" color="gray">
            {beach.location}
          </Text>
          <BeachImage beach={beach} />
          {beach.description && (
            <p className="description">{beach.description}</p>
          )}
          <Favourite id={id} />
          <BeachInsights
            beach={{ ...beach, community: community ?? beach.community }}
          />
          <BeachMap beaches={[beach]} />
          <DirectionsLink beach={beach} />
          {beach.facilities?.length > 0 && (
            <section className="community-section">
              <Heading as="h2" size="5">
                {t("catalog.facilitiesLabel")}
              </Heading>
              <BeachFacilities facilities={beach.facilities} />
            </section>
          )}
          {session && <ReportButton targetType="beach" targetId={id} />}
          <BeachReviews id={id} onSummaryChange={setCommunity} />
          {deleteError && <ErrorNotice message={deleteError} />}
          {canManageBeach(beach, session?.user) && (
            <Flex gap="3" wrap="wrap">
              <Button disabled={deleting} asChild>
                <Link href={`/beaches/${id}/edit`}>{t("beaches.edit")}</Link>
              </Button>
              <AlertDialog.Root
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
              >
                <AlertDialog.Trigger>
                  <Button color="bronze" variant="soft" disabled={deleting}>
                    {t("beaches.delete")}
                  </Button>
                </AlertDialog.Trigger>
                <AlertDialog.Content maxWidth="450px">
                  <AlertDialog.Title>
                    {t("beaches.deleteTitle", { title: beach.title })}
                  </AlertDialog.Title>
                  <AlertDialog.Description>
                    {t("beaches.deleteDescription")}
                  </AlertDialog.Description>
                  {deleteError && <ErrorNotice message={deleteError} />}
                  <Flex gap="3" justify="end" mt="4">
                    <AlertDialog.Cancel>
                      <Button variant="soft" color="gray" disabled={deleting}>
                        {t("common.cancel")}
                      </Button>
                    </AlertDialog.Cancel>
                    <Button
                      color="bronze"
                      loading={deleting}
                      onClick={deleteBeach}
                    >
                      {t("beaches.delete")}
                    </Button>
                  </Flex>
                </AlertDialog.Content>
              </AlertDialog.Root>
            </Flex>
          )}
        </>
      )}
    </div>
  );
}
