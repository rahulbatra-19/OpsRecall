import { getSupabaseClient } from "@/lib/supabase";
import { requireSession, sessionErrorResponse, NO_STORE } from "@/lib/session";

export async function GET(request: Request) {
  try {
    const sessionId = await requireSession(request);
    const { data, error } = await getSupabaseClient()
      .from("documents")
      .select("id, filename, file_type, created_at")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return Response.json(data ?? [], { headers: NO_STORE });
  } catch (error) {
    const response = sessionErrorResponse(error);
    if (response) return response;
    console.error("Failed to list documents:", error);
    return Response.json(
      { error: "Failed to load documents" },
      { status: 500, headers: NO_STORE },
    );
  }
}
