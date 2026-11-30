import PasswordRecovery from "../../components/password-recovery";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("account");
  return { title: t("forgotTitle"), robots: { index: false, follow: false } };
}

export default function ForgotPassword() {
  return <PasswordRecovery />;
}
