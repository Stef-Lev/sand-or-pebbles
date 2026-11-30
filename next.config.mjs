import createNextIntlPlugin from "next-intl/plugin";
import { isDemoMode } from "./lib/demo.mjs";

// Reject demo builds before cookie-based pages opt out of prerendering.
isDemoMode();

const withNextIntl = createNextIntlPlugin();
export default withNextIntl({});
