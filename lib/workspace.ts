import "server-only";
import { createHash } from "node:crypto";

export const NO_STORE = { "Cache-Control": "private, no-store" };

export class WorkspaceError extends Error {}

export function requireWorkspace(request: Request): string {
  const id = request.headers.get("x-opsrecall-workspace");
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new WorkspaceError("Missing or invalid workspace ID");
  }
  // The random ID is a private bearer token; store only its hash in the DB.
  return createHash("sha256").update(id.toLowerCase()).digest("hex");
}

export function workspaceErrorResponse(error: unknown): Response | null {
  return error instanceof WorkspaceError
    ? Response.json({ error: error.message }, { status: 401, headers: NO_STORE })
    : null;
}
