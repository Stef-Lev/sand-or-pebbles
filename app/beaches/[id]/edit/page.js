import BeachForm from "../../../../components/beach-form";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("beaches");
  return { title: t("edit") };
}

export default async function EditBeach({ params }) {
  const { id } = await params;
  return <BeachForm id={id} />;
}
