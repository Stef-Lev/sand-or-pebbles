import { Callout } from "@radix-ui/themes";
import { demoAccount, isDemoMode } from "../lib/demo.mjs";
import { getTranslations } from "next-intl/server";

export default async function DemoNotice() {
  if (!isDemoMode()) return null;
  const t = await getTranslations("demo");

  return (
    <div className="demo-notice">
      <Callout.Root role="status">
        <Callout.Text>
          {t.rich("notice", {
            email: demoAccount.email,
            password: demoAccount.password,
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </Callout.Text>
      </Callout.Root>
    </div>
  );
}
