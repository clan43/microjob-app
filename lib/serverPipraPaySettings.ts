import { isIP } from "node:net";
import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";

// NOTE: salt and PIPRAPAY_ENCRYPTION_KEY keep their historic names on purpose — renaming them would make already-saved
// (encrypted) Cyber Pay / UddoktaPay API keys undecryptable.
const ENCRYPTION_SALT = Buffer.from("SebaLagbe/PipraPay", "utf8");

type EncryptedSecretV1 = {
  version: 1;
  iv: string;
  authTag: string;
  ciphertext: string;
};

type EncryptedSecretV2 = {
  version: 2;
  iv: string;
  authTag: string;
  ciphertext: string;
};

type EncryptedSecret = EncryptedSecretV1 | EncryptedSecretV2;

function encryptWithKey(value: string, key: Buffer, version: 1 | 2): EncryptedSecret {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return {
    version,
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  } as EncryptedSecret;
}

const ENCRYPTION_CONTEXT_UDDOKTAPAY_V1 = "sebalagbe:uddoktapay:api-key:v1";

function getUddoktaPayEncryptionKey(): Buffer {
  const configuredKey = String(process.env.PIPRAPAY_ENCRYPTION_KEY || "").trim();
  if (!/^[0-9a-fA-F]{64}$/.test(configuredKey)) {
    throw new Error(
      "PIPRAPAY_ENCRYPTION_KEY must be configured as exactly 64 hexadecimal characters (32 random bytes).",
    );
  }
  return Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(configuredKey, "hex"),
      ENCRYPTION_SALT,
      Buffer.from(ENCRYPTION_CONTEXT_UDDOKTAPAY_V1, "utf8"),
      32,
    ),
  );
}

/** UddoktaPay uses a separate HKDF context so its ciphertext cannot be confused with PipraPay credentials. */
export function encryptUddoktaPayApiKey(value: string): EncryptedSecretV2 {
  const apiKey = String(value || "").trim();
  if (!apiKey) throw new Error("An UddoktaPay API key is required.");
  return encryptWithKey(apiKey, getUddoktaPayEncryptionKey(), 2) as EncryptedSecretV2;
}

export function decryptUddoktaPayApiKey(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const encrypted = value as Partial<EncryptedSecret>;
  if (encrypted.version !== 2 || !encrypted.iv || !encrypted.authTag || !encrypted.ciphertext) return "";

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getUddoktaPayEncryptionKey(),
    Buffer.from(encrypted.iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(encrypted.authTag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function validateUddoktaPayBaseUrl(value: unknown): { ok: true; baseUrl: string } | { ok: false; message: string } {
  const raw = String(value || "").trim();
  if (!raw) return { ok: false, message: "UddoktaPay Hosted Domain is required." };
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, message: "Enter a valid UddoktaPay HTTPS domain." };
  }
  if (parsed.protocol !== "https:") return { ok: false, message: "UddoktaPay domain must use HTTPS." };
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    return { ok: false, message: "Hosted Domain must not contain credentials, query strings or fragments." };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || !hostname.includes(".") || isIP(hostname) !== 0) {
    return { ok: false, message: "Use the public HTTPS domain of your UddoktaPay hosted panel." };
  }
  if (parsed.port && parsed.port !== "443") return { ok: false, message: "UddoktaPay domain must use the standard HTTPS port (443)." };
  const path = parsed.pathname.replace(/\/+$/, "");
  if (path && path !== "/api") return { ok: false, message: "Enter only the UddoktaPay domain, without an API path." };
  return { ok: true, baseUrl: parsed.origin };
}


/* ------------------------------------------------------------------ */
/* Cyber Pay — same master key, separate HKDF context                  */
/* ------------------------------------------------------------------ */
const ENCRYPTION_CONTEXT_CYBERPAY_V1 = "sebalagbe:cyberpay:api-key:v1";

function getCyberPayEncryptionKey(): Buffer {
  const configuredKey = String(process.env.PIPRAPAY_ENCRYPTION_KEY || "").trim();
  if (!/^[0-9a-fA-F]{64}$/.test(configuredKey)) {
    throw new Error(
      "PIPRAPAY_ENCRYPTION_KEY must be configured as exactly 64 hexadecimal characters (32 random bytes).",
    );
  }
  return Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(configuredKey, "hex"),
      ENCRYPTION_SALT,
      Buffer.from(ENCRYPTION_CONTEXT_CYBERPAY_V1, "utf8"),
      32,
    ),
  );
}

export function encryptCyberPayApiKey(value: string): EncryptedSecretV2 {
  const apiKey = String(value || "").trim();
  if (!apiKey) throw new Error("A Cyber Pay API key is required.");
  return encryptWithKey(apiKey, getCyberPayEncryptionKey(), 2) as EncryptedSecretV2;
}

export function decryptCyberPayApiKey(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const encrypted = value as Partial<EncryptedSecret>;
  if (encrypted.version !== 2 || !encrypted.iv || !encrypted.authTag || !encrypted.ciphertext) return "";
  const decipher = createDecipheriv(
    "aes-256-gcm",
    getCyberPayEncryptionKey(),
    Buffer.from(encrypted.iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(encrypted.authTag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function validateCyberPayBaseUrl(value: unknown): { ok: true; baseUrl: string } | { ok: false; message: string } {
  const raw = String(value || "").trim();
  if (!raw) return { ok: false, message: "Cyber Pay Gateway Base URL is required." };
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, message: "Enter a valid Cyber Pay HTTPS Base URL." };
  }
  if (parsed.protocol !== "https:") return { ok: false, message: "Cyber Pay Base URL must use HTTPS." };
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    return { ok: false, message: "Base URL must not contain credentials, query strings or fragments." };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || !hostname.includes(".") || isIP(hostname) !== 0) {
    return { ok: false, message: "Use the public HTTPS domain of your Cyber Pay gateway." };
  }
  if (parsed.port && parsed.port !== "443") return { ok: false, message: "Cyber Pay Base URL must use the standard HTTPS port (443)." };
  const path = parsed.pathname.replace(/\/+$/, "");
  if (path && path !== "/api/v1" && path !== "/api") return { ok: false, message: "Enter only the Cyber Pay gateway base URL, without an API path." };
  return { ok: true, baseUrl: parsed.origin };
}
