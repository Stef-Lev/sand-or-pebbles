import { APIError } from "better-auth/api";
import { requestLocale, translate } from "./i18n.mjs";

function unavailable() {
  return new APIError("SERVICE_UNAVAILABLE", {
    code: "account.mailUnavailable",
    message: "Email service is unavailable.",
  });
}

export function requireMailConfig() {
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_SECURE,
    SMTP_USER,
    SMTP_PASSWORD,
    SMTP_FROM,
  } = process.env;
  const port = Number(SMTP_PORT);
  if (
    !SMTP_HOST?.trim() ||
    !SMTP_FROM?.trim() ||
    !/^\d+$/.test(SMTP_PORT || "") ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !["true", "false"].includes(SMTP_SECURE) ||
    Boolean(SMTP_USER) !== Boolean(SMTP_PASSWORD)
  )
    throw unavailable();
  return {
    host: SMTP_HOST.trim(),
    port,
    secure: SMTP_SECURE === "true",
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    from: SMTP_FROM.trim(),
    ...(SMTP_USER ? { auth: { user: SMTP_USER, pass: SMTP_PASSWORD } } : {}),
  };
}

export async function sendAccountMail(kind, recipient, link, request) {
  const { from, ...options } = requireMailConfig();
  const locale = requestLocale(request?.headers);
  try {
    const { default: nodemailer } = await import("nodemailer");
    const transport = nodemailer.createTransport(options);
    await transport.sendMail({
      from,
      to: recipient,
      subject: translate(locale, `account.${kind}Subject`),
      text: `${translate(locale, `account.${kind}Body`)}\n\n${link}\n`,
    });
  } catch {
    throw unavailable();
  }
}
