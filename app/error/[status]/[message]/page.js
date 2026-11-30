import { BackLink, ErrorNotice } from "../../../../components/ui";
import { getTranslations } from "next-intl/server";

export default async function LegacyError({ params }) {
  const { status, message } = await params;
  const t = await getTranslations("common");
  return (
    <>
      <h1>{t("errorTitle", { status })}</h1>
      <ErrorNotice message={message} />
      <BackLink />
    </>
  );
}
