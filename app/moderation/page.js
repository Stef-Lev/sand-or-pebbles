import Moderation from "../../components/moderation";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("moderation");
  return { title: t("title"), robots: { index: false, follow: false } };
}
export default function ModerationPage() {
  return <Moderation />;
}
