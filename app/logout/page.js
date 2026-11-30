import SignOut from "../../components/sign-out";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: t("signOut"), robots: { index: false, follow: false } };
}

export default function LogoutPage() {
  return <SignOut automatic />;
}
