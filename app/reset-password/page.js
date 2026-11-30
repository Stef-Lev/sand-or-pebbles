import PasswordRecovery from "../../components/password-recovery";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("account");
  return { title: t("resetTitle"), robots: { index: false, follow: false } };
}

export default async function ResetPassword({ searchParams }) {
  const { token } = await searchParams;
  return (
    <PasswordRecovery reset token={typeof token === "string" ? token : ""} />
  );
}
