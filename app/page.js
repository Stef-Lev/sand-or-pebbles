import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Button, Heading, Text } from "@radix-ui/themes";
import { getSession } from "../lib/auth.mjs";
import { getTranslations } from "next-intl/server";

export default async function Home() {
  const session = await getSession({ headers: await headers() });
  if (session) redirect("/beaches");
  const t = await getTranslations();

  return (
    <div className="landing">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-copy">
          <Text as="p" className="eyebrow">
            {t("landing.eyebrow")}
          </Text>
          <Heading as="h1" id="landing-title">
            {t.rich("landing.title", {
              highlight: (chunks) => <span>{chunks}</span>,
            })}
          </Heading>
          <Text as="p" className="landing-description">
            {t("landing.description")}
          </Text>
          <div className="landing-actions">
            <Button asChild size="3" className="landing-primary">
              <Link href="/register?next=%2Fbeaches">
                {t("common.createAccount")}
              </Link>
            </Button>
            <Button asChild size="3" variant="soft">
              <Link href="/login?next=%2Fbeaches">{t("common.signIn")}</Link>
            </Button>
          </div>
          <Text as="p" className="landing-browse">
            {t("landing.justLooking")}{" "}
            <Link href="/beaches">{t("landing.explore")}</Link>
          </Text>
        </div>
        <figure className="landing-visual">
          <div className="landing-art">
            <span className="landing-art-label">{t("landing.artLabel")}</span>
            <img
              src="/assets/landing-coast.jpg"
              alt={t("landing.artAlt")}
              width={1280}
              height={1280}
              fetchPriority="high"
            />
          </div>
          <figcaption>{t("landing.caption")}</figcaption>
        </figure>
      </section>

      <section
        className="landing-features"
        aria-labelledby="landing-features-title"
      >
        <div className="landing-section-heading">
          <Text as="p" className="eyebrow">
            {t("landing.featuresEyebrow")}
          </Text>
          <Heading as="h2" id="landing-features-title" size="7">
            {t("landing.featuresTitle")}
          </Heading>
        </div>
        <div className="landing-feature-grid">
          <article>
            <span className="landing-feature-number" aria-hidden="true">
              01
            </span>
            <Heading as="h3" size="5">
              {t("landing.waterTitle")}
            </Heading>
            <Text as="p">{t("landing.waterDescription")}</Text>
          </article>
          <article>
            <span className="landing-feature-number" aria-hidden="true">
              02
            </span>
            <Heading as="h3" size="5">
              {t("landing.surfaceTitle")}
            </Heading>
            <Text as="p">{t("landing.surfaceDescription")}</Text>
          </article>
          <article>
            <span className="landing-feature-number" aria-hidden="true">
              03
            </span>
            <Heading as="h3" size="5">
              {t("landing.notesTitle")}
            </Heading>
            <Text as="p">{t("landing.notesDescription")}</Text>
          </article>
        </div>
      </section>

      <section
        className="landing-invite"
        aria-labelledby="landing-invite-title"
      >
        <div>
          <Text as="p" className="eyebrow">
            {t("landing.inviteEyebrow")}
          </Text>
          <Heading as="h2" id="landing-invite-title" size="6">
            {t("landing.inviteTitle")}
          </Heading>
        </div>
        <Button asChild size="3">
          <Link href="/register?next=%2Fbeaches">{t("landing.join")}</Link>
        </Button>
      </section>
    </div>
  );
}
