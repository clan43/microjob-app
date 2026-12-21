export const INBOX_MAX_BYTES = 4 * 1024 * 1024;
export const INBOX_MAX_FILES_PER_SEND = 10;
export const INBOX_KEEP_DAYS = 3;
export const INBOX_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "heic", "heif", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt"];
export const INBOX_ACCEPT = "image/*," + INBOX_EXTENSIONS.map((ext) => "." + ext).join(",");
export const shopSendPath = (slug: string) => `/dokan/${slug}/send`;
