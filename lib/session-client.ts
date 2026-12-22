// A bearer token is scoped to this workspace page/tab, never localStorage.
export const SESSION_HEADER = "x-opsrecall-session";
const STORAGE_KEY = "opsrecall.workspace-token.v1";
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

type ActiveSession = { token: string; release: (() => void) | null };
let active: ActiveSession | null = null;
let initialising: Promise<string> | null = null;

function readStoredToken(): string | null {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY);
    return value && TOKEN_PATTERN.test(value) ? value : null;
  } catch {
    return null;
  }
}

function storeToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(STORAGE_KEY, token);
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be disabled. The current page can still use an in-memory token.
  }
}

// Duplicating a tab can copy sessionStorage. An exclusive origin-scoped
// Web Lock prevents two live pages from claiming the same workspace token.
// If Web Locks are unavailable, use memory only: a refresh starts a new workspace.
async function claimToken(token: string): Promise<(() => void) | null> {
  if (!navigator.locks || !crypto.subtle) return null;
  // Lock names are visible to other same-origin pages via the Web Locks API.
  // Use a one-way hash here, never the raw bearer token.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const lockName = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return new Promise<(() => void) | null>((resolve, reject) => {
    void navigator.locks.request(
      "opsrecall-workspace:" + lockName,
      { ifAvailable: true },
      (lock) => {
        if (!lock) {
          resolve(null);
          return;
        }
        // The lock stays held until this page releases it or is closed.
        return new Promise<void>((release) => resolve(release));
      },
    ).catch(reject);
  });
}

function forgetToken(token: string) {
  if (active?.token !== token) return;
  active.release?.();
  active = null;
  storeToken(null);
}

async function initialiseSession(): Promise<string> {
  const stored = readStoredToken();
  if (stored) {
    const release = await claimToken(stored).catch(() => null);
    if (release) {
      let resumed = false;
      try {
        const response = await fetch("/api/session", {
          method: "PATCH",
          headers: { [SESSION_HEADER]: stored },
          cache: "no-store",
        });
        if (response.ok) {
          active = { token: stored, release };
          resumed = true;
          return stored;
        }
        if (response.status !== 401) {
          throw new Error("Could not resume your workspace. Please retry.");
        }
      } finally {
        if (!resumed) release();
      }
    }
    // Expired, cloned or unsupported: don't let this page reuse that token.
    storeToken(null);
  }

  const response = await fetch("/api/session", { method: "POST", cache: "no-store" });
  if (!response.ok) throw new Error("Could not start a workspace session. Please retry.");
  const payload: unknown = await response.json();
  if (
    !payload || typeof payload !== "object" ||
    !("token" in payload) || typeof payload.token !== "string" ||
    !TOKEN_PATTERN.test(payload.token)
  ) {
    throw new Error("The server returned an invalid workspace session.");
  }

  const token = payload.token;
  const release = await claimToken(token).catch(() => null);
  active = { token, release };
  storeToken(release ? token : null);
  return token;
}

export async function getWorkspaceToken(): Promise<string> {
  if (active) return active.token;
  // React effects and multiple concurrent API calls share one initialization.
  initialising ??= initialiseSession().finally(() => { initialising = null; });
  return initialising;
}

export function handleExpiredWorkspace(token: string) {
  if (active?.token !== token) return;
  forgetToken(token);
  // Clear the expired workspace's document/chat state; never replay a mutation
  // under a different session transparently.
  window.location.reload();
}

export async function renewWorkspace(): Promise<void> {
  const token = active?.token;
  if (!token) return;
  const response = await fetch("/api/session", {
    method: "PATCH",
    headers: { [SESSION_HEADER]: token },
    cache: "no-store",
  });
  if (response.status === 401) {
    handleExpiredWorkspace(token);
  } else if (!response.ok) {
    throw new Error("Workspace heartbeat failed");
  }
}

export async function endWorkspace(): Promise<void> {
  const token = await getWorkspaceToken();
  const response = await fetch("/api/session", {
    method: "DELETE",
    headers: { [SESSION_HEADER]: token },
    cache: "no-store",
  });
  if (!response.ok && response.status !== 401) {
    throw new Error("Failed to end the workspace. Please try again.");
  }
  forgetToken(token);
  window.location.reload();
}
