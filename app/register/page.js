import AuthForm from "../../components/auth-form";
import { safeReturnTo } from "../../lib/account-fields.mjs";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("common");
  return { title: t("createAccountSubmit") };
}

export default async function Register({ searchParams }) {
  const { next } = await searchParams;
  return <AuthForm mode="register" returnTo={safeReturnTo(next)} />;
}
