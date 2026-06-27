export const AUTH_COOKIE_NAME = "crossdock_session";
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const DEFAULT_ACCESS_CODE = "69714221";
const DEFAULT_AUTH_SECRET = "crossdock-trace-production-transition-secret-2026";

interface SessionPayload {
  sub: string;
  iat: number;
  exp: number;
  version: 1;
}

function textToBase64Url(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function bytesToBase64Url(bytes: ArrayBuffer) {
  let binary = "";
  new Uint8Array(bytes).forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToText(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function getAuthSecret() {
  return process.env.CROSSDOCK_AUTH_SECRET?.trim() || DEFAULT_AUTH_SECRET;
}

export function getConfiguredAccessCodes() {
  return [
    process.env.CROSSDOCK_ACCESS_CODE,
    DEFAULT_ACCESS_CODE,
  ]
    .map((code) => code?.trim())
    .filter((code): code is string => Boolean(code));
}

export function isAuthConfigured() {
  return getAuthSecret().length >= 32 && getConfiguredAccessCodes().length >= 1;
}

function safeEqual(a: string, b: string) {
  if (!a || !b) return false;
  const maxLength = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;

  for (let index = 0; index < maxLength; index += 1) {
    diff |= a.charCodeAt(index % a.length) ^ b.charCodeAt(index % b.length);
  }

  return diff === 0;
}

export function validateAccessCode(input: string) {
  const cleaned = input.trim();
  return getConfiguredAccessCodes().some((code) => safeEqual(cleaned, code));
}

async function sign(value: string) {
  const secret = getAuthSecret();
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return bytesToBase64Url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

export async function createSessionToken() {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    sub: "crossdock-local-user",
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    version: 1,
  };
  const encodedPayload = textToBase64Url(JSON.stringify(payload));
  const signature = await sign(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export async function verifySessionToken(token?: string) {
  if (!token || !isAuthConfigured()) return false;

  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return false;

  const expected = await sign(encodedPayload);
  if (!safeEqual(signature, expected)) return false;

  try {
    const payload = JSON.parse(base64UrlToText(encodedPayload)) as SessionPayload;
    return payload.version === 1 && payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
