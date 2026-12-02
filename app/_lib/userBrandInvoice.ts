/** Invoice look of a Branding Unlock user. Pure helpers shared by the editor, the API and the print code. */

export const INVOICE_STYLES = ["classic", "modern", "minimal"] as const;
export type InvoiceStyle = (typeof INVOICE_STYLES)[number];

export const INVOICE_PAYMENT_MAX = 200;
export const INVOICE_TERMS_MAX = 300;
export const INVOICE_THANKS_MAX = 100;

export type InvoiceSettings = {
  style: InvoiceStyle;
  paymentInfo: string;
  terms: string;
  thanks: string;
};

export const DEFAULT_INVOICE_SETTINGS: InvoiceSettings = { style: "classic", paymentInfo: "", terms: "", thanks: "" };

export function isInvoiceStyle(value: unknown): value is InvoiceStyle {
  return typeof value === "string" && (INVOICE_STYLES as readonly string[]).includes(value);
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return (
    value
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ")
      .replace(/[<>]/g, "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, max)
  );
}

export function normalizeInvoiceSettings(doc: any): InvoiceSettings {
  return {
    style: isInvoiceStyle(doc?.invoiceStyle) ? doc.invoiceStyle : "classic",
    paymentInfo: cleanText(doc?.invoicePaymentInfo, INVOICE_PAYMENT_MAX),
    terms: cleanText(doc?.invoiceTerms, INVOICE_TERMS_MAX),
    thanks: cleanText(doc?.invoiceThanks, INVOICE_THANKS_MAX),
  };
}

export type InvoiceValidation =
  | { ok: true; values: InvoiceSettings }
  | { ok: false; errors: Partial<Record<keyof InvoiceSettings, string>> };

export function validateInvoiceInput(input: unknown): InvoiceValidation {
  const body = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const errors: Partial<Record<keyof InvoiceSettings, string>> = {};
  const style = body.style === undefined ? "classic" : body.style;
  if (!isInvoiceStyle(style)) errors.style = "ডিজাইনটি ঠিক নয়।";
  const paymentInfo = cleanText(body.paymentInfo, INVOICE_PAYMENT_MAX + 1);
  const terms = cleanText(body.terms, INVOICE_TERMS_MAX + 1);
  const thanks = cleanText(body.thanks, INVOICE_THANKS_MAX + 1);
  if (paymentInfo.length > INVOICE_PAYMENT_MAX) errors.paymentInfo = `পেমেন্টের তথ্য সর্বোচ্চ ${INVOICE_PAYMENT_MAX} অক্ষরের হতে পারবে।`;
  if (terms.length > INVOICE_TERMS_MAX) errors.terms = `শর্ত সর্বোচ্চ ${INVOICE_TERMS_MAX} অক্ষরের হতে পারবে।`;
  if (thanks.length > INVOICE_THANKS_MAX) errors.thanks = `ধন্যবাদের লেখা সর্বোচ্চ ${INVOICE_THANKS_MAX} অক্ষরের হতে পারবে।`;
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, values: { style: style as InvoiceStyle, paymentInfo, terms, thanks } };
}
