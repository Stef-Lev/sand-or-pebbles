"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog, IconButton, Text } from "@radix-ui/themes";
import { authClient } from "../lib/auth-client";
import { useTranslations } from "next-intl";
import { faBars, faXmark } from "@fortawesome/free-solid-svg-icons";
import Icon from "./icon";

function NavigationLinks({ closeDrawer = false }) {
  const t = useTranslations();
  const links = [
    { href: "/", label: t("nav.home") },
    { href: "/beaches", label: t("nav.beaches") },
    { href: "/beaches/new", label: t("nav.newBeach") },
    { href: "/profile", label: t("common.profile") },
  ];
  return links.map(({ href, label }) =>
    closeDrawer ? (
      <Dialog.Close asChild key={href}>
        <Link href={href}>{label}</Link>
      </Dialog.Close>
    ) : (
      <Link href={href} key={href}>
        {label}
      </Link>
    ),
  );
}

function SignedInNavigation() {
  const t = useTranslations();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const desktop = matchMedia("(min-width: 1025px)");
    function closeOnDesktop() {
      if (desktop.matches) setOpen(false);
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);
  return (
    <>
      <nav className="navigation-links desktop-nav" aria-label={t("nav.label")}>
        <NavigationLinks />
      </nav>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger>
          <IconButton
            className="mobile-nav-trigger"
            variant="soft"
            aria-label={t("nav.openMenu")}
          >
            <Icon icon={faBars} />
          </IconButton>
        </Dialog.Trigger>
        <Dialog.Content
          className="navigation-drawer"
          maxWidth="360px"
          aria-describedby={undefined}
        >
          <div className="navigation-drawer-header">
            <Dialog.Title size="5">{t("nav.label")}</Dialog.Title>
            <Dialog.Close>
              <IconButton
                className="navigation-drawer-close"
                variant="soft"
                aria-label={t("nav.closeMenu")}
              >
                <Icon icon={faXmark} />
              </IconButton>
            </Dialog.Close>
          </div>
          <nav className="navigation-links" aria-label={t("nav.label")}>
            <NavigationLinks closeDrawer />
          </nav>
        </Dialog.Content>
      </Dialog.Root>
    </>
  );
}

export default function AccountNav() {
  const t = useTranslations();
  const { data, isPending } = authClient.useSession();
  if (isPending) {
    return (
      <Text size="2" role="status">
        {t("nav.checking")}
      </Text>
    );
  }
  return data ? <SignedInNavigation /> : null;
}
