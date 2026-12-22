// Each page holds its own token in memory. Refreshing starts a new workspace.
export const SESSION_HEADER = "x-opsrecall-session";
let tokenPromise: Promise<string> | null = null;

async function createWorkspace(): Promise<string> {
  const response = await fetch("/api/session", { method: "POST", cache: "no-store" });
  if (!response.ok) throw new Error("Could not start a workspace. Please retry.");
  const { token } = await response.json();
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) {
    throw new Error("The server returned an invalid workspace token.");
  }
  return token;
}

export function getWorkspaceToken(): Promise<string> {
  // Concurrent API calls in this page must share one session.
  tokenPromise ??= createWorkspace().catch((error) => {
    tokenPromise = null;
    throw error;
  });
  return tokenPromise;
}

export function handleExpiredWorkspace() {
  // Reload clears both the in-memory token and the old document/chat state.
  window.location.reload();
}

export async function renewWorkspace(): Promise<void> {
  if (!tokenPromise) return;
  const token = await tokenPromise;
  const response = await fetch("/api/session", {
    method: "PATCH",
    headers: { [SESSION_HEADER]: token },
    cache: "no-store",
  });
  if (response.status === 401) handleExpiredWorkspace();
  else if (!response.ok) throw new Error("Workspace heartbeat failed");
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
  window.location.reload();
}
