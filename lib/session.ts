import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getSupabaseClient } from "./supabase";

export const SESSION_HEADER = "x-opsrecall-session";
const SESSION_TTL_MS = 15 * 60 * 1000;
export const NO_STORE = { "Cache-Control": "private, no-store" };

export class SessionError extends Error {
  constructor() {
    super("Session expired or missing. Please reopen your workspace.");
    this.name = "SessionError";
  }
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function expiry(now: number) {
  return new Date(now + SESSION_TTL_MS).toISOString();
}

export async function createSession() {
  const token = randomBytes(32).toString("hex");
  const expiresAt = expiry(Date.now());
  const { error } = await getSupabaseClient().from("sessions").insert({
    token_hash: tokenHash(token),
    expires_at: expiresAt,
  });
  if (error) throw error;
  // The browser holds the raw secret; PostgreSQL stores only its hash.
  return { token, expiresAt };
}

export async function requireSession(request: Request): Promise<string> {
  const token = request.headers.get(SESSION_HEADER);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) throw new SessionError();

  const now = Date.now();
  const timestamp = new Date(now).toISOString();
  // Check ownership and expiry before renewing in one conditional update.
  // An expired or deleted session cannot be revived by a heartbeat.
  const { data, error } = await getSupabaseClient()
    .from("sessions")
    .update({ last_seen_at: timestamp, expires_at: expiry(now) })
    .eq("token_hash", tokenHash(token))
    .gt("expires_at", timestamp)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new SessionError();
  return data.id;
}

export function sessionErrorResponse(error: unknown): Response | null {
  return error instanceof SessionError
    ? Response.json({ error: error.message }, { status: 401, headers: NO_STORE })
    : null;
}
