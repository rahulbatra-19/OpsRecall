import { getSupabaseClient } from "@/lib/supabase";
import {
  createSession,
  requireSession,
  sessionErrorResponse,
  NO_STORE,
} from "@/lib/session";

export const runtime = "nodejs";

export async function POST() {
  try {
    return Response.json(await createSession(), { status: 201, headers: NO_STORE });
  } catch (error) {
    console.error("Unable to start workspace session:", error);
    return Response.json(
      { error: "Failed to start workspace session" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    await requireSession(request);
    return Response.json({ active: true }, { headers: NO_STORE });
  } catch (error) {
    const response = sessionErrorResponse(error);
    if (response) return response;
    console.error("Workspace heartbeat failed:", error);
    return Response.json(
      { error: "Failed to renew workspace session" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const sessionId = await requireSession(request);
    const { error } = await getSupabaseClient()
      .from("sessions")
      .delete()
      .eq("id", sessionId);
    // Database foreign keys cascade through documents and chunks.
    if (error) throw error;
    return Response.json({ deleted: true }, { headers: NO_STORE });
  } catch (error) {
    const response = sessionErrorResponse(error);
    if (response) return response;
    console.error("Failed to end workspace session:", error);
    return Response.json(
      { error: "Failed to end workspace session" },
      { status: 500, headers: NO_STORE },
    );
  }
}
