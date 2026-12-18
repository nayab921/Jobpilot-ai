import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import type { MailMeta } from "./replies";

/**
 * Minimal Gmail client: Google sign-in (read-only scope), and searching the user's mail for replies.
 * Only server code uses it. The refresh token is stored encrypted with GMAIL_TOKEN_KEY.
 */

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

export class GmailError extends Error {
  constructor(message: string, readonly kind: "expired" | "failed") {
    super(message);
  }
}

export function gmailConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GMAIL_TOKEN_KEY);
}

function key(): Buffer {
  return createHash("sha256").update(process.env.GMAIL_TOKEN_KEY ?? "").digest();
}

export function encryptToken(token: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

export function decryptToken(stored: string): string {
  const [iv, tag, data] = stored.split(".").map((p) => Buffer.from(p, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function authUrl(state: string, redirectUri: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GMAIL_SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

async function tokenRequest(body: Record<string, string>) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "", ...body }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await response.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; error?: string; scope?: string };
  if (data.error === "invalid_grant") throw new GmailError("Your Gmail connection has expired. Connect Gmail again.", "expired");
  if (!response.ok || !data.access_token) throw new GmailError("Google didn't accept the sign-in. Try connecting again.", "failed");
  return data;
}

export async function exchangeCode(code: string, redirectUri: string) {
  const data = await tokenRequest({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });
  if (!data.refresh_token) throw new GmailError("Google didn't give offline access. Try connecting again.", "failed");
  if (!data.scope?.includes(GMAIL_SCOPE)) throw new GmailError("Tick the Gmail permission on Google's screen, then try again.", "failed");
  return { accessToken: data.access_token!, refreshToken: data.refresh_token };
}

export async function accessToken(refreshToken: string): Promise<string> {
  return (await tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" })).access_token!;
}

async function gmail<T>(token: string, path: string): Promise<T> {
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 401) throw new GmailError("Your Gmail connection has expired. Connect Gmail again.", "expired");
  if (!response.ok) throw new GmailError(`Gmail returned an error (${response.status}).`, "failed");
  return (await response.json()) as T;
}

export async function gmailAddress(token: string): Promise<string> {
  return (await gmail<{ emailAddress: string }>(token, "profile")).emailAddress;
}

export async function searchMail(token: string, query: string, max = 8): Promise<MailMeta[]> {
  const list = await gmail<{ messages?: { id: string }[] }>(token, `messages?maxResults=${max}&q=${encodeURIComponent(query)}`);
  const ids = (list.messages ?? []).map((m) => m.id);
  return Promise.all(
    ids.map(async (id) => {
      const m = await gmail<{ id: string; threadId: string; snippet?: string; internalDate?: string; payload?: { headers?: { name: string; value: string }[] } }>(
        token,
        `messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
      );
      const header = (name: string) => m.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
      return {
        id: m.id,
        threadId: m.threadId,
        from: header("From").slice(0, 300),
        subject: header("Subject").slice(0, 300),
        snippet: (m.snippet ?? "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").slice(0, 500),
        date: new Date(Number(m.internalDate) || Date.now()).toISOString(),
      };
    }),
  );
}

export async function revokeToken(token: string): Promise<void> {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST", signal: AbortSignal.timeout(10_000) }).catch(() => {});
}
