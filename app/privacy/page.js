import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("privacy");
  return { title: t("title") };
}
export default async function PrivacyPage() {
  const t = await getTranslations("privacy");
  return (
    <article className="community-section">
      <h1>{t("title")}</h1>
      <h2>{t("storedTitle")}</h2>
      <p>{t("stored")}</p>
      <h2>{t("publicTitle")}</h2>
      <p>{t("public")}</p>
      <h2>{t("servicesTitle")}</h2>
      <p>{t("services")}</p>
      <h2>{t("controlsTitle")}</h2>
      <p>{t("controls")}</p>
    </article>
  );
}
