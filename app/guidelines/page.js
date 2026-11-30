import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("guidelines");
  return { title: t("title") };
}
export default async function GuidelinesPage() {
  const t = await getTranslations("guidelines");
  return (
    <article className="community-section">
      <h1>{t("title")}</h1>
      <p>{t("accuracy")}</p>
      <p>{t("respect")}</p>
      <p>{t("photos")}</p>
      <p>{t("safety")}</p>
      <p>{t("moderation")}</p>
    </article>
  );
}
