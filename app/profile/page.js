import Profile from "../../components/profile";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("common");
  return { title: t("profile"), robots: { index: false, follow: false } };
}

export default function ProfilePage() {
  return <Profile />;
}
