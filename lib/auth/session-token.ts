// Compatível com Edge Runtime (proxy.ts) e Node.js usando exclusivamente Web Crypto API.

export const SESSION_COOKIE_NAME = "studyflow_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;
export const MIN_SESSION_SECRET_LENGTH = 32;
export const SESSION_VERSION_SETTING_KEY = "session_version";

const DEV_FALLBACK_SECRET =
  "studyflow-local-dev-session-secret-change-in-production";

export interface SessionPayload {
  profileId: string;
  accent: "blue" | "violet";
  sv: number;
  exp: number;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const padLength = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + "=".repeat(padLength));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importSigningKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export function getSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= MIN_SESSION_SECRET_LENGTH) {
    return secret;
  }
  if (process.env.NODE_ENV !== "production") {
    return DEV_FALLBACK_SECRET;
  }
  return null;
}

export function assertValidSessionSecret(): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error(
      `SESSION_SECRET ausente ou menor que ${MIN_SESSION_SECRET_LENGTH} caracteres em produção.`
    );
  }
  return secret;
}

export async function signSessionToken(
  input: Omit<SessionPayload, "exp">
): Promise<string> {
  const secret = assertValidSessionSecret();

  const payload: SessionPayload = {
    ...input,
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  };

  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importSigningKey(secret);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(payloadB64)
  );

  return `${payloadB64}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) {
    return null;
  }

  const secret = getSessionSecret();
  if (!secret) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [payloadB64, signatureB64] = parts;
  if (!payloadB64 || !signatureB64) {
    return null;
  }

  const signatureBytes = fromBase64Url(signatureB64);
  if (!signatureBytes) {
    return null;
  }

  try {
    const key = await importSigningKey(secret);
    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes.buffer as ArrayBuffer,
      encoder.encode(payloadB64)
    );

    if (!isValid) {
      return null;
    }

    const payloadBytes = fromBase64Url(payloadB64);
    if (!payloadBytes) {
      return null;
    }

    const parsed = JSON.parse(
      decoder.decode(payloadBytes)
    ) as Partial<SessionPayload>;

    if (
      typeof parsed.profileId !== "string" ||
      (parsed.accent !== "blue" && parsed.accent !== "violet") ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    if (parsed.exp <= Date.now()) {
      return null;
    }

    return {
      profileId: parsed.profileId,
      accent: parsed.accent,
      sv: typeof parsed.sv === "number" ? parsed.sv : 1,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
