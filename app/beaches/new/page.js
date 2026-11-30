import BeachForm from "../../../components/beach-form";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("common");
  return { title: t("addBeach") };
}

export default function NewBeach() {
  return <BeachForm />;
}
