import Link from "next/link";
import { Theme } from "@radix-ui/themes";
import "@radix-ui/themes/styles.css";
import "@fontsource-variable/manrope";
import "@fortawesome/fontawesome-svg-core/styles.css";
import "./globals.scss";
import AccountNav from "../components/account-nav";
import AccountServiceNotice from "../components/account-service-notice";
import DemoNotice from "../components/demo-notice";
import LanguageSwitcher from "../components/language-switcher";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("site");
  return {
    title: { default: t("title"), template: t("titleTemplate") },
    description: t("description"),
  };
}

export default async function RootLayout({ children }) {
  const [locale, messages, t] = await Promise.all([
    getLocale(),
    getMessages(),
    getTranslations("site"),
  ]);
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Theme
            accentColor="blue"
            grayColor="slate"
            radius="large"
            appearance="light"
          >
            <a className="skip-link" href="#main">
              {t("skip")}
            </a>
            <header className="site-header">
              <Link className="brand" href="/">
                <span className="brand-mark" aria-hidden="true">
                  <svg viewBox="0 0 32 32" fill="none">
                    <path
                      d="M4 15c4-5 8 5 12 0s8 5 12 0M4 22c4-5 8 5 12 0s8 5 12 0"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <circle cx="23" cy="7" r="3" fill="currentColor" />
                  </svg>
                </span>
                <span>{t("brand")}</span>
              </Link>
              <AccountNav />
            </header>
            <main id="main" className="main-container">
              <LanguageSwitcher />
              <DemoNotice />
              <AccountServiceNotice />
              {children}
            </main>
            <footer>
              <p>{t("footer")}</p>
              <div className="footer-links">
                <Link href="/privacy">{messages.privacy.title}</Link>
                <Link href="/guidelines">{messages.guidelines.title}</Link>
              </div>
            </footer>
          </Theme>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
