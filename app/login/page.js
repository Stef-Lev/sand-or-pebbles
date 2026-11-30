import AuthForm from "../../components/auth-form";
import { safeReturnTo } from "../../lib/account-fields.mjs";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("common");
  return { title: t("signIn") };
}

export default async function Login({ searchParams }) {
  const { next } = await searchParams;
  return <AuthForm mode="login" returnTo={safeReturnTo(next)} />;
}
